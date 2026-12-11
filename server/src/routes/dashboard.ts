import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { supabaseAdmin } from '../services/supabase';

export const dashboardRouter = Router();

/** GET /api/dashboard/stats — real, per-user, database-derived. */
dashboardRouter.get('/stats', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const { data, error } = await supabaseAdmin()
      .from('reports')
      .select('status, priority')
      .eq('user_id', userId)
      .limit(10_000);
    if (error) throw new HttpError(502, 'Could not load statistics');

    const rows = data ?? [];
    const resolved = rows.filter((r) => r.status === 'Resolved').length;
    const rejected = rows.filter((r) => r.status === 'Rejected').length;
    const pending = rows.length - resolved - rejected;
    const highPriority = rows.filter(
      (r) => (r.priority === 'High' || r.priority === 'Critical') && r.status !== 'Resolved' && r.status !== 'Rejected',
    ).length;

    const { data: score } = await supabaseAdmin()
      .from('leaderboard_scores')
      .select('contribution_points')
      .eq('user_id', userId)
      .maybeSingle();

    res.json({
      total_reports: rows.length,
      resolved_reports: resolved,
      pending_reports: pending,
      high_priority_reports: highPriority,
      contribution_points: score?.contribution_points ?? 0,
    });
  } catch (e) {
    next(e);
  }
});

/** GET /api/dashboard/recent — last 5 of the user's activity. */
dashboardRouter.get('/recent', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin()
      .from('reports')
      .select('id, category, description, status, created_at')
      .eq('user_id', req.user!.id)
      .order('created_at', { ascending: false })
      .limit(5);
    if (error) throw new HttpError(502, 'Could not load recent activity');

    res.json(
      (data ?? []).map((r) => ({
        id: r.id,
        title: `${r.category} — ${r.description.slice(0, 48)}${r.description.length > 48 ? '…' : ''}`,
        status: r.status,
        created_at: r.created_at,
      })),
    );
  } catch (e) {
    next(e);
  }
});
