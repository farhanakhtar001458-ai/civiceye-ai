import rateLimit from 'express-rate-limit';
import { loadConfig } from '../config';

/**
 * Global API rate limiting (REQ-SEC-2). Auth-sensitive routes add a
 * stricter limiter on top in their own files.
 */
export function apiRateLimiter() {
  const config = loadConfig();
  return rateLimit({
    windowMs: config.RATE_LIMIT_WINDOW_MS,
    max: config.RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Slow down and retry shortly.' },
  });
}

/** Stricter limiter for expensive/auth endpoints (10/min default). */
export function strictRateLimiter(max = 10) {
  const config = loadConfig();
  return rateLimit({
    windowMs: config.RATE_LIMIT_WINDOW_MS,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit reached for this operation.' },
  });
}
