import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { supabaseAdmin } from '../services/supabase';

export const notificationsRouter = Router();

/** GET /api/notifications — the user's own notifications (newest first). */
notificationsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin()
      .from('notifications')
      .select('id, title, body, type, report_id, read, created_at')
      .eq('user_id', req.user!.id)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) throw new HttpError(502, 'Could not load notifications');
    res.json(data ?? []);
  } catch (e) {
    next(e);
  }
});

/** POST /api/notifications/read-all — mark everything read (idempotent). */
notificationsRouter.post('/read-all', requireAuth, async (req, res, next) => {
  try {
    const { error } = await supabaseAdmin()
      .from('notifications')
      .update({ read: true })
      .eq('user_id', req.user!.id)
      .eq('read', false);
    if (error) throw new HttpError(502, 'Could not update notifications');
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});
