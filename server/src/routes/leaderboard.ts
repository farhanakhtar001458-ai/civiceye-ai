import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { supabaseAdmin } from '../services/supabase';

export const leaderboardRouter = Router();

const querySchema = z.object({
  scope: z.enum(['overall', 'monthly']).default('overall'),
});

/**
 * GET /api/leaderboard — server-computed ranking via SQL RPC.
 * Only display names + public aggregates; never emails or private data.
 * Scores come exclusively from verified status transitions (anti-manipulation).
 */
leaderboardRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const { scope } = querySchema.parse(req.query);
    const { data, error } = await supabaseAdmin().rpc('leaderboard', { p_scope: scope });
    if (error) {
      console.error('[leaderboard] rpc error:', error.message);
      throw new HttpError(502, 'Could not load leaderboard');
    }
    type LeaderboardRow = {
      rank: number | string;
      display_name: string;
      contribution_points: number | string;
      accepted_reports: number | string;
      verified_resolved: number | string;
      monthly_points: number | string;
    };
    res.json(
      ((data ?? []) as LeaderboardRow[]).map((row) => ({
        rank: Number(row.rank),
        display_name: row.display_name,
        contribution_points: Number(row.contribution_points),
        accepted_reports: Number(row.accepted_reports),
        verified_resolved: Number(row.verified_resolved),
        monthly_points: Number(row.monthly_points),
      })),
    );
  } catch (e) {
    next(e);
  }
});
