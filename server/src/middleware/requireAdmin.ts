import type { NextFunction, Request, Response } from 'express';
import { supabaseAdmin } from '../services/supabase';

/**
 * Server-side role gate for admin routes (REQ-SCREEN-L / REQ-SEC-1).
 * Client-side checks are NEVER sufficient — this queries admin_roles on
 * every request with the service-role client.
 */
export async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user?.id) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const { data, error } = await supabaseAdmin()
      .from('admin_roles')
      .select('role')
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (error) {
      res.status(500).json({ error: 'Role check failed' });
      return;
    }
    if (!data || (data.role !== 'admin' && data.role !== 'moderator')) {
      res.status(403).json({ error: 'Administrator access required' });
      return;
    }
    next();
  } catch (e) {
    next(e);
  }
}
