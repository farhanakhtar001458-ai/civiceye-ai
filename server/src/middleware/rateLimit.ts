import type { NextFunction, Request, Response } from 'express';

/**
 * RATE LIMITING TEMPORARILY DISABLED (2026-12-12, per user request —
 * rate-limit errors were blocking testing).
 *
 * Both factories now return a pass-through middleware so every call site
 * (`apiRateLimiter()`, `strictRateLimiter(n)`) keeps working unchanged.
 *
 * TO RE-ENABLE (REQ-SEC-2): restore the express-rate-limit implementation
 * from git history (last version: `git log -- server/src/middleware/rateLimit.ts`)
 * and remove this comment. Config knobs already exist:
 * RATE_LIMIT_WINDOW_MS / RATE_LIMIT_MAX in server/src/config.ts.
 */

function passThrough(_req: Request, _res: Response, next: NextFunction): void {
  next();
}

/** Global API rate limiting — currently a no-op (see header comment). */
export function apiRateLimiter() {
  return passThrough;
}

/** Stricter limiter for expensive/auth endpoints — currently a no-op. */
export function strictRateLimiter(_max = 10) {
  return passThrough;
}
