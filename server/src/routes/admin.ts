import { Router } from 'express';
import { z } from 'zod';

import { requireAuth } from '../middleware/auth';
import { requireAdmin } from '../middleware/requireAdmin';
import { strictRateLimiter } from '../middleware/rateLimit';
import { HttpError } from '../middleware/error';
import { supabaseAdmin } from '../services/supabase';
import { isReportStatus, isValidTransition, type ReportStatus } from '../services/statusMachine';
import { CATEGORIES } from '../schemas/ai';

export const adminRouter = Router();

// Every admin route: authenticated AND server-side role check.
adminRouter.use(requireAuth, requireAdmin);

const statusBodySchema = z.object({
  status: z.string().refine(isReportStatus, 'Unknown status'),
  note: z.string().max(500).optional(),
  verify_resolution: z.boolean().optional(),
});

/** GET /api/admin/reports — queue with filters (priority/category/status). */
adminRouter.get('/reports', async (req, res, next) => {
  try {
    const { status, priority, category, limit } = req.query;
    let query = supabaseAdmin()
      .from('reports')
      .select('id, category, description, status, priority, priority_score, created_at, user_id, image_hash')
      .order('priority_score', { ascending: false })
      .order('created_at', { ascending: true })
      .limit(Math.min(Number(limit) || 100, 200));

    if (typeof status === 'string' && status) query = query.eq('status', status);
    if (typeof priority === 'string' && priority) query = query.eq('priority', priority);
    if (typeof category === 'string' && category) query = query.eq('category', category);

    const { data, error } = await query;
    if (error) throw new HttpError(502, 'Could not load reports');

    // Attach AI review flags + reporter display names.
    const ids = (data ?? []).map((r) => r.id);
    const [analysisRes, profilesRes] = await Promise.all([
      supabaseAdmin().from('report_analysis').select('report_id, category, confidence, requires_human_review').in('report_id', ids),
      supabaseAdmin().from('profiles').select('id, display_name').in('id', [...new Set((data ?? []).map((r) => r.user_id))]),
    ]);
    const analysisByReport = new Map((analysisRes.data ?? []).map((a) => [a.report_id, a]));
    const nameByUser = new Map((profilesRes.data ?? []).map((p) => [p.id, p.display_name]));

    res.json(
      (data ?? []).map((r) => ({
        id: r.id,
        category: r.category,
        description: r.description,
        status: r.status,
        priority: r.priority,
        priority_score: r.priority_score,
        created_at: r.created_at,
        reporter: nameByUser.get(r.user_id) ?? 'Unknown',
        ai: analysisByReport.get(r.id)
          ? {
              category: analysisByReport.get(r.id)!.category,
              confidence: Number(analysisByReport.get(r.id)!.confidence),
              requires_human_review: analysisByReport.get(r.id)!.requires_human_review,
            }
          : null,
      })),
    );
  } catch (e) {
    next(e);
  }
});

/** PATCH /api/admin/reports/:id/status — validated state machine. */
adminRouter.patch('/reports/:id/status', strictRateLimiter(30), async (req, res, next) => {
  try {
    const body = statusBodySchema.parse(req.body);
    const id = req.params.id;

    const { data: report } = await supabaseAdmin()
      .from('reports')
      .select('id, status')
      .eq('id', id)
      .maybeSingle();
    if (!report) throw new HttpError(404, 'Report not found');

    const from = report.status as ReportStatus;
    const to = body.status as ReportStatus;
    if (!isValidTransition(from, to)) {
      throw new HttpError(409, `Invalid transition: ${from} → ${to}`);
    }

    const { error } = await supabaseAdmin().rpc('update_report_status', {
      p_report_id: id,
      p_new_status: to,
      p_note: body.note ?? null,
      p_actor: req.user!.id,
      p_verify_resolution: body.verify_resolution ?? false,
    });
    if (error) {
      console.error('[admin status] rpc error:', error.message);
      throw new HttpError(502, 'Could not update the status');
    }

    res.json({ ok: true, status: to });
  } catch (e) {
    next(e);
  }
});

/** PATCH /api/admin/reports/:id/category — correct an AI classification. */
const categorySchema = z.object({ category: z.enum(CATEGORIES) });

adminRouter.patch('/reports/:id/category', async (req, res, next) => {
  try {
    const { category } = categorySchema.parse(req.body);
    const id = req.params.id;
    const { data: report } = await supabaseAdmin()
      .from('reports')
      .select('id, category')
      .eq('id', id)
      .maybeSingle();
    if (!report) throw new HttpError(404, 'Report not found');

    const { error } = await supabaseAdmin().from('reports').update({ category }).eq('id', id);
    if (error) throw new HttpError(502, 'Could not update the category');

    await supabaseAdmin().from('audit_logs').insert({
      actor_id: req.user!.id,
      action: 'admin.category_corrected',
      target_type: 'report',
      target_id: id,
      metadata: { from: report.category, to: category },
    });
    res.json({ ok: true, category });
  } catch (e) {
    next(e);
  }
});

/**
 * POST /api/admin/reports/:id/merge — confirm a duplicate suggestion.
 * Human decision required; the duplicate report is closed with a note.
 */
adminRouter.post('/reports/:id/merge', async (req, res, next) => {
  try {
    const schema = z.object({ duplicate_report_id: z.string().uuid() });
    const { duplicate_report_id } = schema.parse(req.body);
    const primaryId = req.params.id;

    const { data: dup } = await supabaseAdmin()
      .from('report_duplicates')
      .select('id, status')
      .eq('primary_report_id', primaryId)
      .eq('duplicate_report_id', duplicate_report_id)
      .maybeSingle();
    if (!dup) throw new HttpError(404, 'Duplicate suggestion not found');

    const { error: updErr } = await supabaseAdmin()
      .from('report_duplicates')
      .update({ status: 'confirmed', reviewed_by: req.user!.id, reviewed_at: new Date().toISOString() })
      .eq('id', dup.id);
    if (updErr) throw new HttpError(502, 'Could not confirm the merge');

    // Close the duplicate report through the validated state machine.
    const { data: dupReport } = await supabaseAdmin()
      .from('reports')
      .select('status')
      .eq('id', duplicate_report_id)
      .maybeSingle();
    if (dupReport && dupReport.status !== 'Rejected') {
      await supabaseAdmin().rpc('update_report_status', {
        p_report_id: duplicate_report_id,
        p_new_status: 'Rejected',
        p_note: `Merged as duplicate of ${primaryId}`,
        p_actor: req.user!.id,
        p_verify_resolution: false,
      });
    }

    await supabaseAdmin().from('audit_logs').insert({
      actor_id: req.user!.id,
      action: 'admin.duplicate_merged',
      target_type: 'report',
      target_id: duplicate_report_id,
      metadata: { primary_report_id: primaryId },
    });

    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

/** POST /api/admin/reports/:id/duplicates/:dupId/reject — dismiss suggestion. */
adminRouter.post('/reports/:id/duplicates/:dupId/reject', async (req, res, next) => {
  try {
    const { error } = await supabaseAdmin()
      .from('report_duplicates')
      .update({ status: 'rejected', reviewed_by: req.user!.id, reviewed_at: new Date().toISOString() })
      .eq('id', req.params.dupId)
      .eq('primary_report_id', req.params.id);
    if (error) throw new HttpError(502, 'Could not update the suggestion');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

/** POST /api/admin/reports/:id/verify-resolution — awards +20 points once. */
adminRouter.post('/reports/:id/verify-resolution', strictRateLimiter(20), async (req, res, next) => {
  try {
    const id = req.params.id;
    const { data: report } = await supabaseAdmin()
      .from('reports')
      .select('id, status, resolution_verified')
      .eq('id', id)
      .maybeSingle();
    if (!report) throw new HttpError(404, 'Report not found');
    if (report.status !== 'Resolved') throw new HttpError(409, 'Report must be Resolved before verification');

    const { error } = await supabaseAdmin().rpc('update_report_status', {
      p_report_id: id,
      p_new_status: 'Resolved',
      p_note: (req.body as { note?: string })?.note ?? 'Resolution photograph verified',
      p_actor: req.user!.id,
      p_verify_resolution: true,
    });
    if (error) throw new HttpError(502, 'Could not verify the resolution');

    await supabaseAdmin().from('audit_logs').insert({
      actor_id: req.user!.id,
      action: 'admin.resolution_verified',
      target_type: 'report',
      target_id: id,
      metadata: {},
    });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

/** GET /api/admin/analytics — REQ-AI-5 aggregates. */
adminRouter.get('/analytics', async (_req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin()
      .from('reports')
      .select('category, status, priority, latitude, longitude, created_at')
      .limit(10_000);
    if (error) throw new HttpError(502, 'Could not compute analytics');

    const rows = data ?? [];
    const byCategory = new Map<string, number>();
    const byArea = new Map<string, number>();
    for (const r of rows) {
      byCategory.set(r.category, (byCategory.get(r.category) ?? 0) + 1);
      if (r.latitude !== null && r.longitude !== null) {
        // ~11km grid cells for area-wise distribution.
        const cell = `${r.latitude.toFixed(1)},${r.longitude.toFixed(1)}`;
        byArea.set(cell, (byArea.get(cell) ?? 0) + 1);
      }
    }
    const resolved = rows.filter((r) => r.status === 'Resolved').length;
    const pending = rows.filter((r) => r.status !== 'Resolved' && r.status !== 'Rejected').length;

    res.json({
      total: rows.length,
      most_reported_categories: [...byCategory.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([category, count]) => ({ category, count })),
      high_priority_count: rows.filter((r) => r.priority === 'High' || r.priority === 'Critical').length,
      resolution_rate: rows.length === 0 ? 0 : Math.round((resolved / rows.length) * 1000) / 1000,
      pending_reports: pending,
      area_distribution: [...byArea.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 20)
        .map(([cell, count]) => ({ cell, count })),
    });
  } catch (e) {
    next(e);
  }
});

/** GET /api/admin/audit — recent audit trail. */
adminRouter.get('/audit', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 300);
    const { data, error } = await supabaseAdmin()
      .from('audit_logs')
      .select('actor_id, action, target_type, target_id, metadata, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw new HttpError(502, 'Could not load audit logs');
    res.json(data ?? []);
  } catch (e) {
    next(e);
  }
});

/** GET /api/admin/suspicious — heuristics for moderation review. */
adminRouter.get('/suspicious', async (_req, res, next) => {
  try {
    const { data } = await supabaseAdmin()
      .from('reports')
      .select('user_id, image_hash, created_at, id')
      .gte('created_at', new Date(Date.now() - 30 * 24 * 3_600_000).toISOString())
      .limit(5000);

    const rows = data ?? [];
    const perUser = new Map<string, number>();
    const perHash = new Map<string, string[]>();
    for (const r of rows) {
      perUser.set(r.user_id, (perUser.get(r.user_id) ?? 0) + 1);
      if (r.image_hash) {
        const list = perHash.get(r.image_hash) ?? [];
        list.push(r.id);
        perHash.set(r.image_hash, list);
      }
    }

    const flaggedUsers = [...perUser.entries()]
      .filter(([, count]) => count > 30)
      .map(([user_id, report_count]) => ({ user_id, report_count, reason: 'Unusually high volume' }));

    const reusedImages = [...perHash.entries()]
      .filter(([, ids]) => ids.length > 1)
      .map(([image_hash, report_ids]) => ({ image_hash: image_hash.slice(0, 12), report_ids, reason: 'Identical image reused' }));

    res.json({ flagged_users: flaggedUsers, reused_images: reusedImages.slice(0, 50) });
  } catch (e) {
    next(e);
  }
});
