import { Router } from 'express';
import { and, desc, eq, ne } from 'drizzle-orm';
import { db } from "../db/index.js";
import { aptitudeAttempts, codingSubmissions, jobApplications, jobListings, portfolios, projects, resumes, softSkillResponses, users, } from "../db/schema.js";
import { APTITUDE_QUESTIONS, BEHAVIORAL_PROMPTS, CODING_PROBLEMS, } from "../data/catalog.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { getUpcomingCodingContests } from "../integrations/sync-service.js";
import { logActivity } from "../services/activity.js";
import { cleanString, cleanStringArray, sanitizeSlug, validateOptionalHttpUrl, } from "../services/validation.js";
export const careerRouter = Router();
// --------------------------------------------------
// PROJECTS HUB & PUBLIC COLLABORATION DISCOVERY
// --------------------------------------------------
careerRouter.get('/projects', requireAuth, async (req, res) => {
    try {
        const rows = await db
            .select()
            .from(projects)
            .where(eq(projects.userId, req.dbUser.id))
            .orderBy(desc(projects.updatedAt));
        res.json({ projects: rows });
    }
    catch (error) {
        console.error('Projects fetch failed:', error);
        res.status(500).json({ error: 'Failed to load projects.' });
    }
});
careerRouter.get('/projects/discover', optionalAuth, async (req, res) => {
    const onlyCollaborators = req.query['collaborators'] === 'true';
    try {
        const rows = await db
            .select({
            id: projects.id,
            userId: projects.userId,
            title: projects.title,
            description: projects.description,
            techStack: projects.techStack,
            status: projects.status,
            progress: projects.progress,
            repoUrl: projects.repoUrl,
            demoUrl: projects.demoUrl,
            featured: projects.featured,
            isPublic: projects.isPublic,
            lookingForCollaborators: projects.lookingForCollaborators,
            collaborationNotes: projects.collaborationNotes,
            updatedAt: projects.updatedAt,
            ownerName: users.fullName,
            ownerHeadline: users.headline,
            ownerUniversity: users.university,
            ownerPreferredRole: users.preferredTeamRole,
        })
            .from(projects)
            .innerJoin(users, eq(projects.userId, users.id))
            .where(onlyCollaborators
            ? and(eq(projects.isPublic, true), eq(projects.lookingForCollaborators, true))
            : eq(projects.isPublic, true))
            .orderBy(desc(projects.featured), desc(projects.updatedAt))
            .limit(40);
        res.json({ projects: rows });
    }
    catch (error) {
        console.error('Public project discovery failed:', error);
        res.status(500).json({ error: 'Failed to load public projects.' });
    }
});
careerRouter.post('/projects', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 120);
    const description = cleanString(body['description'], 1500);
    const techStack = cleanStringArray(body['techStack'], 15, 30);
    const status = cleanString(body['status'], 30) || 'In Progress';
    const progress = Math.max(0, Math.min(100, Number(body['progress']) || 0));
    const featured = Boolean(body['featured']);
    const isPublic = Boolean(body['isPublic']);
    const lookingForCollaborators = Boolean(body['lookingForCollaborators']);
    const collaborationNotes = cleanString(body['collaborationNotes'], 400);
    const repoCheck = validateOptionalHttpUrl(body['repoUrl'], 'Repository URL');
    if (repoCheck.error) {
        res.status(400).json({ error: repoCheck.error });
        return;
    }
    const demoCheck = validateOptionalHttpUrl(body['demoUrl'], 'Demo URL');
    if (demoCheck.error) {
        res.status(400).json({ error: demoCheck.error });
        return;
    }
    if (title.length < 2 || !description) {
        res.status(400).json({ error: 'Project title and description are required.' });
        return;
    }
    try {
        const inserted = await db
            .insert(projects)
            .values({
            userId,
            title,
            description,
            techStack,
            status,
            progress,
            repoUrl: repoCheck.value,
            demoUrl: demoCheck.value,
            featured,
            isPublic,
            lookingForCollaborators,
            collaborationNotes,
        })
            .returning();
        await logActivity(userId, 'Created project', 'Project Hub', title);
        res.status(201).json({ project: inserted[0] });
    }
    catch (error) {
        console.error('Project insert failed:', error);
        res.status(500).json({ error: 'Failed to create project.' });
    }
});
careerRouter.put('/projects/:id', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid project ID.' });
        return;
    }
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 120);
    const description = cleanString(body['description'], 1500);
    const techStack = cleanStringArray(body['techStack'], 15, 30);
    const status = cleanString(body['status'], 30) || 'In Progress';
    const progress = Math.max(0, Math.min(100, Number(body['progress']) || 0));
    const featured = Boolean(body['featured']);
    const isPublic = Boolean(body['isPublic']);
    const lookingForCollaborators = Boolean(body['lookingForCollaborators']);
    const collaborationNotes = cleanString(body['collaborationNotes'], 400);
    const repoCheck = validateOptionalHttpUrl(body['repoUrl'], 'Repository URL');
    if (repoCheck.error) {
        res.status(400).json({ error: repoCheck.error });
        return;
    }
    const demoCheck = validateOptionalHttpUrl(body['demoUrl'], 'Demo URL');
    if (demoCheck.error) {
        res.status(400).json({ error: demoCheck.error });
        return;
    }
    if (title.length < 2 || !description) {
        res.status(400).json({ error: 'Project title and description are required.' });
        return;
    }
    try {
        const updated = await db
            .update(projects)
            .set({
            title,
            description,
            techStack,
            status,
            progress,
            repoUrl: repoCheck.value,
            demoUrl: demoCheck.value,
            featured,
            isPublic,
            lookingForCollaborators,
            collaborationNotes,
            updatedAt: new Date(),
        })
            .where(and(eq(projects.id, id), eq(projects.userId, userId)))
            .returning();
        if (updated.length === 0) {
            res.status(404).json({ error: 'Project not found.' });
            return;
        }
        res.json({ project: updated[0] });
    }
    catch (error) {
        console.error('Project update failed:', error);
        res.status(500).json({ error: 'Failed to update project.' });
    }
});
careerRouter.delete('/projects/:id', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid project ID.' });
        return;
    }
    try {
        await db
            .delete(projects)
            .where(and(eq(projects.id, id), eq(projects.userId, userId)));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Project delete failed:', error);
        res.status(500).json({ error: 'Failed to delete project.' });
    }
});
// --------------------------------------------------
// CODING PRACTICE
// --------------------------------------------------
careerRouter.get('/coding', optionalAuth, async (req, res) => {
    try {
        const submissions = req.dbUser
            ? await db
                .select()
                .from(codingSubmissions)
                .where(eq(codingSubmissions.userId, req.dbUser.id))
            : [];
        res.json({
            problems: CODING_PROBLEMS,
            submissions,
        });
    }
    catch (error) {
        console.error('Coding fetch failed:', error);
        res.status(500).json({ error: 'Failed to load coding practice.' });
    }
});
careerRouter.get('/coding/contests', optionalAuth, async (_req, res) => {
    try {
        const result = await getUpcomingCodingContests();
        res.json(result);
    }
    catch (error) {
        console.error('Coding contests fetch failed:', error);
        res.status(500).json({ error: 'Failed to load live coding contests.' });
    }
});
careerRouter.post('/coding/submissions', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const body = (req.body ?? {});
    const problemId = cleanString(body['problemId'], 60);
    const status = cleanString(body['status'], 20) === 'Solved' ? 'Solved' : 'Attempted';
    const language = cleanString(body['language'], 30) || 'javascript';
    const code = typeof body['code'] === 'string' ? body['code'].slice(0, 20000) : '';
    const notes = cleanString(body['notes'], 1000);
    if (!problemId || !code.trim()) {
        res.status(400).json({ error: 'Problem ID and solution code are required.' });
        return;
    }
    try {
        const existing = await db
            .select()
            .from(codingSubmissions)
            .where(and(eq(codingSubmissions.userId, userId), eq(codingSubmissions.problemId, problemId)))
            .limit(1);
        let record;
        if (existing.length > 0) {
            const updated = await db
                .update(codingSubmissions)
                .set({ status, language, code, notes, updatedAt: new Date() })
                .where(eq(codingSubmissions.id, existing[0].id))
                .returning();
            record = updated[0];
        }
        else {
            const inserted = await db
                .insert(codingSubmissions)
                .values({ userId, problemId, status, language, code, notes })
                .returning();
            record = inserted[0];
        }
        await logActivity(userId, status === 'Solved' ? 'Solved coding problem' : 'Saved coding attempt', 'Coding Practice', problemId);
        res.json({ submission: record });
    }
    catch (error) {
        console.error('Coding submission failed:', error);
        res.status(500).json({ error: 'Failed to save coding submission.' });
    }
});
// --------------------------------------------------
// APTITUDE & SOFT SKILLS
// --------------------------------------------------
careerRouter.get('/prep', optionalAuth, async (req, res) => {
    try {
        const [attempts, starResponses] = req.dbUser
            ? await Promise.all([
                db
                    .select()
                    .from(aptitudeAttempts)
                    .where(eq(aptitudeAttempts.userId, req.dbUser.id))
                    .orderBy(desc(aptitudeAttempts.createdAt)),
                db
                    .select()
                    .from(softSkillResponses)
                    .where(eq(softSkillResponses.userId, req.dbUser.id))
                    .orderBy(desc(softSkillResponses.updatedAt)),
            ])
            : [[], []];
        res.json({
            questions: APTITUDE_QUESTIONS,
            behavioralPrompts: BEHAVIORAL_PROMPTS,
            attempts,
            starResponses,
        });
    }
    catch (error) {
        console.error('Prep fetch failed:', error);
        res.status(500).json({ error: 'Failed to load aptitude & soft skills.' });
    }
});
careerRouter.post('/aptitude/attempts', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const body = (req.body ?? {});
    const category = cleanString(body['category'], 40) || 'Mixed';
    const score = Math.max(0, Number(body['score']) || 0);
    const total = Math.max(1, Number(body['total']) || 1);
    try {
        const inserted = await db
            .insert(aptitudeAttempts)
            .values({ userId, category, score, total })
            .returning();
        await logActivity(userId, 'Completed aptitude quiz', 'Aptitude & Soft Skills', `${category}: ${score}/${total}`);
        res.status(201).json({ attempt: inserted[0] });
    }
    catch (error) {
        console.error('Aptitude attempt save failed:', error);
        res.status(500).json({ error: 'Failed to save quiz score.' });
    }
});
careerRouter.post('/soft-skills', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const body = (req.body ?? {});
    const promptTitle = cleanString(body['promptTitle'], 200);
    const situation = cleanString(body['situation'], 1000);
    const task = cleanString(body['task'], 1000);
    const action = cleanString(body['action'], 1500);
    const result = cleanString(body['result'], 1000);
    if (!promptTitle || !situation || !action) {
        res.status(400).json({ error: 'Prompt, situation, and action are required.' });
        return;
    }
    try {
        const inserted = await db
            .insert(softSkillResponses)
            .values({ userId, promptTitle, situation, task, action, result })
            .returning();
        await logActivity(userId, 'Saved STAR interview story', 'Aptitude & Soft Skills', promptTitle);
        res.status(201).json({ response: inserted[0] });
    }
    catch (error) {
        console.error('STAR response save failed:', error);
        res.status(500).json({ error: 'Failed to save STAR story.' });
    }
});
careerRouter.delete('/soft-skills/:id', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid ID.' });
        return;
    }
    try {
        await db
            .delete(softSkillResponses)
            .where(and(eq(softSkillResponses.id, id), eq(softSkillResponses.userId, userId)));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Delete STAR response failed:', error);
        res.status(500).json({ error: 'Failed to delete STAR story.' });
    }
});
// --------------------------------------------------
// INTERNSHIPS & JOBS TRACKER + VERIFIED LISTINGS
// --------------------------------------------------
careerRouter.get('/jobs/listings', optionalAuth, async (_req, res) => {
    try {
        const listings = await db
            .select()
            .from(jobListings)
            .where(eq(jobListings.isActive, true))
            .orderBy(desc(jobListings.createdAt))
            .limit(50);
        res.json({ listings });
    }
    catch (error) {
        console.error('Job listings fetch failed:', error);
        res.status(500).json({ error: 'Failed to load verified opportunities.' });
    }
});
careerRouter.post('/jobs/listings/:id/track', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const listingId = Number(req.params['id']);
    if (!Number.isInteger(listingId)) {
        res.status(400).json({ error: 'Invalid listing ID.' });
        return;
    }
    try {
        const listings = await db
            .select()
            .from(jobListings)
            .where(and(eq(jobListings.id, listingId), eq(jobListings.isActive, true)))
            .limit(1);
        if (listings.length === 0) {
            res.status(404).json({ error: 'Opportunity listing not found.' });
            return;
        }
        const listing = listings[0];
        const existing = await db
            .select()
            .from(jobApplications)
            .where(and(eq(jobApplications.userId, userId), eq(jobApplications.listingId, listingId)))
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
            listingId: listing.id,
            company: listing.company,
            role: listing.title,
            workMode: listing.workMode,
            location: listing.location,
            applyUrl: listing.applyUrl,
            stage,
            deadline: listing.deadline,
            notes: listing.description.slice(0, 500),
        })
            .returning();
        await logActivity(userId, 'Saved verified opportunity', 'Internships & Jobs', `${listing.title} · ${listing.company}`);
        res.status(201).json({ job: inserted[0], alreadyTracked: false });
    }
    catch (error) {
        console.error('Track listing failed:', error);
        res.status(500).json({ error: 'Failed to track opportunity.' });
    }
});
careerRouter.get('/jobs', requireAuth, async (req, res) => {
    try {
        const rows = await db
            .select()
            .from(jobApplications)
            .where(eq(jobApplications.userId, req.dbUser.id))
            .orderBy(desc(jobApplications.updatedAt));
        res.json({ jobs: rows });
    }
    catch (error) {
        console.error('Jobs fetch failed:', error);
        res.status(500).json({ error: 'Failed to load applications.' });
    }
});
careerRouter.post('/jobs', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const body = (req.body ?? {});
    const company = cleanString(body['company'], 120);
    const role = cleanString(body['role'], 120);
    const workMode = cleanString(body['workMode'], 30) || 'Remote';
    const location = cleanString(body['location'], 100);
    const stage = cleanString(body['stage'], 30) || 'Saved';
    const deadline = cleanString(body['deadline'], 40);
    const notes = cleanString(body['notes'], 1000);
    const urlCheck = validateOptionalHttpUrl(body['applyUrl'], 'Application URL');
    if (urlCheck.error) {
        res.status(400).json({ error: urlCheck.error });
        return;
    }
    if (!company || !role) {
        res.status(400).json({ error: 'Company and role are required.' });
        return;
    }
    try {
        const inserted = await db
            .insert(jobApplications)
            .values({
            userId,
            company,
            role,
            workMode,
            location,
            applyUrl: urlCheck.value,
            stage,
            deadline,
            notes,
        })
            .returning();
        await logActivity(userId, 'Tracked opportunity', 'Internships & Jobs', `${role} · ${company}`);
        res.status(201).json({ job: inserted[0] });
    }
    catch (error) {
        console.error('Job insert failed:', error);
        res.status(500).json({ error: 'Failed to save application.' });
    }
});
careerRouter.put('/jobs/:id', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid application ID.' });
        return;
    }
    const body = (req.body ?? {});
    const company = cleanString(body['company'], 120);
    const role = cleanString(body['role'], 120);
    const workMode = cleanString(body['workMode'], 30) || 'Remote';
    const location = cleanString(body['location'], 100);
    const stage = cleanString(body['stage'], 30) || 'Saved';
    const deadline = cleanString(body['deadline'], 40);
    const notes = cleanString(body['notes'], 1000);
    const urlCheck = validateOptionalHttpUrl(body['applyUrl'], 'Application URL');
    if (urlCheck.error) {
        res.status(400).json({ error: urlCheck.error });
        return;
    }
    if (!company || !role) {
        res.status(400).json({ error: 'Company and role are required.' });
        return;
    }
    try {
        const updated = await db
            .update(jobApplications)
            .set({
            company,
            role,
            workMode,
            location,
            applyUrl: urlCheck.value,
            stage,
            deadline,
            notes,
            updatedAt: new Date(),
        })
            .where(and(eq(jobApplications.id, id), eq(jobApplications.userId, userId)))
            .returning();
        if (updated.length === 0) {
            res.status(404).json({ error: 'Application not found.' });
            return;
        }
        res.json({ job: updated[0] });
    }
    catch (error) {
        console.error('Job update failed:', error);
        res.status(500).json({ error: 'Failed to update application.' });
    }
});
careerRouter.delete('/jobs/:id', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid application ID.' });
        return;
    }
    try {
        await db
            .delete(jobApplications)
            .where(and(eq(jobApplications.id, id), eq(jobApplications.userId, userId)));
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Job delete failed:', error);
        res.status(500).json({ error: 'Failed to delete application.' });
    }
});
// --------------------------------------------------
// RESUME BUILDER
// --------------------------------------------------
const RESUME_TEMPLATES = new Set(['editorial', 'compact', 'technical']);
careerRouter.get('/resume', requireAuth, async (req, res) => {
    const user = req.dbUser;
    try {
        const rows = await db
            .select()
            .from(resumes)
            .where(eq(resumes.userId, user.id))
            .limit(1);
        if (rows.length === 0) {
            res.json({
                resume: {
                    template: 'editorial',
                    fullName: user.fullName,
                    email: user.email,
                    phone: '',
                    location: '',
                    links: [user.githubUrl, user.linkedinUrl].filter(Boolean).join(' · '),
                    summary: user.bio,
                    education: [],
                    experience: [],
                    projects: [],
                    skills: user.skills.join(', '),
                },
            });
            return;
        }
        res.json({ resume: rows[0] });
    }
    catch (error) {
        console.error('Resume fetch failed:', error);
        res.status(500).json({ error: 'Failed to load resume.' });
    }
});
careerRouter.put('/resume', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const body = (req.body ?? {});
    const rawTemplate = cleanString(body['template'], 30).toLowerCase();
    const template = RESUME_TEMPLATES.has(rawTemplate) ? rawTemplate : 'editorial';
    const fullName = cleanString(body['fullName'], 120);
    const email = cleanString(body['email'], 160);
    const phone = cleanString(body['phone'], 40);
    const location = cleanString(body['location'], 120);
    const links = cleanString(body['links'], 300);
    const summary = cleanString(body['summary'], 1500);
    const skills = cleanString(body['skills'], 800);
    const education = Array.isArray(body['education'])
        ? body['education'].slice(0, 10).map((e) => {
            const obj = (e ?? {});
            return {
                school: cleanString(obj['school'], 120),
                degree: cleanString(obj['degree'], 120),
                period: cleanString(obj['period'], 60),
                gpa: cleanString(obj['gpa'], 30),
            };
        })
        : [];
    const experience = Array.isArray(body['experience'])
        ? body['experience'].slice(0, 15).map((e) => {
            const obj = (e ?? {});
            return {
                company: cleanString(obj['company'], 120),
                role: cleanString(obj['role'], 120),
                period: cleanString(obj['period'], 60),
                bullets: cleanString(obj['bullets'], 1500),
            };
        })
        : [];
    const resumeProjects = Array.isArray(body['projects'])
        ? body['projects'].slice(0, 15).map((p) => {
            const obj = (p ?? {});
            return {
                name: cleanString(obj['name'], 120),
                stack: cleanString(obj['stack'], 140),
                description: cleanString(obj['description'], 1000),
            };
        })
        : [];
    try {
        const saved = await db
            .insert(resumes)
            .values({
            userId,
            template,
            fullName,
            email,
            phone,
            location,
            links,
            summary,
            education,
            experience,
            projects: resumeProjects,
            skills,
        })
            .onConflictDoUpdate({
            target: resumes.userId,
            set: {
                template,
                fullName,
                email,
                phone,
                location,
                links,
                summary,
                education,
                experience,
                projects: resumeProjects,
                skills,
                updatedAt: new Date(),
            },
        })
            .returning();
        await logActivity(userId, 'Saved resume', 'Resume Builder', fullName);
        res.json({ resume: saved[0] });
    }
    catch (error) {
        console.error('Resume save failed:', error);
        res.status(500).json({ error: 'Failed to save resume.' });
    }
});
// --------------------------------------------------
// PORTFOLIO BUILDER & PUBLIC SLUG VIEW
// --------------------------------------------------
const PORTFOLIO_TEMPLATES = new Set(['editorial', 'minimal', 'showcase']);
careerRouter.get('/portfolio', requireAuth, async (req, res) => {
    const user = req.dbUser;
    try {
        const [portfolioRows, userProjects] = await Promise.all([
            db.select().from(portfolios).where(eq(portfolios.userId, user.id)).limit(1),
            db
                .select()
                .from(projects)
                .where(eq(projects.userId, user.id))
                .orderBy(desc(projects.featured), desc(projects.updatedAt)),
        ]);
        const defaultSlug = sanitizeSlug(user.fullName, `student-${user.id}`);
        const portfolio = portfolioRows[0] ?? {
            slug: `${defaultSlug}-${user.id}`,
            template: 'editorial',
            displayName: user.fullName,
            tagline: user.headline || user.targetRole || 'Computer Science Student & Builder',
            about: user.bio,
            themeColor: '#115E59',
            achievements: [],
            contactEmail: user.email,
            githubUrl: user.githubUrl,
            linkedinUrl: user.linkedinUrl,
            isPublished: true,
        };
        res.json({ portfolio, projects: userProjects });
    }
    catch (error) {
        console.error('Portfolio fetch failed:', error);
        res.status(500).json({ error: 'Failed to load portfolio.' });
    }
});
careerRouter.put('/portfolio', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const userId = user.id;
    const body = (req.body ?? {});
    const displayName = cleanString(body['displayName'], 120);
    const tagline = cleanString(body['tagline'], 180);
    const about = cleanString(body['about'], 2000);
    const rawTemplate = cleanString(body['template'], 30).toLowerCase();
    const template = PORTFOLIO_TEMPLATES.has(rawTemplate) ? rawTemplate : 'editorial';
    const themeColor = /^#[0-9A-Fa-f]{6}$/.test(String(body['themeColor'] || ''))
        ? String(body['themeColor'])
        : '#115E59';
    const achievements = cleanStringArray(body['achievements'], 20, 140);
    const contactEmail = cleanString(body['contactEmail'], 160);
    const isPublished = body['isPublished'] !== false;
    const slug = sanitizeSlug(body['slug'] || displayName || user.fullName, `student-${userId}`);
    const githubCheck = validateOptionalHttpUrl(body['githubUrl'], 'GitHub URL');
    if (githubCheck.error) {
        res.status(400).json({ error: githubCheck.error });
        return;
    }
    const linkedinCheck = validateOptionalHttpUrl(body['linkedinUrl'], 'LinkedIn URL');
    if (linkedinCheck.error) {
        res.status(400).json({ error: linkedinCheck.error });
        return;
    }
    try {
        const slugConflict = await db
            .select({ id: portfolios.id })
            .from(portfolios)
            .where(and(eq(portfolios.slug, slug), ne(portfolios.userId, userId)))
            .limit(1);
        if (slugConflict.length > 0) {
            res.status(409).json({
                error: `Portfolio URL slug "${slug}" is already claimed. Choose another handle.`,
            });
            return;
        }
        const saved = await db
            .insert(portfolios)
            .values({
            userId,
            slug,
            template,
            displayName,
            tagline,
            about,
            themeColor,
            achievements,
            contactEmail,
            githubUrl: githubCheck.value,
            linkedinUrl: linkedinCheck.value,
            isPublished,
        })
            .onConflictDoUpdate({
            target: portfolios.userId,
            set: {
                slug,
                template,
                displayName,
                tagline,
                about,
                themeColor,
                achievements,
                contactEmail,
                githubUrl: githubCheck.value,
                linkedinUrl: linkedinCheck.value,
                isPublished,
                updatedAt: new Date(),
            },
        })
            .returning();
        await logActivity(userId, 'Updated portfolio', 'Portfolio Builder', slug);
        res.json({ portfolio: saved[0] });
    }
    catch (error) {
        console.error('Portfolio save failed:', error);
        res.status(500).json({ error: 'Failed to save portfolio.' });
    }
});
careerRouter.get('/portfolio/public/:slug', async (req, res) => {
    const slug = sanitizeSlug(req.params['slug'], '');
    if (!slug) {
        res.status(400).json({ error: 'Invalid portfolio slug.' });
        return;
    }
    try {
        const rows = await db
            .select()
            .from(portfolios)
            .where(and(eq(portfolios.slug, slug), eq(portfolios.isPublished, true)))
            .limit(1);
        if (rows.length === 0) {
            res.status(404).json({ error: 'Published portfolio not found.' });
            return;
        }
        const portfolio = rows[0];
        const [ownerRows, ownerProjects] = await Promise.all([
            db
                .select({
                fullName: users.fullName,
                headline: users.headline,
                university: users.university,
                graduationYear: users.graduationYear,
                skills: users.skills,
            })
                .from(users)
                .where(eq(users.id, portfolio.userId))
                .limit(1),
            db
                .select()
                .from(projects)
                .where(eq(projects.userId, portfolio.userId))
                .orderBy(desc(projects.featured), desc(projects.updatedAt)),
        ]);
        const visibleProjects = ownerProjects.filter((p) => p.isPublic || p.featured);
        res.json({
            portfolio,
            owner: ownerRows[0] ?? null,
            projects: visibleProjects,
        });
    }
    catch (error) {
        console.error('Public portfolio lookup failed:', error);
        res.status(500).json({ error: 'Failed to load public portfolio.' });
    }
});
