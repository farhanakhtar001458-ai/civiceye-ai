import { Router } from 'express';

export const healthRouter = Router();

/** Liveness/readiness probe for Render — no secrets, no DB writes. */
healthRouter.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'civiceye-api', time: new Date().toISOString() });
});
