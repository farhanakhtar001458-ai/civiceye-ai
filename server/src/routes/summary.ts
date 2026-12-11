import { Router } from 'express';
import { z } from 'zod';
import { loadConfig } from '../config';
import { requireAuth } from '../middleware/auth';
import { requireAdmin } from '../middleware/requireAdmin';
import { strictRateLimiter } from '../middleware/rateLimit';
import { HttpError } from '../middleware/error';
import { supabaseAdmin } from '../services/supabase';

export const summaryRouter = Router();
summaryRouter.use(requireAuth, requireAdmin, strictRateLimiter(15));

const bodySchema = z.object({ report_id: z.string().uuid() });

/**
 * POST /api/admin/summary — short AI-generated plain-language summary of a
 * report for administrators (REQ-AI-4). Falls back to a deterministic
 * template summary if Gemini is unavailable; never blocks the admin queue.
 */
summaryRouter.post('/', async (req, res, next) => {
  try {
    const { report_id } = bodySchema.parse(req.body);

    const { data: report } = await supabaseAdmin()
      .from('reports')
      .select('id, category, description, status, priority, priority_score, created_at')
      .eq('id', report_id)
      .maybeSingle();
    if (!report) throw new HttpError(404, 'Report not found');

    const { data: analysis } = await supabaseAdmin()
      .from('report_analysis')
      .select('category, confidence, severity, suggested_action, requires_human_review')
      .eq('report_id', report_id)
      .maybeSingle();

    const template = `${report.category} reported on ${new Date(report.created_at).toLocaleDateString('en-GB')}. Status: ${report.status}. Priority: ${report.priority} (${report.priority_score}/100).${analysis ? ` AI: ${Math.round(Number(analysis.confidence) * 100)}% confident, severity ${analysis.severity}. Suggested action: ${analysis.suggested_action}` : ' No AI analysis available.'} Reporter note: ${report.description.slice(0, 200)}`;

    const config = loadConfig();
    if (!config.GEMINI_API_KEY) {
      res.json({ summary: template, source: 'template' });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const payload = {
        contents: [
          {
            parts: [
              {
                text: `Summarize this civic report for an administrator in 2-3 plain sentences. Do not add facts not present. Report: ${JSON.stringify({
                  category: report.category,
                  status: report.status,
                  priority: report.priority,
                  priority_score: report.priority_score,
                  description: report.description,
                  ai_analysis: analysis,
                })}`,
              },
            ],
          },
        ],
        generationConfig: { temperature: 0.2, maxOutputTokens: 300 },
      };
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(config.GEMINI_API_KEY)}`;
      const resp = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        res.json({ summary: template, source: 'template' });
        return;
      }
      const json = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      res.json({ summary: text || template, source: text ? 'ai' : 'template' });
    } catch {
      res.json({ summary: template, source: 'template' });
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
    next(e);
  }
});
