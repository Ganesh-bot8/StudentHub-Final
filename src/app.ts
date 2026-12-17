import express, { type NextFunction, type Request, type Response } from 'express';
import { checkDatabaseHealth } from './db/index.ts';
import { apiWriteRateLimiter } from './middleware/rate-limit.ts';
import { authRouter } from './routes/auth.ts';
import { dashboardRouter } from './routes/dashboard.ts';
import { learningRouter } from './routes/learning.ts';
import { careerRouter } from './routes/career.ts';
import { mentorRouter } from './routes/mentor.ts';
import { hackathonsRouter } from './routes/hackathons.ts';
import { workspaceRouter } from './routes/workspace.ts';
import { adminRouter } from './routes/admin.ts';
import { opportunitiesRouter } from './routes/opportunities.ts';
import { communityRouter } from './routes/community.ts';

export function createApiApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=()'
    );
    next();
  });

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', async (_req: Request, res: Response) => {
    const dbHealthy = await checkDatabaseHealth();
    if (!dbHealthy) {
      res.status(503).json({
        status: 'degraded',
        service: 'StudentHub',
        database: 'disconnected',
      });
      return;
    }

    res.json({
      status: 'ok',
      service: 'StudentHub',
      database: 'connected',
    });
  });

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const method = req.method.toUpperCase();
    if (
      method === 'GET' ||
      method === 'HEAD' ||
      method === 'OPTIONS' ||
      req.path.startsWith('/auth/')
    ) {
      next();
      return;
    }
    apiWriteRateLimiter(req, res, next);
  });

  app.use('/api/auth', authRouter);
  app.use('/api', dashboardRouter);
  app.use('/api', learningRouter);
  app.use('/api', careerRouter);
  app.use('/api/mentor', mentorRouter);
  app.use('/api/hackathons', hackathonsRouter);
  app.use('/api/opportunities', opportunitiesRouter);
  app.use('/api/community', communityRouter);
  app.use('/api', workspaceRouter);
  app.use('/api/admin', adminRouter);

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled API error:', err);
    if (res.headersSent) return;
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}
