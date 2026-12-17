import crypto from 'node:crypto';
import { Router } from 'express';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from "../db/index.js";
import { guestUsage, mentorMessages, mentorSessions, projects, roadmapProgress, } from "../db/schema.js";
import { optionalAuth, requireAuth, } from "../middleware/auth.js";
import { aiRateLimiter } from "../middleware/rate-limit.js";
import { logActivity } from "../services/activity.js";
import { isRequestHttps, parseCookieValue, setGuestCookie, signGuestId, verifySignedGuestId, } from "../services/auth-tokens.js";
import { generateCareerMentorReply, isGeminiConfigured, } from "../services/gemini.js";
import { cleanString } from "../services/validation.js";
export const mentorRouter = Router();
const GUEST_MESSAGE_LIMIT = 3;
const VALID_MODES = new Set([
    'career',
    'dsa',
    'resume',
    'interview',
    'hackathon',
]);
function normalizeMode(raw) {
    const s = cleanString(raw, 20).toLowerCase();
    return VALID_MODES.has(s) ? s : 'career';
}
function buildSessionTitleFromPrompt(prompt) {
    const clean = prompt.replace(/\s+/g, ' ').trim();
    if (!clean)
        return 'New Conversation';
    return clean.length > 52 ? `${clean.slice(0, 49)}...` : clean;
}
function resolveOrCreateGuestId(req, res) {
    const fromCookie = verifySignedGuestId(parseCookieValue(req.headers.cookie, 'sh_guest'));
    const fromHeader = verifySignedGuestId(typeof req.headers['x-guest-token'] === 'string'
        ? req.headers['x-guest-token']
        : undefined);
    const existing = fromCookie || fromHeader;
    if (existing)
        return existing;
    const newGuestId = `guest_${crypto.randomUUID()}`;
    const signed = signGuestId(newGuestId);
    setGuestCookie(res, signed, isRequestHttps(req));
    res.setHeader('X-Guest-Token', signed);
    return newGuestId;
}
async function getGuestUsed(guestId) {
    const rows = await db
        .select()
        .from(guestUsage)
        .where(eq(guestUsage.guestId, guestId))
        .limit(1);
    return rows[0]?.used ?? 0;
}
mentorRouter.get('/usage', optionalAuth, async (req, res) => {
    try {
        if (req.dbUser) {
            res.json({
                logged_in: true,
                unlimited: true,
                remaining: null,
                geminiConfigured: isGeminiConfigured(),
            });
            return;
        }
        const guestId = resolveOrCreateGuestId(req, res);
        const used = await getGuestUsed(guestId);
        const remaining = Math.max(0, GUEST_MESSAGE_LIMIT - used);
        res.json({
            logged_in: false,
            unlimited: false,
            limit: GUEST_MESSAGE_LIMIT,
            used,
            remaining,
            guestToken: signGuestId(guestId),
            geminiConfigured: isGeminiConfigured(),
        });
    }
    catch (error) {
        console.error('Mentor usage check failed:', error);
        res.status(500).json({ error: 'Unable to check AI Mentor allowance.' });
    }
});
// --------------------------------------------------
// MULTI-SESSION MANAGEMENT
// --------------------------------------------------
mentorRouter.get('/sessions', requireAuth, async (req, res) => {
    try {
        const sessions = await db
            .select()
            .from(mentorSessions)
            .where(eq(mentorSessions.userId, req.dbUser.id))
            .orderBy(desc(mentorSessions.updatedAt));
        res.json({ sessions });
    }
    catch (error) {
        console.error('Mentor sessions fetch failed:', error);
        res.status(500).json({ error: 'Failed to load mentor conversations.' });
    }
});
mentorRouter.post('/sessions', requireAuth, async (req, res) => {
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 120) || 'New Conversation';
    const mode = normalizeMode(body['mode']);
    try {
        const inserted = await db
            .insert(mentorSessions)
            .values({
            userId: req.dbUser.id,
            title,
            mode,
        })
            .returning();
        res.status(201).json({ session: inserted[0] });
    }
    catch (error) {
        console.error('Mentor session create failed:', error);
        res.status(500).json({ error: 'Failed to create conversation.' });
    }
});
mentorRouter.patch('/sessions/:id', requireAuth, async (req, res) => {
    const sessionId = Number(req.params['id']);
    if (!Number.isInteger(sessionId)) {
        res.status(400).json({ error: 'Invalid session ID.' });
        return;
    }
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 120);
    const mode = body['mode'] !== undefined ? normalizeMode(body['mode']) : undefined;
    if (!title && !mode) {
        res.status(400).json({ error: 'Provide title or mode to update.' });
        return;
    }
    try {
        const updated = await db
            .update(mentorSessions)
            .set({
            ...(title ? { title } : {}),
            ...(mode ? { mode } : {}),
            updatedAt: new Date(),
        })
            .where(and(eq(mentorSessions.id, sessionId), eq(mentorSessions.userId, req.dbUser.id)))
            .returning();
        if (updated.length === 0) {
            res.status(404).json({ error: 'Conversation not found.' });
            return;
        }
        res.json({ session: updated[0] });
    }
    catch (error) {
        console.error('Mentor session update failed:', error);
        res.status(500).json({ error: 'Failed to update conversation.' });
    }
});
mentorRouter.delete('/sessions/:id', requireAuth, async (req, res) => {
    const sessionId = Number(req.params['id']);
    if (!Number.isInteger(sessionId)) {
        res.status(400).json({ error: 'Invalid session ID.' });
        return;
    }
    try {
        const deleted = await db
            .delete(mentorSessions)
            .where(and(eq(mentorSessions.id, sessionId), eq(mentorSessions.userId, req.dbUser.id)))
            .returning({ id: mentorSessions.id });
        if (deleted.length === 0) {
            res.status(404).json({ error: 'Conversation not found.' });
            return;
        }
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Mentor session delete failed:', error);
        res.status(500).json({ error: 'Failed to delete conversation.' });
    }
});
mentorRouter.get('/sessions/:id/messages', requireAuth, async (req, res) => {
    const sessionId = Number(req.params['id']);
    if (!Number.isInteger(sessionId)) {
        res.status(400).json({ error: 'Invalid session ID.' });
        return;
    }
    try {
        const owned = await db
            .select()
            .from(mentorSessions)
            .where(and(eq(mentorSessions.id, sessionId), eq(mentorSessions.userId, req.dbUser.id)))
            .limit(1);
        if (owned.length === 0) {
            res.status(404).json({ error: 'Conversation not found.' });
            return;
        }
        const messages = await db
            .select()
            .from(mentorMessages)
            .where(and(eq(mentorMessages.userId, req.dbUser.id), eq(mentorMessages.sessionId, sessionId)))
            .orderBy(asc(mentorMessages.createdAt))
            .limit(120);
        res.json({ session: owned[0], messages });
    }
    catch (error) {
        console.error('Mentor session messages fetch failed:', error);
        res.status(500).json({ error: 'Failed to load messages.' });
    }
});
// Legacy compatibility endpoints for single-thread history
mentorRouter.get('/history', requireAuth, async (req, res) => {
    try {
        const messages = await db
            .select()
            .from(mentorMessages)
            .where(and(eq(mentorMessages.userId, req.dbUser.id), eq(mentorMessages.contextType, 'career')))
            .orderBy(asc(mentorMessages.createdAt))
            .limit(80);
        res.json({ messages });
    }
    catch (error) {
        console.error('Mentor history fetch failed:', error);
        res.status(500).json({ error: 'Failed to load chat history.' });
    }
});
mentorRouter.delete('/history', requireAuth, async (req, res) => {
    try {
        await db
            .delete(mentorMessages)
            .where(and(eq(mentorMessages.userId, req.dbUser.id), eq(mentorMessages.contextType, 'career')));
        res.json({ cleared: true });
    }
    catch (error) {
        console.error('Mentor history clear failed:', error);
        res.status(500).json({ error: 'Failed to clear chat history.' });
    }
});
mentorRouter.post('/chat', optionalAuth, aiRateLimiter, async (req, res) => {
    if (!isGeminiConfigured()) {
        res.status(500).json({
            error: 'Gemini API key is missing. Add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
    }
    const body = (req.body ?? {});
    const message = cleanString(body['message'], 4000);
    if (!message) {
        res.status(400).json({ error: 'Please enter a message.' });
        return;
    }
    let mode = normalizeMode(body['mode']);
    const requestedSessionId = typeof body['sessionId'] === 'number' && Number.isInteger(body['sessionId'])
        ? body['sessionId']
        : null;
    const user = req.dbUser;
    let guestId = null;
    try {
        if (!user) {
            guestId = resolveOrCreateGuestId(req, res);
            const used = await getGuestUsed(guestId);
            if (used >= GUEST_MESSAGE_LIMIT) {
                res.status(403).json({
                    error: 'Your 3 free AI messages have been used.',
                    code: 'GUEST_LIMIT_REACHED',
                    message: 'Sign in or create an account for unlimited AI Career Mentor guidance.',
                });
                return;
            }
        }
        let activeSession = null;
        let priorTurns = [];
        let studentContext = 'Guest student exploring StudentHub';
        if (user) {
            if (requestedSessionId !== null) {
                const foundSessions = await db
                    .select()
                    .from(mentorSessions)
                    .where(and(eq(mentorSessions.id, requestedSessionId), eq(mentorSessions.userId, user.id)))
                    .limit(1);
                if (foundSessions.length === 0) {
                    res.status(404).json({ error: 'Mentor conversation not found.' });
                    return;
                }
                activeSession = foundSessions[0];
                if (body['mode'] === undefined) {
                    mode = normalizeMode(activeSession.mode);
                }
            }
            else {
                const created = await db
                    .insert(mentorSessions)
                    .values({
                    userId: user.id,
                    title: buildSessionTitleFromPrompt(message),
                    mode,
                })
                    .returning();
                activeSession = created[0];
            }
            const [priorRows, userProjects, completedSteps] = await Promise.all([
                db
                    .select({
                    role: mentorMessages.role,
                    content: mentorMessages.content,
                })
                    .from(mentorMessages)
                    .where(and(eq(mentorMessages.userId, user.id), eq(mentorMessages.sessionId, activeSession.id)))
                    .orderBy(desc(mentorMessages.createdAt))
                    .limit(12),
                db
                    .select({ title: projects.title, status: projects.status })
                    .from(projects)
                    .where(eq(projects.userId, user.id))
                    .orderBy(desc(projects.updatedAt))
                    .limit(3),
                db
                    .select({ roadmapKey: roadmapProgress.roadmapKey })
                    .from(roadmapProgress)
                    .where(and(eq(roadmapProgress.userId, user.id), eq(roadmapProgress.completed, true))),
            ]);
            priorTurns = priorRows
                .reverse()
                .map((row) => ({
                role: row.role === 'assistant' ? 'assistant' : 'user',
                content: row.content,
            }));
            studentContext = [
                `Name: ${user.fullName}`,
                user.headline ? `Headline: ${user.headline}` : '',
                user.targetRole ? `Target Role: ${user.targetRole}` : '',
                user.university ? `University: ${user.university}` : '',
                user.skills.length > 0 ? `Skills: ${user.skills.join(', ')}` : '',
                completedSteps.length > 0
                    ? `Completed Roadmap Steps: ${completedSteps.length}`
                    : '',
                userProjects.length > 0
                    ? `Recent Projects: ${userProjects
                        .map((p) => `${p.title} (${p.status})`)
                        .join(', ')}`
                    : '',
            ]
                .filter(Boolean)
                .join('\n');
        }
        const reply = await generateCareerMentorReply(message, studentContext, priorTurns, mode);
        if (user && activeSession) {
            await db.insert(mentorMessages).values([
                {
                    userId: user.id,
                    sessionId: activeSession.id,
                    role: 'user',
                    content: message,
                    contextType: 'career',
                },
                {
                    userId: user.id,
                    sessionId: activeSession.id,
                    role: 'assistant',
                    content: reply,
                    contextType: 'career',
                },
            ]);
            const nextTitle = activeSession.title === 'New Conversation'
                ? buildSessionTitleFromPrompt(message)
                : activeSession.title;
            const updatedSessions = await db
                .update(mentorSessions)
                .set({
                title: nextTitle,
                mode,
                updatedAt: new Date(),
            })
                .where(eq(mentorSessions.id, activeSession.id))
                .returning();
            await logActivity(user.id, 'Consulted AI Career Mentor', 'AI Career Mentor', message.slice(0, 70));
            res.json({
                reply,
                sessionId: activeSession.id,
                session: updatedSessions[0] ?? activeSession,
                remaining: null,
                unlimited: true,
            });
            return;
        }
        if (guestId) {
            await db
                .insert(guestUsage)
                .values({ guestId, used: 1 })
                .onConflictDoUpdate({
                target: guestUsage.guestId,
                set: {
                    used: sql `${guestUsage.used} + 1`,
                    updatedAt: new Date(),
                },
            });
            const updatedUsed = await getGuestUsed(guestId);
            const remaining = Math.max(0, GUEST_MESSAGE_LIMIT - updatedUsed);
            res.json({
                reply,
                remaining,
                unlimited: false,
                guestToken: signGuestId(guestId),
            });
        }
    }
    catch (error) {
        console.error('Career Mentor Gemini error:', error);
        res.status(502).json({
            error: 'AI Career Mentor could not respond right now. Please try again.',
        });
    }
});
