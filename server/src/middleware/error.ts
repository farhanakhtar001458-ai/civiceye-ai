import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ImageValidationError } from '../services/image';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

/**
 * Central error handler — safe messages only, never leaks stack traces,
 * SQL, keys or internal paths (REQ-SEC-2).
 */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({ error: 'Validation failed', details: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`) });
    return;
  }
  if (err instanceof ImageValidationError) {
    res.status(400).json({ error: err.message });
    return;
  }
  // Multer file-size errors etc.
  const e = err as { code?: string; name?: string; message?: string };
  if (e?.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: 'Image exceeds the size limit' });
    return;
  }
  if (e?.name === 'MulterError') {
    res.status(400).json({ error: 'Invalid file upload' });
    return;
  }

  // Unknown error: log server-side, return a generic message.
  console.error('[error]', e instanceof Error ? e.message : e);
  res.status(500).json({ error: 'Internal server error' });
}

export function notFound(_req: Request, res: Response): void {
  res.status(404).json({ error: 'Not found' });
}
