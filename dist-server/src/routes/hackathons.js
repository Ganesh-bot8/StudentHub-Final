import crypto from 'node:crypto';
import { Router } from 'express';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { db } from "../db/index.js";
import { hackathonRegistrations, hackathons, hackathonTeams, savedHackathons, teamInvitations, teamMembers, teamMilestones, teamSubmissions, teamTasks, users, } from "../db/schema.js";
import { OFFICIAL_HACKATHON_PORTALS } from "../data/catalog.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { aiRateLimiter } from "../middleware/rate-limit.js";
import { logActivity, notifyUser } from "../services/activity.js";
import { generateHackathonAssistantReply, isGeminiConfigured, } from "../services/gemini.js";
import { cleanString, cleanStringArray, isValidRequiredHttpUrl, sanitizeHttpUrl, validateOptionalHttpUrl, } from "../services/validation.js";
export const hackathonsRouter = Router();
function generateInviteCode() {
    return crypto.randomBytes(6).toString('hex').toUpperCase();
}
async function isTeamMember(teamId, userId) {
    const rows = await db
        .select({ id: teamMembers.id })
        .from(teamMembers)
        .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)))
        .limit(1);
    return rows.length > 0;
}
async function isTeamOwner(teamId, userId) {
    const rows = await db
        .select({ id: hackathonTeams.id })
        .from(hackathonTeams)
        .where(and(eq(hackathonTeams.id, teamId), eq(hackathonTeams.ownerUserId, userId)))
        .limit(1);
    return rows.length > 0;
}
// --------------------------------------------------
// HACKATHON DISCOVERY & TRACKING
// --------------------------------------------------
hackathonsRouter.get('/', optionalAuth, async (req, res) => {
    try {
        const userId = req.dbUser?.id;
        const isAdmin = req.dbUser?.role === 'admin';
        const list = isAdmin
            ? await db.select().from(hackathons).orderBy(desc(hackathons.createdAt))
            : userId
                ? await db
                    .select()
                    .from(hackathons)
                    .where(or(eq(hackathons.verificationStatus, 'verified'), eq(hackathons.createdByUserId, userId)))
                    .orderBy(desc(hackathons.createdAt))
                : await db
                    .select()
                    .from(hackathons)
                    .where(eq(hackathons.verificationStatus, 'verified'))
                    .orderBy(desc(hackathons.createdAt));
        const [saved, registrations] = userId
            ? await Promise.all([
                db.select().from(savedHackathons).where(eq(savedHackathons.userId, userId)),
                db
                    .select()
                    .from(hackathonRegistrations)
                    .where(eq(hackathonRegistrations.userId, userId)),
            ])
            : [[], []];
        res.json({
            hackathons: list,
            savedIds: saved.map((s) => s.hackathonId),
            registrations,
            officialPortals: OFFICIAL_HACKATHON_PORTALS,
        });
    }
    catch (error) {
        console.error('Hackathons fetch failed:', error);
        res.status(500).json({ error: 'Failed to load hackathons.' });
    }
});
hackathonsRouter.post('/', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 140);
    const organizer = cleanString(body['organizer'], 120);
    const description = cleanString(body['description'], 2000);
    const mode = cleanString(body['mode'], 30) || 'Online';
    const location = cleanString(body['location'], 120) || 'Online';
    const startDate = cleanString(body['startDate'], 30);
    const endDate = cleanString(body['endDate'], 30);
    const registrationDeadline = cleanString(body['registrationDeadline'], 30);
    const submissionDeadline = cleanString(body['submissionDeadline'], 30);
    const tracks = cleanStringArray(body['tracks'], 12, 40);
    const prizePool = cleanString(body['prizePool'], 100);
    if (!title ||
        !organizer ||
        !description ||
        !startDate ||
        !endDate ||
        !registrationDeadline) {
        res.status(400).json({
            error: 'Title, organizer, description, start date, end date, and registration deadline are required.',
        });
        return;
    }
    if (!isValidRequiredHttpUrl(body['officialUrl'])) {
        res.status(400).json({
            error: 'Provide a valid official registration URL (https://...).',
        });
        return;
    }
    const officialUrl = sanitizeHttpUrl(body['officialUrl']);
    const verificationStatus = user.role === 'admin' ? 'verified' : 'pending';
    try {
        const inserted = await db
            .insert(hackathons)
            .values({
            createdByUserId: user.id,
            title,
            organizer,
            description,
            mode,
            location,
            startDate,
            endDate,
            registrationDeadline,
            submissionDeadline,
            officialUrl,
            tracks,
            prizePool,
            verificationStatus,
        })
            .returning();
        await logActivity(user.id, 'Submitted hackathon', 'Hackathon Hub', title);
        res.status(201).json({ hackathon: inserted[0] });
    }
    catch (error) {
        console.error('Hackathon submit failed:', error);
        res.status(500).json({ error: 'Failed to submit hackathon.' });
    }
});
hackathonsRouter.post('/:id/save', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const hackathonId = Number(req.params['id']);
    if (!Number.isInteger(hackathonId)) {
        res.status(400).json({ error: 'Invalid hackathon ID.' });
        return;
    }
    try {
        const hackRows = await db
            .select({ id: hackathons.id })
            .from(hackathons)
            .where(eq(hackathons.id, hackathonId))
            .limit(1);
        if (hackRows.length === 0) {
            res.status(404).json({ error: 'Hackathon not found.' });
            return;
        }
        const existing = await db
            .select()
            .from(savedHackathons)
            .where(and(eq(savedHackathons.userId, userId), eq(savedHackathons.hackathonId, hackathonId)))
            .limit(1);
        if (existing.length > 0) {
            await db.delete(savedHackathons).where(eq(savedHackathons.id, existing[0].id));
            res.json({ saved: false });
            return;
        }
        await db.insert(savedHackathons).values({ userId, hackathonId });
        res.json({ saved: true });
    }
    catch (error) {
        console.error('Hackathon save toggle failed:', error);
        res.status(500).json({ error: 'Failed to update saved event.' });
    }
});
hackathonsRouter.post('/:id/register', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const hackathonId = Number(req.params['id']);
    const body = (req.body ?? {});
    const status = cleanString(body['status'], 30) || 'Registered';
    const externalRegistered = Boolean(body['externalRegistered']);
    const notes = cleanString(body['notes'], 600);
    if (!Number.isInteger(hackathonId)) {
        res.status(400).json({ error: 'Invalid hackathon ID.' });
        return;
    }
    try {
        const hackRows = await db
            .select({ id: hackathons.id })
            .from(hackathons)
            .where(eq(hackathons.id, hackathonId))
            .limit(1);
        if (hackRows.length === 0) {
            res.status(404).json({ error: 'Hackathon not found.' });
            return;
        }
        const existing = await db
            .select()
            .from(hackathonRegistrations)
            .where(and(eq(hackathonRegistrations.userId, userId), eq(hackathonRegistrations.hackathonId, hackathonId)))
            .limit(1);
        let registration;
        if (existing.length > 0) {
            const updated = await db
                .update(hackathonRegistrations)
                .set({
                status,
                externalRegistered,
                notes,
                updatedAt: new Date(),
            })
                .where(eq(hackathonRegistrations.id, existing[0].id))
                .returning();
            registration = updated[0];
        }
        else {
            const inserted = await db
                .insert(hackathonRegistrations)
                .values({
                userId,
                hackathonId,
                status,
                externalRegistered,
                notes,
            })
                .returning();
            registration = inserted[0];
        }
        await logActivity(userId, `Hackathon status: ${status}`, 'Hackathon Hub', `#${hackathonId}`);
        res.json({ registration });
    }
    catch (error) {
        console.error('Hackathon registration update failed:', error);
        res.status(500).json({ error: 'Failed to update registration status.' });
    }
});
// --------------------------------------------------
// TEAMMATE FINDER, TEAMS, INVITATIONS, MILESTONES & SUBMISSIONS
// --------------------------------------------------
hackathonsRouter.get('/teammates', requireAuth, async (req, res) => {
    try {
        const rows = await db
            .select({
            id: users.id,
            fullName: users.fullName,
            headline: users.headline,
            university: users.university,
            skills: users.skills,
            preferredTeamRole: users.preferredTeamRole,
            githubUrl: users.githubUrl,
            linkedinUrl: users.linkedinUrl,
        })
            .from(users)
            .where(eq(users.openToTeam, true));
        res.json({
            teammates: rows.filter((r) => r.id !== req.dbUser.id),
        });
    }
    catch (error) {
        console.error('Teammates fetch failed:', error);
        res.status(500).json({ error: 'Failed to load teammate directory.' });
    }
});
hackathonsRouter.get('/teams', requireAuth, async (req, res) => {
    const user = req.dbUser;
    try {
        const memberships = await db
            .select()
            .from(teamMembers)
            .where(eq(teamMembers.userId, user.id));
        const teamIds = memberships.map((m) => m.teamId);
        const teams = teamIds.length > 0
            ? await db
                .select()
                .from(hackathonTeams)
                .where(inArray(hackathonTeams.id, teamIds))
                .orderBy(desc(hackathonTeams.updatedAt))
            : [];
        const [allMembers, allTasks, allMilestones, allSubmissions, sentInvites] = teamIds.length > 0
            ? await Promise.all([
                db
                    .select({
                    id: teamMembers.id,
                    teamId: teamMembers.teamId,
                    userId: teamMembers.userId,
                    role: teamMembers.role,
                    fullName: users.fullName,
                    preferredTeamRole: users.preferredTeamRole,
                    skills: users.skills,
                })
                    .from(teamMembers)
                    .innerJoin(users, eq(teamMembers.userId, users.id))
                    .where(inArray(teamMembers.teamId, teamIds)),
                db
                    .select()
                    .from(teamTasks)
                    .where(inArray(teamTasks.teamId, teamIds))
                    .orderBy(desc(teamTasks.createdAt)),
                db
                    .select()
                    .from(teamMilestones)
                    .where(inArray(teamMilestones.teamId, teamIds))
                    .orderBy(teamMilestones.targetDate),
                db
                    .select()
                    .from(teamSubmissions)
                    .where(inArray(teamSubmissions.teamId, teamIds))
                    .orderBy(desc(teamSubmissions.createdAt)),
                db
                    .select()
                    .from(teamInvitations)
                    .where(inArray(teamInvitations.teamId, teamIds)),
            ])
            : [[], [], [], [], []];
        const incomingInvitations = await db
            .select({
            id: teamInvitations.id,
            teamId: teamInvitations.teamId,
            roleOffered: teamInvitations.roleOffered,
            status: teamInvitations.status,
            createdAt: teamInvitations.createdAt,
            teamName: hackathonTeams.name,
            projectTitle: hackathonTeams.projectTitle,
        })
            .from(teamInvitations)
            .innerJoin(hackathonTeams, eq(teamInvitations.teamId, hackathonTeams.id))
            .where(and(eq(teamInvitations.invitedEmail, user.email.toLowerCase()), eq(teamInvitations.status, 'pending')));
        const enrichedTeams = teams.map((team) => ({
            ...team,
            members: allMembers.filter((m) => m.teamId === team.id),
            tasks: allTasks.filter((t) => t.teamId === team.id),
            milestones: allMilestones.filter((ms) => ms.teamId === team.id),
            submissions: allSubmissions.filter((sub) => sub.teamId === team.id),
            invitations: sentInvites.filter((i) => i.teamId === team.id),
        }));
        res.json({
            teams: enrichedTeams,
            incomingInvitations,
        });
    }
    catch (error) {
        console.error('Teams fetch failed:', error);
        res.status(500).json({ error: 'Failed to load teams.' });
    }
});
hackathonsRouter.post('/teams', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const body = (req.body ?? {});
    const name = cleanString(body['name'], 100);
    const hackathonIdRaw = body['hackathonId'];
    const hackathonId = typeof hackathonIdRaw === 'number' && Number.isInteger(hackathonIdRaw)
        ? hackathonIdRaw
        : null;
    const lookingForRoles = cleanString(body['lookingForRoles'], 200);
    const projectTitle = cleanString(body['projectTitle'], 140);
    if (name.length < 2) {
        res.status(400).json({ error: 'Team name is required.' });
        return;
    }
    const inviteCode = generateInviteCode();
    try {
        const team = await db.transaction(async (tx) => {
            const inserted = await tx
                .insert(hackathonTeams)
                .values({
                hackathonId,
                ownerUserId: user.id,
                name,
                inviteCode,
                lookingForRoles,
                projectTitle,
            })
                .returning();
            const createdTeam = inserted[0];
            await tx.insert(teamMembers).values({
                teamId: createdTeam.id,
                userId: user.id,
                role: 'Leader',
            });
            return createdTeam;
        });
        await logActivity(user.id, 'Created hackathon team', 'Team Management', name);
        res.status(201).json({ team });
    }
    catch (error) {
        console.error('Team create failed:', error);
        res.status(500).json({ error: 'Failed to create team.' });
    }
});
hackathonsRouter.post('/teams/:id/rotate-code', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const teamId = Number(req.params['id']);
    if (!Number.isInteger(teamId)) {
        res.status(400).json({ error: 'Invalid team ID.' });
        return;
    }
    if (!(await isTeamOwner(teamId, user.id))) {
        res.status(403).json({ error: 'Only the team owner can rotate the invite code.' });
        return;
    }
    try {
        const updated = await db
            .update(hackathonTeams)
            .set({ inviteCode: generateInviteCode(), updatedAt: new Date() })
            .where(eq(hackathonTeams.id, teamId))
            .returning();
        res.json({ team: updated[0] });
    }
    catch (error) {
        console.error('Invite code rotation failed:', error);
        res.status(500).json({ error: 'Failed to rotate invite code.' });
    }
});
hackathonsRouter.post('/teams/join', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const inviteCode = cleanString(req.body?.['inviteCode'], 24).toUpperCase();
    if (!inviteCode) {
        res.status(400).json({ error: 'Invite code is required.' });
        return;
    }
    try {
        const found = await db
            .select()
            .from(hackathonTeams)
            .where(eq(hackathonTeams.inviteCode, inviteCode))
            .limit(1);
        if (found.length === 0) {
            res.status(404).json({ error: 'No team found with that invite code.' });
            return;
        }
        const team = found[0];
        const already = await isTeamMember(team.id, user.id);
        if (!already) {
            await db.insert(teamMembers).values({
                teamId: team.id,
                userId: user.id,
                role: 'Member',
            });
            await notifyUser(team.ownerUserId, 'New Teammate Joined', `${user.fullName} joined your team "${team.name}" using the invite code.`, 'team');
            await logActivity(user.id, 'Joined team', 'Team Management', team.name);
        }
        res.json({ team });
    }
    catch (error) {
        console.error('Team join failed:', error);
        res.status(500).json({ error: 'Failed to join team.' });
    }
});
hackathonsRouter.post('/teams/:id/leave', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const teamId = Number(req.params['id']);
    if (!Number.isInteger(teamId)) {
        res.status(400).json({ error: 'Invalid team ID.' });
        return;
    }
    if (await isTeamOwner(teamId, user.id)) {
        res.status(400).json({
            error: 'Team owners cannot leave without deleting the team.',
        });
        return;
    }
    try {
        await db
            .delete(teamMembers)
            .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, user.id)));
        res.json({ left: true });
    }
    catch (error) {
        console.error('Leave team failed:', error);
        res.status(500).json({ error: 'Failed to leave team.' });
    }
});
hackathonsRouter.delete('/teams/:id', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const teamId = Number(req.params['id']);
    if (!Number.isInteger(teamId)) {
        res.status(400).json({ error: 'Invalid team ID.' });
        return;
    }
    if (!(await isTeamOwner(teamId, user.id))) {
        res.status(403).json({ error: 'Only the team owner can delete this team.' });
        return;
    }
    try {
        await db.delete(hackathonTeams).where(eq(hackathonTeams.id, teamId));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Team delete failed:', error);
        res.status(500).json({ error: 'Failed to delete team.' });
    }
});
hackathonsRouter.put('/teams/:id/workspace', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const teamId = Number(req.params['id']);
    if (!Number.isInteger(teamId)) {
        res.status(400).json({ error: 'Invalid team ID.' });
        return;
    }
    if (!(await isTeamMember(teamId, user.id))) {
        res.status(403).json({ error: 'You are not a member of this team.' });
        return;
    }
    const body = (req.body ?? {});
    const projectTitle = cleanString(body['projectTitle'], 140);
    const problemStatement = cleanString(body['problemStatement'], 2000);
    const techStack = cleanStringArray(body['techStack'], 15, 35);
    const submissionStatus = cleanString(body['submissionStatus'], 30) || 'Draft';
    const lookingForRoles = cleanString(body['lookingForRoles'], 200);
    const repoCheck = validateOptionalHttpUrl(body['repoUrl'], 'GitHub Repo URL');
    if (repoCheck.error) {
        res.status(400).json({ error: repoCheck.error });
        return;
    }
    const demoCheck = validateOptionalHttpUrl(body['demoUrl'], 'Demo URL');
    if (demoCheck.error) {
        res.status(400).json({ error: demoCheck.error });
        return;
    }
    const deckCheck = validateOptionalHttpUrl(body['pitchDeckUrl'], 'Pitch Deck URL');
    if (deckCheck.error) {
        res.status(400).json({ error: deckCheck.error });
        return;
    }
    const subCheck = validateOptionalHttpUrl(body['submissionUrl'], 'Submission Portal URL');
    if (subCheck.error) {
        res.status(400).json({ error: subCheck.error });
        return;
    }
    try {
        const updated = await db
            .update(hackathonTeams)
            .set({
            projectTitle,
            problemStatement,
            techStack,
            repoUrl: repoCheck.value,
            demoUrl: demoCheck.value,
            pitchDeckUrl: deckCheck.value,
            submissionUrl: subCheck.value,
            submissionStatus,
            lookingForRoles,
            updatedAt: new Date(),
        })
            .where(eq(hackathonTeams.id, teamId))
            .returning();
        await logActivity(user.id, 'Updated hackathon workspace', 'Hackathon Workspace', projectTitle || updated[0]?.name || '');
        res.json({ team: updated[0] });
    }
    catch (error) {
        console.error('Workspace update failed:', error);
        res.status(500).json({ error: 'Failed to update team workspace.' });
    }
});
hackathonsRouter.post('/teams/:id/invite', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const teamId = Number(req.params['id']);
    const body = (req.body ?? {});
    const invitedEmail = cleanString(body['email'], 160).toLowerCase();
    const roleOffered = cleanString(body['roleOffered'], 60) || 'Member';
    if (!Number.isInteger(teamId)) {
        res.status(400).json({ error: 'Invalid team ID.' });
        return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invitedEmail)) {
        res.status(400).json({ error: 'Enter a valid teammate email address.' });
        return;
    }
    if (!(await isTeamMember(teamId, user.id))) {
        res.status(403).json({ error: 'Only team members can send invitations.' });
        return;
    }
    try {
        const targetUsers = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.email, invitedEmail))
            .limit(1);
        if (targetUsers.length > 0 && (await isTeamMember(teamId, targetUsers[0].id))) {
            res.status(409).json({ error: 'This user is already a member of the team.' });
            return;
        }
        const existingPending = await db
            .select({ id: teamInvitations.id })
            .from(teamInvitations)
            .where(and(eq(teamInvitations.teamId, teamId), eq(teamInvitations.invitedEmail, invitedEmail), eq(teamInvitations.status, 'pending')))
            .limit(1);
        if (existingPending.length > 0) {
            res.status(409).json({
                error: 'An active invitation has already been sent to this email.',
            });
            return;
        }
        const teamRows = await db
            .select()
            .from(hackathonTeams)
            .where(eq(hackathonTeams.id, teamId))
            .limit(1);
        const team = teamRows[0];
        const inserted = await db
            .insert(teamInvitations)
            .values({
            teamId,
            invitedByUserId: user.id,
            invitedEmail,
            roleOffered,
            status: 'pending',
        })
            .returning();
        if (targetUsers.length > 0 && team) {
            await notifyUser(targetUsers[0].id, 'Hackathon Team Invitation', `${user.fullName} invited you as ${roleOffered} to team "${team.name}". Open Team Management to respond.`, 'team');
        }
        res.status(201).json({ invitation: inserted[0] });
    }
    catch (error) {
        console.error('Team invite failed:', error);
        res.status(500).json({ error: 'Failed to send invitation.' });
    }
});
hackathonsRouter.post('/teams/invitations/:invId/respond', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const invId = Number(req.params['invId']);
    const decision = cleanString(req.body?.['decision'], 20);
    if (!Number.isInteger(invId) || (decision !== 'accepted' && decision !== 'declined')) {
        res.status(400).json({ error: 'Invalid invitation response.' });
        return;
    }
    try {
        const rows = await db
            .select()
            .from(teamInvitations)
            .where(and(eq(teamInvitations.id, invId), eq(teamInvitations.invitedEmail, user.email.toLowerCase())))
            .limit(1);
        if (rows.length === 0) {
            res.status(404).json({ error: 'Invitation not found.' });
            return;
        }
        const inv = rows[0];
        await db.transaction(async (tx) => {
            await tx
                .update(teamInvitations)
                .set({ status: decision })
                .where(eq(teamInvitations.id, inv.id));
            if (decision === 'accepted') {
                const existingMember = await tx
                    .select({ id: teamMembers.id })
                    .from(teamMembers)
                    .where(and(eq(teamMembers.teamId, inv.teamId), eq(teamMembers.userId, user.id)))
                    .limit(1);
                if (existingMember.length === 0) {
                    await tx.insert(teamMembers).values({
                        teamId: inv.teamId,
                        userId: user.id,
                        role: inv.roleOffered || 'Member',
                    });
                }
            }
        });
        if (decision === 'accepted') {
            await logActivity(user.id, 'Accepted team invitation', 'Team Management', `Team #${inv.teamId}`);
        }
        res.json({ status: decision });
    }
    catch (error) {
        console.error('Invitation response failed:', error);
        res.status(500).json({ error: 'Failed to respond to invitation.' });
    }
});
// --------------------------------------------------
// TEAM MILESTONES
// --------------------------------------------------
hackathonsRouter.post('/teams/:id/milestones', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const teamId = Number(req.params['id']);
    if (!Number.isInteger(teamId)) {
        res.status(400).json({ error: 'Invalid team ID.' });
        return;
    }
    if (!(await isTeamMember(teamId, user.id))) {
        res.status(403).json({ error: 'Not a member of this team.' });
        return;
    }
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 140);
    const targetDate = cleanString(body['targetDate'], 30);
    const status = cleanString(body['status'], 25) || 'Pending';
    if (!title) {
        res.status(400).json({ error: 'Milestone title is required.' });
        return;
    }
    try {
        const inserted = await db
            .insert(teamMilestones)
            .values({ teamId, title, targetDate, status })
            .returning();
        res.status(201).json({ milestone: inserted[0] });
    }
    catch (error) {
        console.error('Team milestone create failed:', error);
        res.status(500).json({ error: 'Failed to create milestone.' });
    }
});
hackathonsRouter.put('/teams/:id/milestones/:milestoneId', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const teamId = Number(req.params['id']);
    const milestoneId = Number(req.params['milestoneId']);
    if (!Number.isInteger(teamId) || !Number.isInteger(milestoneId)) {
        res.status(400).json({ error: 'Invalid ID.' });
        return;
    }
    if (!(await isTeamMember(teamId, user.id))) {
        res.status(403).json({ error: 'Not a member of this team.' });
        return;
    }
    const body = (req.body ?? {});
    const status = cleanString(body['status'], 25);
    const title = cleanString(body['title'], 140);
    const targetDate = cleanString(body['targetDate'], 30);
    try {
        const updated = await db
            .update(teamMilestones)
            .set({
            ...(status ? { status } : {}),
            ...(title ? { title } : {}),
            ...(body['targetDate'] !== undefined ? { targetDate } : {}),
        })
            .where(and(eq(teamMilestones.id, milestoneId), eq(teamMilestones.teamId, teamId)))
            .returning();
        if (updated.length === 0) {
            res.status(404).json({ error: 'Milestone not found.' });
            return;
        }
        res.json({ milestone: updated[0] });
    }
    catch (error) {
        console.error('Team milestone update failed:', error);
        res.status(500).json({ error: 'Failed to update milestone.' });
    }
});
hackathonsRouter.delete('/teams/:id/milestones/:milestoneId', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const teamId = Number(req.params['id']);
    const milestoneId = Number(req.params['milestoneId']);
    if (!Number.isInteger(teamId) || !Number.isInteger(milestoneId)) {
        res.status(400).json({ error: 'Invalid ID.' });
        return;
    }
    if (!(await isTeamMember(teamId, user.id))) {
        res.status(403).json({ error: 'Not a member of this team.' });
        return;
    }
    try {
        await db
            .delete(teamMilestones)
            .where(and(eq(teamMilestones.id, milestoneId), eq(teamMilestones.teamId, teamId)));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Team milestone delete failed:', error);
        res.status(500).json({ error: 'Failed to delete milestone.' });
    }
});
// --------------------------------------------------
// TEAM TASKS (WITH REAL MEMBER ASSIGNMENT)
// --------------------------------------------------
hackathonsRouter.post('/teams/:id/tasks', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const teamId = Number(req.params['id']);
    if (!Number.isInteger(teamId)) {
        res.status(400).json({ error: 'Invalid team ID.' });
        return;
    }
    if (!(await isTeamMember(teamId, user.id))) {
        res.status(403).json({ error: 'Not a member of this team.' });
        return;
    }
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 160);
    const priority = cleanString(body['priority'], 20) || 'Medium';
    const dueDate = cleanString(body['dueDate'], 30);
    const status = cleanString(body['status'], 20) || 'Todo';
    const rawAssignedId = body['assignedToUserId'];
    let assignedToUserId = null;
    let assigneeName = cleanString(body['assigneeName'], 80) || user.fullName;
    if (!title) {
        res.status(400).json({ error: 'Task title is required.' });
        return;
    }
    try {
        if (typeof rawAssignedId === 'number' && Number.isInteger(rawAssignedId)) {
            const memberRows = await db
                .select({ userId: teamMembers.userId, fullName: users.fullName })
                .from(teamMembers)
                .innerJoin(users, eq(teamMembers.userId, users.id))
                .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, rawAssignedId)))
                .limit(1);
            if (memberRows.length === 0) {
                res.status(400).json({
                    error: 'Assigned user must be a member of this team.',
                });
                return;
            }
            assignedToUserId = memberRows[0].userId;
            assigneeName = memberRows[0].fullName;
        }
        const inserted = await db
            .insert(teamTasks)
            .values({
            teamId,
            assignedToUserId,
            title,
            assigneeName,
            priority,
            dueDate,
            status,
        })
            .returning();
        res.status(201).json({ task: inserted[0] });
    }
    catch (error) {
        console.error('Team task create failed:', error);
        res.status(500).json({ error: 'Failed to create team task.' });
    }
});
hackathonsRouter.put('/teams/:id/tasks/:taskId', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const teamId = Number(req.params['id']);
    const taskId = Number(req.params['taskId']);
    if (!Number.isInteger(teamId) || !Number.isInteger(taskId)) {
        res.status(400).json({ error: 'Invalid ID.' });
        return;
    }
    if (!(await isTeamMember(teamId, user.id))) {
        res.status(403).json({ error: 'Not a member of this team.' });
        return;
    }
    const body = (req.body ?? {});
    const status = cleanString(body['status'], 20);
    const title = cleanString(body['title'], 160);
    const priority = cleanString(body['priority'], 20);
    const dueDate = cleanString(body['dueDate'], 30);
    let assigneeName = cleanString(body['assigneeName'], 80);
    let assignedToUserId = undefined;
    try {
        if (body['assignedToUserId'] === null) {
            assignedToUserId = null;
            if (!assigneeName)
                assigneeName = 'Unassigned';
        }
        else if (typeof body['assignedToUserId'] === 'number' &&
            Number.isInteger(body['assignedToUserId'])) {
            const memberRows = await db
                .select({ userId: teamMembers.userId, fullName: users.fullName })
                .from(teamMembers)
                .innerJoin(users, eq(teamMembers.userId, users.id))
                .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, body['assignedToUserId'])))
                .limit(1);
            if (memberRows.length === 0) {
                res.status(400).json({
                    error: 'Assigned user must be a member of this team.',
                });
                return;
            }
            assignedToUserId = memberRows[0].userId;
            assigneeName = memberRows[0].fullName;
        }
        const updated = await db
            .update(teamTasks)
            .set({
            ...(status ? { status } : {}),
            ...(title ? { title } : {}),
            ...(priority ? { priority } : {}),
            ...(body['dueDate'] !== undefined ? { dueDate } : {}),
            ...(assigneeName ? { assigneeName } : {}),
            ...(assignedToUserId !== undefined ? { assignedToUserId } : {}),
        })
            .where(and(eq(teamTasks.id, taskId), eq(teamTasks.teamId, teamId)))
            .returning();
        if (updated.length === 0) {
            res.status(404).json({ error: 'Task not found.' });
            return;
        }
        res.json({ task: updated[0] });
    }
    catch (error) {
        console.error('Team task update failed:', error);
        res.status(500).json({ error: 'Failed to update task.' });
    }
});
hackathonsRouter.delete('/teams/:id/tasks/:taskId', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const teamId = Number(req.params['id']);
    const taskId = Number(req.params['taskId']);
    if (!Number.isInteger(teamId) || !Number.isInteger(taskId)) {
        res.status(400).json({ error: 'Invalid ID.' });
        return;
    }
    if (!(await isTeamMember(teamId, user.id))) {
        res.status(403).json({ error: 'Not a member of this team.' });
        return;
    }
    try {
        await db
            .delete(teamTasks)
            .where(and(eq(teamTasks.id, taskId), eq(teamTasks.teamId, teamId)));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Team task delete failed:', error);
        res.status(500).json({ error: 'Failed to delete task.' });
    }
});
// --------------------------------------------------
// TEAM SUBMISSION SNAPSHOTS & HISTORY
// --------------------------------------------------
hackathonsRouter.post('/teams/:id/submissions', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const teamId = Number(req.params['id']);
    if (!Number.isInteger(teamId)) {
        res.status(400).json({ error: 'Invalid team ID.' });
        return;
    }
    if (!(await isTeamMember(teamId, user.id))) {
        res.status(403).json({ error: 'Not a member of this team.' });
        return;
    }
    const body = (req.body ?? {});
    const notes = cleanString(body['notes'], 1000);
    const status = cleanString(body['status'], 30) || 'Submitted';
    const repoCheck = validateOptionalHttpUrl(body['repoUrl'], 'GitHub Repo URL');
    if (repoCheck.error) {
        res.status(400).json({ error: repoCheck.error });
        return;
    }
    const demoCheck = validateOptionalHttpUrl(body['demoUrl'], 'Demo URL');
    if (demoCheck.error) {
        res.status(400).json({ error: demoCheck.error });
        return;
    }
    const deckCheck = validateOptionalHttpUrl(body['pitchDeckUrl'], 'Pitch Deck URL');
    if (deckCheck.error) {
        res.status(400).json({ error: deckCheck.error });
        return;
    }
    const subCheck = validateOptionalHttpUrl(body['submissionUrl'], 'Submission Portal URL');
    if (subCheck.error) {
        res.status(400).json({ error: subCheck.error });
        return;
    }
    try {
        const result = await db.transaction(async (tx) => {
            const priorSubs = await tx
                .select({ id: teamSubmissions.id })
                .from(teamSubmissions)
                .where(eq(teamSubmissions.teamId, teamId));
            const versionLabel = cleanString(body['versionLabel'], 40) || `v${priorSubs.length + 1}`;
            const inserted = await tx
                .insert(teamSubmissions)
                .values({
                teamId,
                submittedByUserId: user.id,
                versionLabel,
                repoUrl: repoCheck.value,
                demoUrl: demoCheck.value,
                pitchDeckUrl: deckCheck.value,
                submissionUrl: subCheck.value,
                notes,
                status,
            })
                .returning();
            const updatedTeams = await tx
                .update(hackathonTeams)
                .set({
                repoUrl: repoCheck.value,
                demoUrl: demoCheck.value,
                pitchDeckUrl: deckCheck.value,
                submissionUrl: subCheck.value,
                submissionStatus: status,
                updatedAt: new Date(),
            })
                .where(eq(hackathonTeams.id, teamId))
                .returning();
            return { submission: inserted[0], team: updatedTeams[0] };
        });
        await logActivity(user.id, `Recorded submission ${result.submission.versionLabel}`, 'Hackathon Workspace', result.team?.projectTitle || result.team?.name || '');
        res.status(201).json(result);
    }
    catch (error) {
        console.error('Submission snapshot create failed:', error);
        res.status(500).json({ error: 'Failed to record submission snapshot.' });
    }
});
// --------------------------------------------------
// HACKATHON STRATEGY ASSISTANT (GEMINI)
// --------------------------------------------------
hackathonsRouter.post('/teams/:id/assistant', requireAuth, aiRateLimiter, async (req, res) => {
    if (!isGeminiConfigured()) {
        res.status(500).json({
            error: 'Gemini API key is missing. Add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
    }
    const user = req.dbUser;
    const teamId = Number(req.params['id']);
    const prompt = cleanString(req.body?.['prompt'], 3000);
    if (!Number.isInteger(teamId) || !prompt) {
        res.status(400).json({ error: 'Team ID and prompt are required.' });
        return;
    }
    if (!(await isTeamMember(teamId, user.id))) {
        res.status(403).json({ error: 'Not a member of this team.' });
        return;
    }
    try {
        const teamRows = await db
            .select()
            .from(hackathonTeams)
            .where(eq(hackathonTeams.id, teamId))
            .limit(1);
        const team = teamRows[0];
        if (!team) {
            res.status(404).json({ error: 'Team not found.' });
            return;
        }
        let hackInfo = '';
        if (team.hackathonId) {
            const hRows = await db
                .select()
                .from(hackathons)
                .where(eq(hackathons.id, team.hackathonId))
                .limit(1);
            if (hRows[0]) {
                hackInfo = `Hackathon: ${hRows[0].title} (${hRows[0].organizer}), Tracks: ${hRows[0].tracks.join(', ')}, Submission Deadline: ${hRows[0].submissionDeadline || hRows[0].endDate}`;
            }
        }
        const context = [
            `Team Name: ${team.name}`,
            team.projectTitle ? `Project Title: ${team.projectTitle}` : '',
            team.problemStatement
                ? `Problem Statement: ${team.problemStatement}`
                : '',
            team.techStack.length > 0
                ? `Tech Stack: ${team.techStack.join(', ')}`
                : '',
            `Submission Status: ${team.submissionStatus}`,
            hackInfo,
        ]
            .filter(Boolean)
            .join('\n');
        const reply = await generateHackathonAssistantReply(prompt, context);
        res.json({ reply });
    }
    catch (error) {
        console.error('Hackathon assistant error:', error);
        res
            .status(502)
            .json({ error: 'Hackathon assistant unavailable. Please try again.' });
    }
});
