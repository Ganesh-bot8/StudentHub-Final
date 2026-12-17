import { Router } from 'express';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from "../db/index.js";
import { jobApplications, opportunityRecords, opportunityReports, savedOpportunities, } from "../db/schema.js";
import { ensureProvidersAndSourcesSeeded } from "../integrations/registry.js";
import { expireOutdatedOpportunities } from "../integrations/sync-service.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { logActivity } from "../services/activity.js";
import { cleanString } from "../services/validation.js";
export const opportunitiesRouter = Router();
opportunitiesRouter.get('/', optionalAuth, async (req, res) => {
    try {
        await ensureProvidersAndSourcesSeeded();
        await expireOutdatedOpportunities();
        const q = cleanString(req.query['q'], 100).toLowerCase();
        const category = cleanString(req.query['category'], 40) || 'All';
        const workMode = cleanString(req.query['workMode'], 30) || 'All';
        const paid = cleanString(req.query['paid'], 20) || 'all';
        const indiaOnly = req.query['indiaOnly'] !== 'false';
        const verifiedOnly = req.query['verifiedOnly'] === 'true';
        const sort = cleanString(req.query['sort'], 20) || 'latest';
        const page = Math.max(1, Number(req.query['page']) || 1);
        const pageSize = Math.min(50, Math.max(5, Number(req.query['pageSize']) || 20));
        const allRows = await db
            .select()
            .from(opportunityRecords)
            .where(eq(opportunityRecords.isActive, true))
            .orderBy(desc(opportunityRecords.updatedAt));
        const filtered = allRows.filter((row) => {
            if (indiaOnly && !row.indiaEligible)
                return false;
            if (verifiedOnly && row.verificationStatus !== 'verified')
                return false;
            if (category !== 'All' && row.category !== category)
                return false;
            if (workMode !== 'All' && row.workMode !== workMode)
                return false;
            if (paid === 'paid' && !row.isPaid)
                return false;
            if (paid === 'unpaid' && row.isPaid)
                return false;
            if (q) {
                const skillsStr = Array.isArray(row.skills) ? row.skills.join(' ') : '';
                const haystack = `${row.title} ${row.organization} ${row.location} ${row.category} ${row.description} ${skillsStr}`.toLowerCase();
                if (!haystack.includes(q))
                    return false;
            }
            return true;
        });
        const sorted = [...filtered].sort((a, b) => {
            if (sort === 'deadline') {
                if (!a.deadline && !b.deadline)
                    return 0;
                if (!a.deadline)
                    return 1;
                if (!b.deadline)
                    return -1;
                return a.deadline.localeCompare(b.deadline);
            }
            if (sort === 'title') {
                return a.title.localeCompare(b.title);
            }
            // Prioritize verified official portals slightly only when same freshness, else updatedAt desc
            return b.updatedAt.getTime() - a.updatedAt.getTime();
        });
        const total = sorted.length;
        const totalPages = Math.max(1, Math.ceil(total / pageSize));
        const safePage = Math.min(page, totalPages);
        const offset = (safePage - 1) * pageSize;
        const items = sorted.slice(offset, offset + pageSize);
        const categoryCounts = {};
        for (const r of allRows) {
            if (!indiaOnly || r.indiaEligible) {
                categoryCounts[r.category] = (categoryCounts[r.category] || 0) + 1;
            }
        }
        const userId = req.dbUser?.id;
        const [savedRows, trackedApps] = userId
            ? await Promise.all([
                db
                    .select()
                    .from(savedOpportunities)
                    .where(eq(savedOpportunities.userId, userId)),
                db
                    .select({
                    id: jobApplications.id,
                    opportunityId: jobApplications.opportunityId,
                })
                    .from(jobApplications)
                    .where(eq(jobApplications.userId, userId)),
            ])
            : [[], []];
        res.json({
            items,
            pagination: {
                page: safePage,
                pageSize,
                total,
                totalPages,
            },
            categoryCounts,
            saved: savedRows,
            trackedOpportunityIds: trackedApps
                .map((a) => a.opportunityId)
                .filter((id) => typeof id === 'number'),
        });
    }
    catch (error) {
        console.error('Opportunities fetch failed:', error);
        res.status(500).json({ error: 'Failed to load India Opportunity Hub.' });
    }
});
opportunitiesRouter.post('/:id/save', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const opportunityId = Number(req.params['id']);
    if (!Number.isInteger(opportunityId)) {
        res.status(400).json({ error: 'Invalid opportunity ID.' });
        return;
    }
    const body = (req.body ?? {});
    const hasNotesUpdate = body['notes'] !== undefined || body['reminderDate'] !== undefined;
    const notes = cleanString(body['notes'], 1000);
    const reminderDate = cleanString(body['reminderDate'], 30);
    try {
        const target = await db
            .select({ id: opportunityRecords.id })
            .from(opportunityRecords)
            .where(eq(opportunityRecords.id, opportunityId))
            .limit(1);
        if (target.length === 0) {
            res.status(404).json({ error: 'Opportunity not found.' });
            return;
        }
        const existing = await db
            .select()
            .from(savedOpportunities)
            .where(and(eq(savedOpportunities.userId, userId), eq(savedOpportunities.opportunityId, opportunityId)))
            .limit(1);
        if (existing.length > 0) {
            if (hasNotesUpdate) {
                const updated = await db
                    .update(savedOpportunities)
                    .set({ notes, reminderDate })
                    .where(eq(savedOpportunities.id, existing[0].id))
                    .returning();
                res.json({ saved: true, record: updated[0] });
                return;
            }
            await db
                .delete(savedOpportunities)
                .where(eq(savedOpportunities.id, existing[0].id));
            res.json({ saved: false, record: null });
            return;
        }
        const inserted = await db
            .insert(savedOpportunities)
            .values({ userId, opportunityId, notes, reminderDate })
            .returning();
        res.status(201).json({ saved: true, record: inserted[0] });
    }
    catch (error) {
        console.error('Save opportunity failed:', error);
        res.status(500).json({ error: 'Failed to update saved opportunity.' });
    }
});
opportunitiesRouter.post('/:id/track', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const opportunityId = Number(req.params['id']);
    if (!Number.isInteger(opportunityId)) {
        res.status(400).json({ error: 'Invalid opportunity ID.' });
        return;
    }
    try {
        const rows = await db
            .select()
            .from(opportunityRecords)
            .where(eq(opportunityRecords.id, opportunityId))
            .limit(1);
        if (rows.length === 0) {
            res.status(404).json({ error: 'Opportunity not found.' });
            return;
        }
        const opp = rows[0];
        const existing = await db
            .select()
            .from(jobApplications)
            .where(and(eq(jobApplications.userId, userId), eq(jobApplications.opportunityId, opp.id)))
            .limit(1);
        if (existing.length > 0) {
            res.json({ job: existing[0], alreadyTracked: true });
            return;
        }
        const stage = cleanString(req.body?.['stage'], 30) ||
            'Saved';
        const inserted = await db
            .insert(jobApplications)
            .values({
            userId,
            opportunityId: opp.id,
            company: opp.organization,
            role: opp.title,
            workMode: opp.workMode,
            location: opp.location,
            applyUrl: opp.applyUrl,
            stage,
            deadline: opp.deadline,
            notes: `${opp.category} (${opp.sourceName})${opp.stipendOrSalary ? ` · ${opp.stipendOrSalary}` : ''}`,
        })
            .returning();
        await logActivity(userId, 'Tracked India opportunity', 'Opportunity Hub', `${opp.title} · ${opp.organization}`);
        res.status(201).json({ job: inserted[0], alreadyTracked: false });
    }
    catch (error) {
        console.error('Track opportunity failed:', error);
        res.status(500).json({ error: 'Failed to track opportunity.' });
    }
});
opportunitiesRouter.post('/:id/report', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const opportunityId = Number(req.params['id']);
    const body = (req.body ?? {});
    const reason = cleanString(body['reason'], 80);
    const details = cleanString(body['details'], 600);
    if (!Number.isInteger(opportunityId) || !reason) {
        res.status(400).json({ error: 'Opportunity ID and report reason are required.' });
        return;
    }
    try {
        const target = await db
            .select({ id: opportunityRecords.id })
            .from(opportunityRecords)
            .where(eq(opportunityRecords.id, opportunityId))
            .limit(1);
        if (target.length === 0) {
            res.status(404).json({ error: 'Opportunity not found.' });
            return;
        }
        const inserted = await db
            .insert(opportunityReports)
            .values({
            opportunityId,
            reportedByUserId: userId,
            reason,
            details,
            status: 'open',
        })
            .returning();
        await logActivity(userId, 'Reported opportunity listing', 'Opportunity Hub', `#${opportunityId}: ${reason}`);
        res.status(201).json({ report: inserted[0] });
    }
    catch (error) {
        console.error('Report opportunity failed:', error);
        res.status(500).json({ error: 'Failed to submit opportunity report.' });
    }
});
// Keep sql reference clean if used for stats
void sql;
