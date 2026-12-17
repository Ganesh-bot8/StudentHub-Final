import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from "../db/index.js";
import { hackathonRegistrations, hackathons, jobApplications, notes, notifications, opportunityRecords, plannerEvents, savedOpportunities, tasks, } from "../db/schema.js";
import { requireAuth } from "../middleware/auth.js";
import { logActivity } from "../services/activity.js";
import { cleanString } from "../services/validation.js";
export const workspaceRouter = Router();
// --------------------------------------------------
// STUDENT PLANNER
// --------------------------------------------------
workspaceRouter.get('/planner', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    try {
        const [events, jobDeadlines, hackDeadlines, oppDeadlines, openTaskDeadlines] = await Promise.all([
            db
                .select()
                .from(plannerEvents)
                .where(eq(plannerEvents.userId, userId))
                .orderBy(plannerEvents.eventDate),
            db
                .select({
                id: jobApplications.id,
                role: jobApplications.role,
                company: jobApplications.company,
                stage: jobApplications.stage,
                deadline: jobApplications.deadline,
            })
                .from(jobApplications)
                .where(eq(jobApplications.userId, userId)),
            db
                .select({
                id: hackathons.id,
                title: hackathons.title,
                registrationDeadline: hackathons.registrationDeadline,
                submissionDeadline: hackathons.submissionDeadline,
                status: hackathonRegistrations.status,
            })
                .from(hackathonRegistrations)
                .innerJoin(hackathons, eq(hackathonRegistrations.hackathonId, hackathons.id))
                .where(eq(hackathonRegistrations.userId, userId)),
            db
                .select({
                id: opportunityRecords.id,
                title: opportunityRecords.title,
                organization: opportunityRecords.organization,
                deadline: opportunityRecords.deadline,
                reminderDate: savedOpportunities.reminderDate,
            })
                .from(savedOpportunities)
                .innerJoin(opportunityRecords, eq(savedOpportunities.opportunityId, opportunityRecords.id))
                .where(eq(savedOpportunities.userId, userId)),
            db
                .select({
                id: tasks.id,
                title: tasks.title,
                dueDate: tasks.dueDate,
                priority: tasks.priority,
                completed: tasks.completed,
            })
                .from(tasks)
                .where(eq(tasks.userId, userId)),
        ]);
        const deadlines = [];
        for (const j of jobDeadlines) {
            if (j.deadline && j.stage !== 'Rejected' && j.stage !== 'Offer') {
                deadlines.push({
                    id: `job-${j.id}`,
                    title: `${j.role} · ${j.company}`,
                    source: `Application (${j.stage})`,
                    date: j.deadline,
                });
            }
        }
        for (const h of hackDeadlines) {
            const targetDate = h.submissionDeadline || h.registrationDeadline;
            if (targetDate) {
                deadlines.push({
                    id: `hack-${h.id}`,
                    title: h.title,
                    source: `Hackathon (${h.status})`,
                    date: targetDate,
                });
            }
        }
        for (const o of oppDeadlines) {
            const targetDate = o.reminderDate || o.deadline;
            if (targetDate) {
                deadlines.push({
                    id: `opp-${o.id}`,
                    title: `${o.title} · ${o.organization}`,
                    source: 'Saved Opportunity',
                    date: targetDate,
                });
            }
        }
        for (const t of openTaskDeadlines) {
            if (!t.completed && t.dueDate) {
                deadlines.push({
                    id: `task-${t.id}`,
                    title: t.title,
                    source: `Task (${t.priority})`,
                    date: t.dueDate,
                });
            }
        }
        deadlines.sort((a, b) => a.date.localeCompare(b.date));
        res.json({ events, deadlines });
    }
    catch (error) {
        console.error('Planner fetch failed:', error);
        res.status(500).json({ error: 'Failed to load planner.' });
    }
});
workspaceRouter.post('/planner', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 140);
    const category = cleanString(body['category'], 40) || 'Study';
    const eventDate = cleanString(body['eventDate'], 30);
    const timeSlot = cleanString(body['timeSlot'], 40);
    const priority = cleanString(body['priority'], 20) || 'Medium';
    if (!title || !eventDate) {
        res.status(400).json({ error: 'Event title and date are required.' });
        return;
    }
    try {
        const inserted = await db
            .insert(plannerEvents)
            .values({ userId, title, category, eventDate, timeSlot, priority })
            .returning();
        await logActivity(userId, 'Scheduled planner event', 'Student Planner', `${title} (${eventDate})`);
        res.status(201).json({ event: inserted[0] });
    }
    catch (error) {
        console.error('Planner create failed:', error);
        res.status(500).json({ error: 'Failed to create planner event.' });
    }
});
workspaceRouter.put('/planner/:id', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid event ID.' });
        return;
    }
    const body = (req.body ?? {});
    const completed = typeof body['completed'] === 'boolean' ? body['completed'] : undefined;
    const title = cleanString(body['title'], 140);
    try {
        const updated = await db
            .update(plannerEvents)
            .set({
            ...(completed !== undefined ? { completed } : {}),
            ...(title ? { title } : {}),
        })
            .where(and(eq(plannerEvents.id, id), eq(plannerEvents.userId, userId)))
            .returning();
        res.json({ event: updated[0] });
    }
    catch (error) {
        console.error('Planner update failed:', error);
        res.status(500).json({ error: 'Failed to update planner event.' });
    }
});
workspaceRouter.delete('/planner/:id', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid event ID.' });
        return;
    }
    try {
        await db
            .delete(plannerEvents)
            .where(and(eq(plannerEvents.id, id), eq(plannerEvents.userId, userId)));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Planner delete failed:', error);
        res.status(500).json({ error: 'Failed to delete planner event.' });
    }
});
// --------------------------------------------------
// NOTES & TASKS
// --------------------------------------------------
workspaceRouter.get('/notes', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    try {
        const [noteRows, taskRows] = await Promise.all([
            db
                .select()
                .from(notes)
                .where(eq(notes.userId, userId))
                .orderBy(desc(notes.pinned), desc(notes.updatedAt)),
            db
                .select()
                .from(tasks)
                .where(eq(tasks.userId, userId))
                .orderBy(desc(tasks.createdAt)),
        ]);
        res.json({ notes: noteRows, tasks: taskRows });
    }
    catch (error) {
        console.error('Notes/tasks fetch failed:', error);
        res.status(500).json({ error: 'Failed to load notes and tasks.' });
    }
});
workspaceRouter.post('/notes', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 140);
    const subject = cleanString(body['subject'], 60) || 'General';
    const content = cleanString(body['content'], 8000);
    const pinned = Boolean(body['pinned']);
    if (!title || !content) {
        res.status(400).json({ error: 'Note title and content are required.' });
        return;
    }
    try {
        const inserted = await db
            .insert(notes)
            .values({ userId, title, subject, content, pinned })
            .returning();
        await logActivity(userId, 'Created study note', 'Notes & Tasks', title);
        res.status(201).json({ note: inserted[0] });
    }
    catch (error) {
        console.error('Note create failed:', error);
        res.status(500).json({ error: 'Failed to create note.' });
    }
});
workspaceRouter.put('/notes/:id', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid note ID.' });
        return;
    }
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 140);
    const subject = cleanString(body['subject'], 60) || 'General';
    const content = cleanString(body['content'], 8000);
    const pinned = Boolean(body['pinned']);
    try {
        const updated = await db
            .update(notes)
            .set({
            ...(title ? { title } : {}),
            subject,
            ...(content ? { content } : {}),
            pinned,
            updatedAt: new Date(),
        })
            .where(and(eq(notes.id, id), eq(notes.userId, userId)))
            .returning();
        res.json({ note: updated[0] });
    }
    catch (error) {
        console.error('Note update failed:', error);
        res.status(500).json({ error: 'Failed to update note.' });
    }
});
workspaceRouter.delete('/notes/:id', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid note ID.' });
        return;
    }
    try {
        await db.delete(notes).where(and(eq(notes.id, id), eq(notes.userId, userId)));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Note delete failed:', error);
        res.status(500).json({ error: 'Failed to delete note.' });
    }
});
workspaceRouter.post('/tasks', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 180);
    const dueDate = cleanString(body['dueDate'], 30);
    const priority = cleanString(body['priority'], 20) || 'Medium';
    if (!title) {
        res.status(400).json({ error: 'Task title is required.' });
        return;
    }
    try {
        const inserted = await db
            .insert(tasks)
            .values({ userId, title, dueDate, priority })
            .returning();
        res.status(201).json({ task: inserted[0] });
    }
    catch (error) {
        console.error('Task create failed:', error);
        res.status(500).json({ error: 'Failed to create task.' });
    }
});
workspaceRouter.put('/tasks/:id', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid task ID.' });
        return;
    }
    const body = (req.body ?? {});
    const completed = Boolean(body['completed']);
    try {
        const updated = await db
            .update(tasks)
            .set({ completed })
            .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
            .returning();
        res.json({ task: updated[0] });
    }
    catch (error) {
        console.error('Task update failed:', error);
        res.status(500).json({ error: 'Failed to update task.' });
    }
});
workspaceRouter.delete('/tasks/:id', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid task ID.' });
        return;
    }
    try {
        await db.delete(tasks).where(and(eq(tasks.id, id), eq(tasks.userId, userId)));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Task delete failed:', error);
        res.status(500).json({ error: 'Failed to delete task.' });
    }
});
// --------------------------------------------------
// NOTIFICATIONS
// --------------------------------------------------
workspaceRouter.get('/notifications', requireAuth, async (req, res) => {
    try {
        const rows = await db
            .select()
            .from(notifications)
            .where(eq(notifications.userId, req.dbUser.id))
            .orderBy(desc(notifications.createdAt))
            .limit(50);
        res.json({ notifications: rows });
    }
    catch (error) {
        console.error('Notifications fetch failed:', error);
        res.status(500).json({ error: 'Failed to load notifications.' });
    }
});
workspaceRouter.put('/notifications/read-all', requireAuth, async (req, res) => {
    try {
        await db
            .update(notifications)
            .set({ isRead: true })
            .where(eq(notifications.userId, req.dbUser.id));
        res.json({ updated: true });
    }
    catch (error) {
        console.error('Mark all notifications read failed:', error);
        res.status(500).json({ error: 'Failed to mark notifications read.' });
    }
});
workspaceRouter.put('/notifications/:id/read', requireAuth, async (req, res) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid notification ID.' });
        return;
    }
    try {
        await db
            .update(notifications)
            .set({ isRead: true })
            .where(and(eq(notifications.id, id), eq(notifications.userId, req.dbUser.id)));
        res.json({ updated: true });
    }
    catch (error) {
        console.error('Mark notification read failed:', error);
        res.status(500).json({ error: 'Failed to update notification.' });
    }
});
workspaceRouter.delete('/notifications/:id', requireAuth, async (req, res) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid notification ID.' });
        return;
    }
    try {
        await db
            .delete(notifications)
            .where(and(eq(notifications.id, id), eq(notifications.userId, req.dbUser.id)));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Delete notification failed:', error);
        res.status(500).json({ error: 'Failed to delete notification.' });
    }
});
