import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { loadConfig } from '../config';
import { supabaseAdmin } from '../services/supabase';

export interface AuthUser {
  id: string;
  email?: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/**
 * Verifies the Supabase-issued Bearer JWT.
 * Fast path: local HS256 verification with SUPABASE_JWT_SECRET.
 * Fallback: authoritative lookup via supabase.auth.getUser (network call).
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing authorization token' });
      return;
    }
    const token = header.slice('Bearer '.length).trim();
    const config = loadConfig();

    if (config.SUPABASE_JWT_SECRET) {
      try {
        const payload = jwt.verify(token, config.SUPABASE_JWT_SECRET, {
          algorithms: ['HS256'],
          audience: 'authenticated',
        });
        if (typeof payload === 'object' && payload.sub) {
          req.user = { id: payload.sub, email: typeof payload.email === 'string' ? payload.email : undefined };
          next();
          return;
        }
      } catch {
        // fall through to authoritative lookup
      }
    }

    try {
      const { data, error } = await supabaseAdmin().auth.getUser(token);
      if (error || !data.user) {
        res.status(401).json({ error: 'Invalid or expired token' });
        return;
      }
      req.user = { id: data.user.id, email: data.user.email };
      next();
    } catch (lookupError) {
      // Network failure talking to Supabase Auth — safe, non-leaky response.
      console.error('[auth] token lookup failed:', lookupError instanceof Error ? lookupError.message : lookupError);
      res.status(503).json({ error: 'Authentication service unavailable' });
    }
  } catch (e) {
    next(e);
  }
}
