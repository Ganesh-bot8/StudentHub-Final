import { Router } from 'express';
import { and, desc, eq, or } from 'drizzle-orm';
import { db } from "../db/index.js";
import { customRoadmaps, learningResources, resourceProgress, roadmapProgress, } from "../db/schema.js";
import { BUILTIN_ROADMAPS } from "../data/catalog.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { searchLearningHub } from "../integrations/sync-service.js";
import { ensureCuratedResources, logActivity } from "../services/activity.js";
import { cleanString, isValidRequiredHttpUrl, sanitizeHttpUrl } from "../services/validation.js";
export const learningRouter = Router();
learningRouter.get('/roadmaps', optionalAuth, async (req, res) => {
    try {
        if (!req.dbUser) {
            res.json({
                roadmaps: BUILTIN_ROADMAPS,
                progress: [],
                customRoadmaps: [],
            });
            return;
        }
        const userId = req.dbUser.id;
        const [progress, custom] = await Promise.all([
            db.select().from(roadmapProgress).where(eq(roadmapProgress.userId, userId)),
            db
                .select()
                .from(customRoadmaps)
                .where(eq(customRoadmaps.userId, userId))
                .orderBy(desc(customRoadmaps.createdAt)),
        ]);
        res.json({
            roadmaps: BUILTIN_ROADMAPS,
            progress,
            customRoadmaps: custom,
        });
    }
    catch (error) {
        console.error('Roadmaps load failed:', error);
        res.status(500).json({ error: 'Failed to load roadmaps.' });
    }
});
learningRouter.post('/roadmaps/progress', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const body = (req.body ?? {});
    const roadmapKey = cleanString(body['roadmapKey'], 80);
    const stepId = cleanString(body['stepId'], 80);
    const completed = Boolean(body['completed']);
    const notes = cleanString(body['notes'], 1000);
    if (!roadmapKey || !stepId) {
        res.status(400).json({ error: 'Roadmap key and step ID are required.' });
        return;
    }
    try {
        const existing = await db
            .select()
            .from(roadmapProgress)
            .where(and(eq(roadmapProgress.userId, userId), eq(roadmapProgress.roadmapKey, roadmapKey), eq(roadmapProgress.stepId, stepId)))
            .limit(1);
        let record;
        if (existing.length > 0) {
            const updated = await db
                .update(roadmapProgress)
                .set({ completed, notes, updatedAt: new Date() })
                .where(eq(roadmapProgress.id, existing[0].id))
                .returning();
            record = updated[0];
        }
        else {
            const inserted = await db
                .insert(roadmapProgress)
                .values({ userId, roadmapKey, stepId, completed, notes })
                .returning();
            record = inserted[0];
        }
        await logActivity(userId, completed ? 'Completed roadmap step' : 'Updated roadmap step', 'Learning Roadmaps', `${roadmapKey} (${stepId})`);
        res.json({ progress: record });
    }
    catch (error) {
        console.error('Roadmap progress update failed:', error);
        res.status(500).json({ error: 'Failed to save roadmap progress.' });
    }
});
learningRouter.post('/roadmaps/custom', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 120);
    const description = cleanString(body['description'], 400);
    const rawSteps = Array.isArray(body['steps']) ? body['steps'] : [];
    if (title.length < 2) {
        res.status(400).json({ error: 'Roadmap title is required.' });
        return;
    }
    const steps = rawSteps
        .slice(0, 20)
        .map((s, idx) => {
        const obj = (s ?? {});
        return {
            id: cleanString(obj['id'], 40) || `custom-${Date.now()}-${idx}`,
            title: cleanString(obj['title'], 120),
            summary: cleanString(obj['summary'], 300),
        };
    })
        .filter((s) => s.title.length > 0);
    if (steps.length === 0) {
        res.status(400).json({ error: 'Add at least one milestone step.' });
        return;
    }
    try {
        const inserted = await db
            .insert(customRoadmaps)
            .values({ userId, title, description, steps })
            .returning();
        await logActivity(userId, 'Created custom roadmap', 'Learning Roadmaps', title);
        res.status(201).json({ roadmap: inserted[0] });
    }
    catch (error) {
        console.error('Custom roadmap insert failed:', error);
        res.status(500).json({ error: 'Failed to create roadmap.' });
    }
});
learningRouter.delete('/roadmaps/custom/:id', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid roadmap ID.' });
        return;
    }
    try {
        await db
            .delete(customRoadmaps)
            .where(and(eq(customRoadmaps.id, id), eq(customRoadmaps.userId, userId)));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Delete custom roadmap failed:', error);
        res.status(500).json({ error: 'Failed to delete roadmap.' });
    }
});
learningRouter.get('/resources', optionalAuth, async (req, res) => {
    try {
        await ensureCuratedResources();
        const resources = req.dbUser
            ? await db
                .select()
                .from(learningResources)
                .where(or(eq(learningResources.isGlobal, true), eq(learningResources.userId, req.dbUser.id)))
                .orderBy(desc(learningResources.createdAt))
            : await db
                .select()
                .from(learningResources)
                .where(eq(learningResources.isGlobal, true))
                .orderBy(desc(learningResources.createdAt));
        const progress = req.dbUser
            ? await db
                .select()
                .from(resourceProgress)
                .where(eq(resourceProgress.userId, req.dbUser.id))
            : [];
        res.json({ resources, progress });
    }
    catch (error) {
        console.error('Resources fetch failed:', error);
        res.status(500).json({ error: 'Failed to load learning resources.' });
    }
});
learningRouter.get('/resources/discover', optionalAuth, async (req, res) => {
    const q = cleanString(req.query['q'], 80) || 'dsa interview';
    const rawProvider = cleanString(req.query['provider'], 30).toLowerCase();
    const allowedProviders = new Set([
        'all',
        'youtube',
        'forem',
        'github',
        'stackexchange',
    ]);
    const provider = (allowedProviders.has(rawProvider) ? rawProvider : 'all');
    try {
        const result = await searchLearningHub(q, provider);
        res.json(result);
    }
    catch (error) {
        console.error('Learning Hub discovery failed:', error);
        res.status(500).json({ error: 'Failed to search external learning providers.' });
    }
});
learningRouter.post('/resources', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 140);
    const category = cleanString(body['category'], 60) || 'General';
    const resourceType = cleanString(body['resourceType'], 40) || 'Article';
    const description = cleanString(body['description'], 400);
    if (title.length < 2) {
        res.status(400).json({ error: 'Resource title is required.' });
        return;
    }
    if (!isValidRequiredHttpUrl(body['url'])) {
        res.status(400).json({ error: 'Provide a valid http:// or https:// URL.' });
        return;
    }
    const url = sanitizeHttpUrl(body['url']);
    try {
        const inserted = await db
            .insert(learningResources)
            .values({
            userId,
            title,
            category,
            resourceType,
            url,
            description,
            isGlobal: false,
        })
            .returning();
        await logActivity(userId, 'Added learning resource', 'Learning Resources', title);
        res.status(201).json({ resource: inserted[0] });
    }
    catch (error) {
        console.error('Resource create failed:', error);
        res.status(500).json({ error: 'Failed to add learning resource.' });
    }
});
learningRouter.post('/resources/:id/progress', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const resourceId = Number(req.params['id']);
    const status = cleanString(req.body?.['status'], 20) || 'completed';
    if (!Number.isInteger(resourceId)) {
        res.status(400).json({ error: 'Invalid resource ID.' });
        return;
    }
    try {
        const existing = await db
            .select()
            .from(resourceProgress)
            .where(and(eq(resourceProgress.userId, userId), eq(resourceProgress.resourceId, resourceId)))
            .limit(1);
        let record;
        if (existing.length > 0) {
            const updated = await db
                .update(resourceProgress)
                .set({ status, updatedAt: new Date() })
                .where(eq(resourceProgress.id, existing[0].id))
                .returning();
            record = updated[0];
        }
        else {
            const inserted = await db
                .insert(resourceProgress)
                .values({ userId, resourceId, status })
                .returning();
            record = inserted[0];
        }
        res.json({ progress: record });
    }
    catch (error) {
        console.error('Resource progress failed:', error);
        res.status(500).json({ error: 'Failed to update resource status.' });
    }
});
learningRouter.delete('/resources/:id', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const resourceId = Number(req.params['id']);
    if (!Number.isInteger(resourceId)) {
        res.status(400).json({ error: 'Invalid resource ID.' });
        return;
    }
    try {
        await db
            .delete(learningResources)
            .where(and(eq(learningResources.id, resourceId), eq(learningResources.userId, userId)));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Delete resource failed:', error);
        res.status(500).json({ error: 'Failed to delete resource.' });
    }
});
