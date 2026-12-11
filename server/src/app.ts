import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import { loadConfig } from './config';
import { apiRateLimiter } from './middleware/rateLimit';
import { errorHandler, notFound } from './middleware/error';
import { healthRouter } from './routes/health';
import { reportsRouter } from './routes/reports';
import { dashboardRouter } from './routes/dashboard';
import { leaderboardRouter } from './routes/leaderboard';
import { notificationsRouter } from './routes/notifications';
import { adminRouter } from './routes/admin';
import { summaryRouter } from './routes/summary';

export function createApp() {
  const config = loadConfig();
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: config.CORS_ORIGINS === '*' ? true : config.CORS_ORIGINS.split(',').map((s) => s.trim()),
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  );
  // JSON bodies (JSON routes); multipart handled by multer per-route.
  app.use(express.json({ limit: '256kb' }));
  app.use(apiRateLimiter());

  app.use('/healthz', healthRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/leaderboard', leaderboardRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/admin/summary', summaryRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
