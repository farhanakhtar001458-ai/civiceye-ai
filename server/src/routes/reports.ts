import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';

import { loadConfig } from '../config';
import { requireAuth } from '../middleware/auth';
import { strictRateLimiter } from '../middleware/rateLimit';
import { HttpError } from '../middleware/error';
import { processImage } from '../services/image';
import { analyzeImage } from '../services/gemini';
import {
  categoryHasSafetyImpact,
  computePriorityScore,
} from '../services/scoring';
import { findDuplicates, type ReportCandidate } from '../services/duplicates';
import { supabaseAdmin } from '../services/supabase';
import { CATEGORIES } from '../schemas/ai';

export const reportsRouter = Router();

const config = loadConfig();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.MAX_UPLOAD_BYTES, files: 1 },
});

const createBodySchema = z.object({
  description: z.string().trim().min(10).max(1000),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
});

/** Public/coarse location precision (~110m) for non-owners. */
const coarsen = (v: number | null | undefined): number | null =>
  v === null || v === undefined ? null : Math.round(v * 1000) / 1000;

// ---------------------------------------------------------------
// POST /api/reports — full pipeline with real upload progress
// ---------------------------------------------------------------
reportsRouter.post(
  '/',
  strictRateLimiter(10),
  requireAuth,
  upload.single('image'),
  async (req, res, next) => {
    try {
      if (!req.user) throw new HttpError(401, 'Authentication required');
      if (!req.file) throw new HttpError(400, 'An image file is required');

      const body = createBodySchema.parse({
        description: req.body?.description,
        latitude: req.body?.latitude,
        longitude: req.body?.longitude,
      });

      // 1. Validate + process image (EXIF stripped, compressed, hashed).
      const processed = await processImage({
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
      });

      // 2. Duplicate candidates (same category is checked after AI; we query
      //    broadly by geo/time first, then filter in scoring).
      const geoCandidates = await fetchDuplicateCandidates(body.latitude, body.longitude);

      // 3. AI analysis — advisory, schema-validated, may fail safely.
      const ai = await analyzeImage({
        imageBase64: processed.buffer.toString('base64'),
        mimeType: processed.mimeType,
        description: body.description,
      });

      if (!ai.ok) console.error('[ai] analysis unavailable, using fallback category:', ai.reason);
      const category = ai.ok ? ai.analysis.category : 'Other Civic Issue';
      const safetyImpact = categoryHasSafetyImpact(category);

      // 4. Explainable priority score (needs final candidate set).
      const duplicates = findDuplicates(
        geoCandidates.filter((c) => c.category === category),
        {
          category,
          latitude: body.latitude ?? null,
          longitude: body.longitude ?? null,
          imageHash: processed.sha256,
          createdAt: new Date().toISOString(),
        },
      );

      const scoreResult = computePriorityScore({
        severity: ai.ok ? ai.analysis.severity : 'Medium',
        confidence: ai.ok ? ai.analysis.confidence : 0.3,
        independentReports: duplicates.length + 1,
        ageHours: 0,
        humanVerified: false,
        safetyImpact,
      });

      const analysisPayload = ai.ok
        ? {
            category: ai.analysis.category,
            confidence: ai.analysis.confidence,
            severity: ai.analysis.severity,
            priority_score: scoreResult.score,
            description: ai.analysis.description,
            suggested_action: ai.analysis.suggested_action,
            requires_human_review: ai.analysis.requires_human_review,
            ai_model: config.GEMINI_MODEL,
            raw: ai.raw,
          }
        : null;

      // 5. Upload processed image to private storage (safe uuid filename).
      const storagePath = `${req.user.id}/${randomUUID()}.jpg`;
      const { error: uploadErr } = await supabaseAdmin()
        .storage.from(config.STORAGE_BUCKET)
        .upload(storagePath, processed.buffer, {
          contentType: 'image/jpeg',
          upsert: false,
        });
      if (uploadErr) throw new HttpError(502, 'Image storage upload failed');

      // 6. Atomic DB write (report + image + analysis + history + notification).
      const { data: reportId, error: rpcError } = await supabaseAdmin().rpc('create_report', {
        p_user_id: req.user.id,
        p_category: category,
        p_description: body.description,
        p_priority: scoreResult.level,
        p_priority_score: scoreResult.score,
        p_priority_explanation: scoreResult.explanation,
        p_latitude: body.latitude ?? null,
        p_longitude: body.longitude ?? null,
        p_image_path: storagePath,
        p_mime_type: processed.mimeType,
        p_size_bytes: processed.sizeBytes,
        p_width: processed.width,
        p_height: processed.height,
        p_image_hash: processed.sha256,
        p_analysis: analysisPayload,
      });

      if (rpcError || !reportId) {
        // Best-effort cleanup so no orphan files linger.
        await supabaseAdmin().storage.from(config.STORAGE_BUCKET).remove([storagePath]).catch(() => undefined);
        console.error('[create_report] rpc failed:', rpcError?.message);
        throw new HttpError(502, 'Could not save the report. Please retry.');
      }

      // 7. Store duplicate SUGGESTIONS (human review required to merge).
      if (duplicates.length > 0) {
        const rows = duplicates.map((d) => ({
          primary_report_id: d.reportId,
          duplicate_report_id: reportId,
          confidence: d.confidence,
          method: d.method,
          status: 'suggested',
        }));
        await supabaseAdmin().from('report_duplicates').insert(rows);
      }

      res.status(201).json({
        id: reportId,
        priority: scoreResult.level,
        priority_score: scoreResult.score,
        ai_analysis: analysisPayload
          ? {
              category: analysisPayload.category,
              confidence: analysisPayload.confidence,
              severity: analysisPayload.severity,
              priority_score: analysisPayload.priority_score,
              description: analysisPayload.description,
              suggested_action: analysisPayload.suggested_action,
              requires_human_review: analysisPayload.requires_human_review,
            }
          : null,
        duplicate_suggestions: duplicates.map((d) => ({
          report_id: d.reportId,
          confidence: d.confidence,
          factors: d.factors,
        })),
      });
    } catch (e) {
      next(e);
    }
  },
);

async function fetchDuplicateCandidates(
  latitude?: number,
  longitude?: number,
): Promise<ReportCandidate[]> {
  let query = supabaseAdmin()
    .from('reports')
    .select('id, category, latitude, longitude, image_hash, created_at')
    .neq('status', 'Rejected')
    .gte('created_at', new Date(Date.now() - 7 * 24 * 3_600_000).toISOString())
    .limit(200);

  // Bounding box prefilter (~2km) when location present.
  if (latitude !== undefined && longitude !== undefined) {
    const dLat = 0.018; // ~2km
    const dLon = 0.018 / Math.max(0.1, Math.cos((latitude * Math.PI) / 180));
    query = query
      .gte('latitude', latitude - dLat)
      .lte('latitude', latitude + dLat)
      .gte('longitude', longitude - dLon)
      .lte('longitude', longitude + dLon);
  }

  const { data } = await query;
  return ((data ?? []) as {
    id: string;
    category: string;
    latitude: number | null;
    longitude: number | null;
    image_hash: string | null;
    created_at: string;
  }[]).map((r) => ({
    id: r.id,
    category: r.category,
    latitude: r.latitude,
    longitude: r.longitude,
    imageHash: r.image_hash,
    createdAt: r.created_at,
  }));
}

// ---------------------------------------------------------------
// GET /api/reports/public — sanitized, coarsened, filterable
// ---------------------------------------------------------------
reportsRouter.get('/public', requireAuth, async (req, res, next) => {
  try {
    const { category, priority, status } = req.query;
    let query = supabaseAdmin()
      .from('reports')
      .select('id, category, priority, status, latitude, longitude, created_at')
      .order('created_at', { ascending: false })
      .limit(300);

    if (typeof category === 'string' && category.length > 0) query = query.eq('category', category);
    if (typeof priority === 'string' && priority.length > 0) query = query.eq('priority', priority);
    if (typeof status === 'string' && status === 'open') query = query.not('status', 'in', '("Resolved","Rejected")');
    if (typeof status === 'string' && status === 'resolved') query = query.eq('status', 'Resolved');

    const { data, error } = await query;
    if (error) throw new HttpError(502, 'Could not load public reports');

    res.json(
      (data ?? []).map((r) => ({
        id: r.id,
        category: r.category,
        priority: r.priority,
        status: r.status,
        // Coarse public precision — never exact personal locations.
        latitude: coarsen(r.latitude),
        longitude: coarsen(r.longitude),
        created_at: r.created_at,
      })),
    );
  } catch (e) {
    next(e);
  }
});

// ---------------------------------------------------------------
// GET /api/reports/mine — reporter's own list
// ---------------------------------------------------------------
reportsRouter.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin()
      .from('reports')
      .select('id, category, status, priority, priority_score, created_at')
      .eq('user_id', req.user!.id)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw new HttpError(502, 'Could not load your reports');
    res.json(data ?? []);
  } catch (e) {
    next(e);
  }
});

// ---------------------------------------------------------------
// GET /api/reports/:id — details (+ signed image URL for owner/any authed)
// ---------------------------------------------------------------
reportsRouter.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = req.params.id;
    const { data: report, error } = await supabaseAdmin()
      .from('reports')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new HttpError(502, 'Could not load the report');
    if (!report) throw new HttpError(404, 'Report not found');

    const isOwner = report.user_id === req.user!.id;

    const [analysisRes, historyRes, imageRes, dupRes] = await Promise.all([
      supabaseAdmin().from('report_analysis').select('*').eq('report_id', id).maybeSingle(),
      supabaseAdmin()
        .from('report_status_history')
        .select('from_status, to_status, note, created_at')
        .eq('report_id', id)
        .order('created_at', { ascending: true }),
      supabaseAdmin().from('report_images').select('storage_path').eq('report_id', id).limit(1),
      supabaseAdmin()
        .from('report_duplicates')
        .select('primary_report_id, duplicate_report_id, confidence, status, method')
        .or(`primary_report_id.eq.${id},duplicate_report_id.eq.${id}`)
        .eq('status', 'suggested'),
    ]);

    let imageUrl: string | null = null;
    const storagePath = imageRes.data?.[0]?.storage_path;
    if (storagePath) {
      const { data: signed } = await supabaseAdmin()
        .storage.from(config.STORAGE_BUCKET)
        .createSignedUrl(storagePath, 3600);
      imageUrl = signed?.signedUrl ?? null;
    }

    res.json({
      id: report.id,
      status: report.status,
      category: report.category,
      priority: report.priority,
      priority_score: report.priority_score,
      description: report.description,
      created_at: report.created_at,
      image_url: imageUrl,
      // Owner sees finer precision; everyone else gets coarse public coords.
      latitude: isOwner ? report.latitude : coarsen(report.latitude),
      longitude: isOwner ? report.longitude : coarsen(report.longitude),
      analysis: analysisRes.data
        ? {
            confidence: Number(analysisRes.data.confidence),
            severity: analysisRes.data.severity,
            suggested_action: analysisRes.data.suggested_action,
            requires_human_review: analysisRes.data.requires_human_review,
          }
        : null,
      status_history: historyRes.data ?? [],
      duplicate_suggestions: (dupRes.data ?? []).map((d) => ({
        report_id:
          d.primary_report_id === id ? d.duplicate_report_id : d.primary_report_id,
        confidence: d.confidence,
      })),
      is_owner: isOwner,
    });
  } catch (e) {
    next(e);
  }
});

// ---------------------------------------------------------------
// POST /api/reports/:id/correct — user corrects AI classification
// ---------------------------------------------------------------
const correctSchema = z.object({ category: z.enum(CATEGORIES) });

reportsRouter.post('/:id/correct', requireAuth, async (req, res, next) => {
  try {
    const { category } = correctSchema.parse(req.body);
    const id = req.params.id;

    const { data: report } = await supabaseAdmin()
      .from('reports')
      .select('id, user_id, status, category')
      .eq('id', id)
      .maybeSingle();
    if (!report) throw new HttpError(404, 'Report not found');
    if (report.user_id !== req.user!.id) throw new HttpError(403, 'Not your report');
    if (!['Submitted', 'Under Review', 'Needs More Information'].includes(report.status)) {
      throw new HttpError(409, 'Category can no longer be corrected at this stage');
    }

    const { error } = await supabaseAdmin()
      .from('reports')
      .update({ category })
      .eq('id', id);
    if (error) throw new HttpError(502, 'Could not update the category');

    await supabaseAdmin().from('audit_logs').insert({
      actor_id: req.user!.id,
      action: 'report.category_corrected',
      target_type: 'report',
      target_id: id,
      metadata: { from: report.category, to: category },
    });

    res.json({ ok: true, category });
  } catch (e) {
    next(e);
  }
});
