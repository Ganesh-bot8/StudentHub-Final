import { Router } from 'express';
import { desc, eq, sql } from 'drizzle-orm';
import { db } from "../db/index.js";
import { BACKUP_TABLES } from "../db/backup-port.js";
import { activityLogs, apiProviders, apiSyncLogs, communityPosts, hackathons, hackathonTeams, jobListings, learningResources, opportunityRecords, opportunityReports, opportunitySources, projects, users, } from "../db/schema.js";
import { ensureProvidersAndSourcesSeeded, listProviderStatuses, } from "../integrations/registry.js";
import { syncAllOpportunityProviders, syncProvider, } from "../integrations/sync-service.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { notifyUser } from "../services/activity.js";
import { listUsersForAdmin, toSafeUser } from "../services/users.js";
import { cleanString, cleanStringArray, isValidRequiredHttpUrl, sanitizeHttpUrl, } from "../services/validation.js";
export const adminRouter = Router();
adminRouter.use(requireAuth, requireAdmin);
adminRouter.get('/overview', async (_req, res) => {
    try {
        await ensureProvidersAndSourcesSeeded();
        const [allUsers, allHackathons, globalResources, allJobListings, recentLogs, projectCountRows, teamCountRows, providerStatuses, syncLogs, allOppSources, allOppRecords, allOppReports, recentCommunityPosts,] = await Promise.all([
            listUsersForAdmin(),
            db.select().from(hackathons).orderBy(desc(hackathons.createdAt)),
            db
                .select()
                .from(learningResources)
                .where(eq(learningResources.isGlobal, true))
                .orderBy(desc(learningResources.createdAt)),
            db.select().from(jobListings).orderBy(desc(jobListings.createdAt)),
            db
                .select()
                .from(activityLogs)
                .orderBy(desc(activityLogs.createdAt))
                .limit(25),
            db.select({ count: sql `count(*)::int` }).from(projects),
            db.select({ count: sql `count(*)::int` }).from(hackathonTeams),
            listProviderStatuses(),
            db
                .select()
                .from(apiSyncLogs)
                .orderBy(desc(apiSyncLogs.createdAt))
                .limit(30),
            db
                .select()
                .from(opportunitySources)
                .orderBy(desc(opportunitySources.createdAt)),
            db
                .select()
                .from(opportunityRecords)
                .orderBy(desc(opportunityRecords.updatedAt))
                .limit(60),
            db
                .select({
                id: opportunityReports.id,
                opportunityId: opportunityReports.opportunityId,
                reason: opportunityReports.reason,
                details: opportunityReports.details,
                status: opportunityReports.status,
                createdAt: opportunityReports.createdAt,
                opportunityTitle: opportunityRecords.title,
                organization: opportunityRecords.organization,
            })
                .from(opportunityReports)
                .innerJoin(opportunityRecords, eq(opportunityReports.opportunityId, opportunityRecords.id))
                .orderBy(desc(opportunityReports.createdAt))
                .limit(40),
            db
                .select({
                id: communityPosts.id,
                title: communityPosts.title,
                category: communityPosts.category,
                isPinned: communityPosts.isPinned,
                moderationStatus: communityPosts.moderationStatus,
                createdAt: communityPosts.createdAt,
                authorName: users.fullName,
            })
                .from(communityPosts)
                .innerJoin(users, eq(communityPosts.userId, users.id))
                .orderBy(desc(communityPosts.createdAt))
                .limit(30),
        ]);
        res.json({
            stats: {
                usersCount: allUsers.length,
                hackathonsCount: allHackathons.length,
                pendingHackathonsCount: allHackathons.filter((h) => h.verificationStatus === 'pending').length,
                projectsCount: projectCountRows[0]?.count ?? 0,
                teamsCount: teamCountRows[0]?.count ?? 0,
                globalResourcesCount: globalResources.length,
                jobListingsCount: allJobListings.length,
                opportunitiesCount: allOppRecords.length,
                openReportsCount: allOppReports.filter((r) => r.status === 'open').length,
            },
            users: allUsers,
            hackathons: allHackathons,
            globalResources,
            jobListings: allJobListings,
            recentLogs,
            apiProviders: providerStatuses,
            apiSyncLogs: syncLogs,
            opportunitySources: allOppSources,
            opportunityRecords: allOppRecords,
            opportunityReports: allOppReports,
            communityPosts: recentCommunityPosts,
            backupArchitecture: {
                status: 'ready_for_extension',
                registeredTables: BACKUP_TABLES,
            },
        });
    }
    catch (error) {
        console.error('Admin overview failed:', error);
        res.status(500).json({ error: 'Failed to load admin overview.' });
    }
});
adminRouter.put('/users/:id/role', async (req, res) => {
    const targetId = Number(req.params['id']);
    const role = cleanString(req.body?.['role'], 20);
    if (!Number.isInteger(targetId) || (role !== 'student' && role !== 'admin')) {
        res.status(400).json({ error: 'Invalid user ID or role.' });
        return;
    }
    if (targetId === req.dbUser.id && role !== 'admin') {
        res.status(400).json({ error: 'Cannot remove your own admin privileges.' });
        return;
    }
    try {
        const updated = await db
            .update(users)
            .set({ role, updatedAt: new Date() })
            .where(eq(users.id, targetId))
            .returning();
        if (updated.length === 0) {
            res.status(404).json({ error: 'User not found.' });
            return;
        }
        res.json({ user: toSafeUser(updated[0]) });
    }
    catch (error) {
        console.error('Role update failed:', error);
        res.status(500).json({ error: 'Failed to update user role.' });
    }
});
adminRouter.put('/hackathons/:id/verify', async (req, res) => {
    const hackathonId = Number(req.params['id']);
    const status = cleanString(req.body?.['status'], 20);
    if (!Number.isInteger(hackathonId) ||
        (status !== 'verified' && status !== 'rejected' && status !== 'pending')) {
        res.status(400).json({ error: 'Invalid hackathon verification request.' });
        return;
    }
    try {
        const updated = await db
            .update(hackathons)
            .set({ verificationStatus: status })
            .where(eq(hackathons.id, hackathonId))
            .returning();
        if (updated.length === 0) {
            res.status(404).json({ error: 'Hackathon not found.' });
            return;
        }
        const hack = updated[0];
        if (hack.createdByUserId) {
            await notifyUser(hack.createdByUserId, `Hackathon ${status === 'verified' ? 'Verified' : 'Updated'}`, `Your submitted hackathon "${hack.title}" is now marked as ${status}.`, 'hackathon');
        }
        res.json({ hackathon: hack });
    }
    catch (error) {
        console.error('Hackathon verification update failed:', error);
        res.status(500).json({ error: 'Failed to update hackathon verification.' });
    }
});
adminRouter.delete('/hackathons/:id', async (req, res) => {
    const hackathonId = Number(req.params['id']);
    if (!Number.isInteger(hackathonId)) {
        res.status(400).json({ error: 'Invalid hackathon ID.' });
        return;
    }
    try {
        await db.delete(hackathons).where(eq(hackathons.id, hackathonId));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Admin hackathon delete failed:', error);
        res.status(500).json({ error: 'Failed to delete hackathon.' });
    }
});
adminRouter.post('/resources', async (req, res) => {
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 140);
    const category = cleanString(body['category'], 60) || 'General';
    const resourceType = cleanString(body['resourceType'], 40) || 'Article';
    const description = cleanString(body['description'], 400);
    if (!title || !isValidRequiredHttpUrl(body['url'])) {
        res.status(400).json({ error: 'Title and valid URL are required.' });
        return;
    }
    try {
        const inserted = await db
            .insert(learningResources)
            .values({
            userId: null,
            title,
            category,
            resourceType,
            url: sanitizeHttpUrl(body['url']),
            description,
            isGlobal: true,
        })
            .returning();
        res.status(201).json({ resource: inserted[0] });
    }
    catch (error) {
        console.error('Admin resource create failed:', error);
        res.status(500).json({ error: 'Failed to publish global resource.' });
    }
});
adminRouter.delete('/resources/:id', async (req, res) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid resource ID.' });
        return;
    }
    try {
        await db.delete(learningResources).where(eq(learningResources.id, id));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Admin resource delete failed:', error);
        res.status(500).json({ error: 'Failed to delete resource.' });
    }
});
adminRouter.post('/jobs', async (req, res) => {
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 140);
    const company = cleanString(body['company'], 120);
    const workMode = cleanString(body['workMode'], 30) || 'Remote';
    const location = cleanString(body['location'], 100);
    const category = cleanString(body['category'], 40) || 'Internship';
    const deadline = cleanString(body['deadline'], 40);
    const description = cleanString(body['description'], 1500);
    if (!title || !company || !isValidRequiredHttpUrl(body['applyUrl'])) {
        res.status(400).json({
            error: 'Job title, company, and a valid official application URL are required.',
        });
        return;
    }
    try {
        const inserted = await db
            .insert(jobListings)
            .values({
            createdByUserId: req.dbUser.id,
            title,
            company,
            workMode,
            location,
            category,
            applyUrl: sanitizeHttpUrl(body['applyUrl']),
            deadline,
            description,
            isActive: true,
        })
            .returning();
        res.status(201).json({ listing: inserted[0] });
    }
    catch (error) {
        console.error('Admin job listing create failed:', error);
        res.status(500).json({ error: 'Failed to publish job listing.' });
    }
});
adminRouter.patch('/jobs/:id', async (req, res) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid listing ID.' });
        return;
    }
    const body = (req.body ?? {});
    const isActive = typeof body['isActive'] === 'boolean' ? body['isActive'] : undefined;
    try {
        const updated = await db
            .update(jobListings)
            .set({
            ...(isActive !== undefined ? { isActive } : {}),
        })
            .where(eq(jobListings.id, id))
            .returning();
        if (updated.length === 0) {
            res.status(404).json({ error: 'Listing not found.' });
            return;
        }
        res.json({ listing: updated[0] });
    }
    catch (error) {
        console.error('Admin job listing update failed:', error);
        res.status(500).json({ error: 'Failed to update job listing.' });
    }
});
adminRouter.delete('/jobs/:id', async (req, res) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid listing ID.' });
        return;
    }
    try {
        await db.delete(jobListings).where(eq(jobListings.id, id));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Admin job listing delete failed:', error);
        res.status(500).json({ error: 'Failed to delete job listing.' });
    }
});
// --------------------------------------------------
// API INTEGRATIONS, OPPORTUNITY SOURCES & MODERATION
// --------------------------------------------------
adminRouter.patch('/integrations/:providerKey', async (req, res) => {
    const providerKey = cleanString(req.params['providerKey'], 50);
    const body = (req.body ?? {});
    if (typeof body['enabled'] !== 'boolean') {
        res.status(400).json({ error: 'Boolean enabled flag is required.' });
        return;
    }
    try {
        await ensureProvidersAndSourcesSeeded();
        const updated = await db
            .update(apiProviders)
            .set({ enabled: body['enabled'], updatedAt: new Date() })
            .where(eq(apiProviders.providerKey, providerKey))
            .returning();
        if (updated.length === 0) {
            res.status(404).json({ error: 'Integration provider not found.' });
            return;
        }
        const statuses = await listProviderStatuses();
        res.json({
            provider: statuses.find((s) => s.providerKey === providerKey) ?? null,
        });
    }
    catch (error) {
        console.error('Provider toggle failed:', error);
        res.status(500).json({ error: 'Failed to update provider state.' });
    }
});
adminRouter.post('/integrations/sync-all', async (req, res) => {
    try {
        const results = await syncAllOpportunityProviders(`admin:${req.dbUser.email}`);
        res.json({ results });
    }
    catch (error) {
        console.error('Sync all providers failed:', error);
        res.status(500).json({ error: 'Failed to run global provider sync.' });
    }
});
adminRouter.post('/integrations/:providerKey/sync', async (req, res) => {
    const providerKey = cleanString(req.params['providerKey'], 50);
    try {
        const result = await syncProvider(providerKey, `admin:${req.dbUser.email}`);
        res.json({ result });
    }
    catch (error) {
        console.error('Single provider sync failed:', error);
        res.status(500).json({ error: 'Failed to sync provider.' });
    }
});
adminRouter.post('/opportunity-sources', async (req, res) => {
    const body = (req.body ?? {});
    const providerKey = cleanString(body['providerKey'], 40);
    const name = cleanString(body['name'], 100);
    const category = cleanString(body['category'], 40) || 'Internship';
    const endpointOrToken = cleanString(body['endpointOrToken'], 160);
    const countryScope = cleanString(body['countryScope'], 40) || 'India';
    if ((providerKey !== 'greenhouse' && providerKey !== 'lever') ||
        !name ||
        !endpointOrToken) {
        res.status(400).json({
            error: 'Valid providerKey (greenhouse or lever), name, and board token are required.',
        });
        return;
    }
    const sourceKey = `${providerKey}:${endpointOrToken.toLowerCase()}`;
    try {
        const inserted = await db
            .insert(opportunitySources)
            .values({
            providerKey,
            sourceKey,
            name,
            category,
            endpointOrToken,
            countryScope,
            enabled: true,
            verified: true,
        })
            .returning();
        res.status(201).json({ source: inserted[0] });
    }
    catch (error) {
        console.error('Add opportunity source failed:', error);
        res.status(500).json({ error: 'Failed to add opportunity source (may already exist).' });
    }
});
adminRouter.patch('/opportunity-sources/:id', async (req, res) => {
    const id = Number(req.params['id']);
    const enabled = req.body?.['enabled'];
    if (!Number.isInteger(id) || typeof enabled !== 'boolean') {
        res.status(400).json({ error: 'Invalid source ID or enabled flag.' });
        return;
    }
    try {
        const updated = await db
            .update(opportunitySources)
            .set({ enabled })
            .where(eq(opportunitySources.id, id))
            .returning();
        res.json({ source: updated[0] });
    }
    catch (error) {
        console.error('Toggle source failed:', error);
        res.status(500).json({ error: 'Failed to update source.' });
    }
});
adminRouter.delete('/opportunity-sources/:id', async (req, res) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid source ID.' });
        return;
    }
    try {
        await db.delete(opportunitySources).where(eq(opportunitySources.id, id));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Delete source failed:', error);
        res.status(500).json({ error: 'Failed to delete source.' });
    }
});
adminRouter.post('/opportunities', async (req, res) => {
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 140);
    const organization = cleanString(body['organization'], 120);
    const category = cleanString(body['category'], 40) || 'Internship';
    const workMode = cleanString(body['workMode'], 30) || 'Remote';
    const location = cleanString(body['location'], 100) || 'India';
    const indiaEligible = body['indiaEligible'] !== false;
    const isPaid = body['isPaid'] !== false;
    const stipendOrSalary = cleanString(body['stipendOrSalary'], 100);
    const skills = cleanStringArray(body['skills'], 12, 30);
    const eligibility = cleanString(body['eligibility'], 200);
    const description = cleanString(body['description'], 1500);
    const deadline = cleanString(body['deadline'], 40);
    if (!title || !organization || !isValidRequiredHttpUrl(body['applyUrl'])) {
        res.status(400).json({
            error: 'Title, organization, and valid apply URL are required.',
        });
        return;
    }
    try {
        const inserted = await db
            .insert(opportunityRecords)
            .values({
            providerKey: 'official_india_portals',
            externalId: `admin-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            title,
            organization,
            category,
            workMode,
            location,
            indiaEligible,
            isPaid,
            stipendOrSalary,
            skills,
            eligibility,
            description,
            applyUrl: sanitizeHttpUrl(body['applyUrl']),
            sourceName: 'Verified · StudentHub Admin',
            sourceUrl: '',
            deadline,
            publishedAt: new Date().toISOString().slice(0, 10),
            verificationStatus: 'verified',
            isActive: true,
        })
            .returning();
        res.status(201).json({ opportunity: inserted[0] });
    }
    catch (error) {
        console.error('Admin create opportunity failed:', error);
        res.status(500).json({ error: 'Failed to publish verified opportunity.' });
    }
});
adminRouter.patch('/opportunities/:id', async (req, res) => {
    const id = Number(req.params['id']);
    const body = (req.body ?? {});
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid opportunity ID.' });
        return;
    }
    const verificationStatus = cleanString(body['verificationStatus'], 30);
    const isActive = typeof body['isActive'] === 'boolean' ? body['isActive'] : undefined;
    try {
        const updated = await db
            .update(opportunityRecords)
            .set({
            ...(verificationStatus ? { verificationStatus } : {}),
            ...(isActive !== undefined ? { isActive } : {}),
            updatedAt: new Date(),
        })
            .where(eq(opportunityRecords.id, id))
            .returning();
        res.json({ opportunity: updated[0] });
    }
    catch (error) {
        console.error('Admin update opportunity failed:', error);
        res.status(500).json({ error: 'Failed to update opportunity.' });
    }
});
adminRouter.delete('/opportunities/:id', async (req, res) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid opportunity ID.' });
        return;
    }
    try {
        await db.delete(opportunityRecords).where(eq(opportunityRecords.id, id));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Admin delete opportunity failed:', error);
        res.status(500).json({ error: 'Failed to delete opportunity.' });
    }
});
adminRouter.patch('/opportunity-reports/:id', async (req, res) => {
    const id = Number(req.params['id']);
    const body = (req.body ?? {});
    const status = cleanString(body['status'], 20);
    const deactivateOpportunity = Boolean(body['deactivateOpportunity']);
    if (!Number.isInteger(id) || (status !== 'resolved' && status !== 'dismissed')) {
        res.status(400).json({ error: 'Invalid report resolution request.' });
        return;
    }
    try {
        const updated = await db
            .update(opportunityReports)
            .set({ status })
            .where(eq(opportunityReports.id, id))
            .returning();
        if (updated.length > 0 && deactivateOpportunity) {
            await db
                .update(opportunityRecords)
                .set({
                isActive: false,
                verificationStatus: 'expired',
                updatedAt: new Date(),
            })
                .where(eq(opportunityRecords.id, updated[0].opportunityId));
        }
        res.json({ report: updated[0] });
    }
    catch (error) {
        console.error('Resolve opportunity report failed:', error);
        res.status(500).json({ error: 'Failed to resolve report.' });
    }
});
adminRouter.patch('/community/:id', async (req, res) => {
    const id = Number(req.params['id']);
    const body = (req.body ?? {});
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid post ID.' });
        return;
    }
    const moderationStatus = cleanString(body['moderationStatus'], 20);
    const isPinned = typeof body['isPinned'] === 'boolean' ? body['isPinned'] : undefined;
    try {
        const updated = await db
            .update(communityPosts)
            .set({
            ...(moderationStatus === 'active' || moderationStatus === 'hidden'
                ? { moderationStatus }
                : {}),
            ...(isPinned !== undefined ? { isPinned } : {}),
            updatedAt: new Date(),
        })
            .where(eq(communityPosts.id, id))
            .returning();
        res.json({ post: updated[0] });
    }
    catch (error) {
        console.error('Community moderation update failed:', error);
        res.status(500).json({ error: 'Failed to moderate post.' });
    }
});
adminRouter.delete('/community/:id', async (req, res) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid post ID.' });
        return;
    }
    try {
        await db.delete(communityPosts).where(eq(communityPosts.id, id));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Community post delete failed:', error);
        res.status(500).json({ error: 'Failed to delete community post.' });
    }
});
