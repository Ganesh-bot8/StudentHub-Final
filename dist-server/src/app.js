import express from 'express';
import { checkDatabaseHealth } from "./db/index.js";
import { apiWriteRateLimiter } from "./middleware/rate-limit.js";
import { authRouter } from "./routes/auth.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { learningRouter } from "./routes/learning.js";
import { careerRouter } from "./routes/career.js";
import { mentorRouter } from "./routes/mentor.js";
import { hackathonsRouter } from "./routes/hackathons.js";
import { workspaceRouter } from "./routes/workspace.js";
import { adminRouter } from "./routes/admin.js";
import { opportunitiesRouter } from "./routes/opportunities.js";
import { communityRouter } from "./routes/community.js";
export function createApiApp() {
    const app = express();
    app.disable('x-powered-by');
    app.set('trust proxy', 1);
    app.use((_req, res, next) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
        next();
    });
    app.use(express.json({ limit: '2mb' }));
    app.get('/api/health', async (_req, res) => {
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
    app.use('/api', (req, res, next) => {
        const method = req.method.toUpperCase();
        if (method === 'GET' ||
            method === 'HEAD' ||
            method === 'OPTIONS' ||
            req.path.startsWith('/auth/')) {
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
    app.use('/api', (_req, res) => {
        res.status(404).json({ error: 'API endpoint not found.' });
    });
    app.use((err, _req, res, _next) => {
        console.error('Unhandled API error:', err);
        if (res.headersSent)
            return;
        res.status(500).json({ error: 'An unexpected server error occurred.' });
    });
    return app;
}
