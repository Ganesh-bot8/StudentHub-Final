import { Router } from 'express';
import { and, desc, eq, gte, ilike, or } from 'drizzle-orm';
import { db } from "../db/index.js";
import { activityLogs, aptitudeAttempts, codingSubmissions, communityPosts, hackathonRegistrations, hackathons, jobApplications, learningResources, notes, notifications, opportunityRecords, plannerEvents, projects, resumes, roadmapProgress, savedHackathons, savedOpportunities, tasks, weeklyGoals, } from "../db/schema.js";
import { BUILTIN_ROADMAPS } from "../data/catalog.js";
import { ensureProvidersAndSourcesSeeded } from "../integrations/registry.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { logActivity } from "../services/activity.js";
import { cleanString } from "../services/validation.js";
export const dashboardRouter = Router();
function getCurrentWeekStartIso() {
    const now = new Date();
    const day = now.getUTCDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffToMonday));
    return monday.toISOString().slice(0, 10);
}
dashboardRouter.get('/dashboard', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const userId = user.id;
    const weekStart = getCurrentWeekStartIso();
    const weekStartDate = new Date(`${weekStart}T00:00:00.000Z`);
    try {
        await ensureProvidersAndSourcesSeeded();
        const [userRoadmaps, userProjects, userCoding, userJobs, userPlanner, userTasks, userNotes, userSavedHacks, userRegs, userAptitude, recentActivity, unreadNotifs, userGoals, userResumes, verifiedHackathons, activeOpportunities, userSavedOpps,] = await Promise.all([
            db
                .select()
                .from(roadmapProgress)
                .where(eq(roadmapProgress.userId, userId))
                .orderBy(desc(roadmapProgress.updatedAt)),
            db
                .select()
                .from(projects)
                .where(eq(projects.userId, userId))
                .orderBy(desc(projects.updatedAt)),
            db.select().from(codingSubmissions).where(eq(codingSubmissions.userId, userId)),
            db.select().from(jobApplications).where(eq(jobApplications.userId, userId)),
            db.select().from(plannerEvents).where(eq(plannerEvents.userId, userId)),
            db
                .select()
                .from(tasks)
                .where(eq(tasks.userId, userId))
                .orderBy(desc(tasks.createdAt)),
            db.select().from(notes).where(eq(notes.userId, userId)),
            db.select().from(savedHackathons).where(eq(savedHackathons.userId, userId)),
            db
                .select()
                .from(hackathonRegistrations)
                .where(eq(hackathonRegistrations.userId, userId)),
            db.select().from(aptitudeAttempts).where(eq(aptitudeAttempts.userId, userId)),
            db
                .select()
                .from(activityLogs)
                .where(eq(activityLogs.userId, userId))
                .orderBy(desc(activityLogs.createdAt))
                .limit(12),
            db
                .select()
                .from(notifications)
                .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false))),
            db
                .select()
                .from(weeklyGoals)
                .where(and(eq(weeklyGoals.userId, userId), eq(weeklyGoals.weekStart, weekStart)))
                .limit(1),
            db
                .select({ id: resumes.id })
                .from(resumes)
                .where(eq(resumes.userId, userId))
                .limit(1),
            db
                .select()
                .from(hackathons)
                .where(eq(hackathons.verificationStatus, 'verified'))
                .orderBy(hackathons.startDate)
                .limit(6),
            db
                .select()
                .from(opportunityRecords)
                .where(eq(opportunityRecords.isActive, true))
                .orderBy(desc(opportunityRecords.updatedAt))
                .limit(24),
            db
                .select({
                opportunityId: savedOpportunities.opportunityId,
                reminderDate: savedOpportunities.reminderDate,
                title: opportunityRecords.title,
                organization: opportunityRecords.organization,
                deadline: opportunityRecords.deadline,
            })
                .from(savedOpportunities)
                .innerJoin(opportunityRecords, eq(savedOpportunities.opportunityId, opportunityRecords.id))
                .where(eq(savedOpportunities.userId, userId)),
        ]);
        const totalRoadmapSteps = BUILTIN_ROADMAPS.reduce((sum, rm) => sum + rm.steps.length, 0);
        const completedRoadmapSteps = userRoadmaps.filter((r) => r.completed).length;
        const overallProgressPct = totalRoadmapSteps > 0
            ? Math.round((completedRoadmapSteps / totalRoadmapSteps) * 100)
            : 0;
        const roadmapBreakdown = BUILTIN_ROADMAPS.map((rm) => {
            const doneCount = userRoadmaps.filter((r) => r.roadmapKey === rm.key && r.completed).length;
            return {
                key: rm.key,
                title: rm.title,
                completed: doneCount,
                total: rm.steps.length,
                percentage: rm.steps.length > 0 ? Math.round((doneCount / rm.steps.length) * 100) : 0,
            };
        });
        // Determine Continue Learning target roadmap
        const latestProgressKey = userRoadmaps[0]?.roadmapKey;
        const roleHint = user.targetRole.toLowerCase();
        const roleMatchedRoadmap = BUILTIN_ROADMAPS.find((rm) => {
            if (roleHint.includes('ai') || roleHint.includes('ml') || roleHint.includes('data')) {
                return rm.key === 'ai-ml';
            }
            if (roleHint.includes('backend') || roleHint.includes('cloud')) {
                return rm.key === 'python-backend';
            }
            if (roleHint.includes('dsa') || roleHint.includes('algorithm')) {
                return rm.key === 'dsa-interviews';
            }
            return false;
        });
        const activeRoadmap = BUILTIN_ROADMAPS.find((rm) => rm.key === latestProgressKey) ??
            roleMatchedRoadmap ??
            BUILTIN_ROADMAPS[0];
        const completedSet = new Set(userRoadmaps
            .filter((r) => r.roadmapKey === activeRoadmap.key && r.completed)
            .map((r) => r.stepId));
        const nextStep = activeRoadmap.steps.find((s) => !completedSet.has(s.id)) ?? null;
        const continueLearning = {
            roadmapKey: activeRoadmap.key,
            roadmapTitle: activeRoadmap.title,
            category: activeRoadmap.category,
            completedSteps: completedSet.size,
            totalSteps: activeRoadmap.steps.length,
            nextStep: nextStep
                ? { id: nextStep.id, title: nextStep.title, summary: nextStep.summary }
                : null,
        };
        const solvedCodingCount = userCoding.filter((c) => c.status === 'Solved').length;
        const completedProjectsCount = userProjects.filter((p) => p.status === 'Completed').length;
        const upcomingEvents = userPlanner
            .filter((e) => !e.completed)
            .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
            .slice(0, 5);
        const openTasks = userTasks.filter((t) => !t.completed);
        const jobStages = {
            Saved: 0,
            Applied: 0,
            Assessment: 0,
            Interview: 0,
            Offer: 0,
            Rejected: 0,
        };
        for (const j of userJobs) {
            jobStages[j.stage] = (jobStages[j.stage] || 0) + 1;
        }
        const upcomingJobDeadlines = userJobs
            .filter((j) => Boolean(j.deadline) && j.stage !== 'Rejected' && j.stage !== 'Offer')
            .sort((a, b) => a.deadline.localeCompare(b.deadline))
            .slice(0, 4);
        const weeklyGoal = userGoals[0] ?? {
            weekStart,
            targetRoadmapSteps: 3,
            targetCodingProblems: 3,
            targetApplications: 2,
            focusNote: '',
        };
        const weeklyProgress = {
            roadmapStepsThisWeek: userRoadmaps.filter((r) => r.completed && r.updatedAt >= weekStartDate).length,
            codingSolvedThisWeek: userCoding.filter((c) => c.status === 'Solved' && c.updatedAt >= weekStartDate).length,
            applicationsThisWeek: userJobs.filter((j) => j.createdAt >= weekStartDate).length,
        };
        const onboardingChecklist = [
            {
                key: 'profile',
                label: 'Set target role & core skills in Profile',
                done: Boolean(user.targetRole && user.skills.length > 0),
                route: 'profile',
            },
            {
                key: 'roadmap',
                label: 'Complete your first roadmap milestone',
                done: completedRoadmapSteps > 0,
                route: 'roadmaps',
            },
            {
                key: 'project',
                label: 'Log an engineering project in Project Hub',
                done: userProjects.length > 0,
                route: 'projects',
            },
            {
                key: 'coding',
                label: 'Practice a DSA challenge in Coding Lab',
                done: userCoding.length > 0,
                route: 'coding',
            },
            {
                key: 'resume',
                label: 'Draft your ATS resume in Resume Studio',
                done: userResumes.length > 0,
                route: 'resume',
            },
        ];
        const mentorSuggestions = [
            nextStep
                ? {
                    label: `Study plan for "${nextStep.title}"`,
                    prompt: `Break down "${nextStep.title}" from the ${activeRoadmap.title} roadmap into a 3-day study plan with practice exercises.`,
                    mode: 'career',
                }
                : {
                    label: `Next milestone after ${activeRoadmap.title}`,
                    prompt: `I completed ${activeRoadmap.title}. Suggest concrete intermediate projects and interview topics next.`,
                    mode: 'career',
                },
            userProjects[0]
                ? {
                    label: `Resume bullets for "${userProjects[0].title}"`,
                    prompt: `Write 3 concise, high-impact ATS resume bullet points for my project "${userProjects[0].title}" using stack: ${userProjects[0].techStack.join(', ') || 'full-stack web'}.`,
                    mode: 'resume',
                }
                : {
                    label: 'Pick a portfolio capstone idea',
                    prompt: `Suggest 2 realistic portfolio project ideas tailored for ${user.targetRole || 'a software engineering student'} that solve real problems.`,
                    mode: 'career',
                },
            {
                label: 'Mock technical interview drill',
                prompt: `Ask me one medium-level DSA or system design question relevant to ${user.targetRole || 'Software Engineer'} and guide me step-by-step.`,
                mode: 'interview',
            },
        ];
        const regByHackId = new Map(userRegs.map((r) => [r.hackathonId, r]));
        const upcomingHackathons = verifiedHackathons.slice(0, 4).map((h) => ({
            ...h,
            registration: regByHackId.get(h.id) ?? null,
        }));
        const userKeywords = [
            ...user.skills,
            ...(user.interests || []),
            user.targetRole,
            user.branch,
        ]
            .join(' ')
            .toLowerCase()
            .split(/\W+/)
            .filter((w) => w.length >= 2);
        const recommendedOpportunities = [...activeOpportunities]
            .map((opp) => {
            const hay = `${opp.title} ${opp.category} ${opp.description} ${(opp.skills || []).join(' ')}`.toLowerCase();
            let score = opp.verificationStatus === 'verified' ? 1 : 0;
            for (const kw of userKeywords) {
                if (hay.includes(kw))
                    score += 2;
            }
            return { opp, score };
        })
            .sort((a, b) => b.score - a.score)
            .slice(0, 4)
            .map((x) => x.opp);
        const unifiedDeadlines = [
            ...upcomingJobDeadlines.map((j) => ({
                id: `app-${j.id}`,
                title: `${j.role} · ${j.company}`,
                type: `Application (${j.stage})`,
                date: j.deadline,
                route: 'jobs',
            })),
            ...upcomingEvents.map((ev) => ({
                id: `plan-${ev.id}`,
                title: ev.title,
                type: ev.category,
                date: ev.eventDate,
                route: 'planner',
            })),
            ...userSavedOpps
                .filter((o) => Boolean(o.reminderDate || o.deadline))
                .map((o) => ({
                id: `opp-${o.opportunityId}`,
                title: `${o.title} · ${o.organization}`,
                type: 'Saved Opportunity',
                date: o.reminderDate || o.deadline,
                route: 'jobs',
            })),
        ]
            .filter((d) => Boolean(d.date))
            .sort((a, b) => a.date.localeCompare(b.date))
            .slice(0, 6);
        res.json({
            metrics: {
                overallProgressPct,
                completedRoadmapSteps,
                totalRoadmapSteps,
                solvedCodingCount,
                totalProjectsCount: userProjects.length,
                completedProjectsCount,
                jobApplicationsCount: userJobs.length,
                savedHackathonsCount: userSavedHacks.length,
                registeredHackathonsCount: userRegs.length,
                openTasksCount: openTasks.length,
                notesCount: userNotes.length,
                aptitudeAttemptsCount: userAptitude.length,
                unreadNotificationsCount: unreadNotifs.length,
                savedOpportunitiesCount: userSavedOpps.length,
            },
            weeklyGoal,
            weeklyProgress,
            continueLearning,
            onboardingChecklist,
            mentorSuggestions,
            roadmapBreakdown,
            recentProjects: userProjects.slice(0, 4),
            upcomingEvents,
            upcomingHackathons,
            upcomingJobDeadlines,
            unifiedDeadlines,
            recommendedOpportunities,
            openTasks: openTasks.slice(0, 5),
            jobStages,
            recentActivity,
        });
    }
    catch (error) {
        console.error('Dashboard fetch failed:', error);
        res.status(500).json({ error: 'Failed to load dashboard data.' });
    }
});
dashboardRouter.put('/dashboard/goals', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const weekStart = getCurrentWeekStartIso();
    const body = (req.body ?? {});
    const targetRoadmapSteps = Math.max(1, Math.min(30, Number(body['targetRoadmapSteps']) || 3));
    const targetCodingProblems = Math.max(1, Math.min(30, Number(body['targetCodingProblems']) || 3));
    const targetApplications = Math.max(1, Math.min(30, Number(body['targetApplications']) || 2));
    const focusNote = cleanString(body['focusNote'], 240);
    try {
        const saved = await db
            .insert(weeklyGoals)
            .values({
            userId,
            weekStart,
            targetRoadmapSteps,
            targetCodingProblems,
            targetApplications,
            focusNote,
        })
            .onConflictDoUpdate({
            target: [weeklyGoals.userId, weeklyGoals.weekStart],
            set: {
                targetRoadmapSteps,
                targetCodingProblems,
                targetApplications,
                focusNote,
                updatedAt: new Date(),
            },
        })
            .returning();
        await logActivity(userId, 'Updated weekly learning goals', 'Dashboard', weekStart);
        res.json({ goal: saved[0] });
    }
    catch (error) {
        console.error('Weekly goal save failed:', error);
        res.status(500).json({ error: 'Failed to save weekly goals.' });
    }
});
dashboardRouter.get('/search', optionalAuth, async (req, res) => {
    const q = cleanString(req.query['q'], 80).toLowerCase();
    if (!q) {
        res.json({ results: [] });
        return;
    }
    try {
        const results = [];
        for (const rm of BUILTIN_ROADMAPS) {
            if (rm.title.toLowerCase().includes(q) ||
                rm.summary.toLowerCase().includes(q)) {
                results.push({
                    id: `rm-${rm.key}`,
                    title: rm.title,
                    module: 'Learning Roadmaps',
                    subtitle: rm.category,
                    route: 'roadmaps',
                });
            }
        }
        const pattern = `%${q}%`;
        const matchedResources = await db
            .select()
            .from(learningResources)
            .where(and(eq(learningResources.isGlobal, true), or(ilike(learningResources.title, pattern), ilike(learningResources.category, pattern))))
            .limit(5);
        for (const r of matchedResources) {
            results.push({
                id: `res-${r.id}`,
                title: r.title,
                module: 'Learning Resources',
                subtitle: `${r.category} · ${r.resourceType}`,
                route: 'resources',
            });
        }
        const matchedHacks = await db
            .select()
            .from(hackathons)
            .where(and(eq(hackathons.verificationStatus, 'verified'), or(ilike(hackathons.title, pattern), ilike(hackathons.organizer, pattern))))
            .limit(5);
        for (const h of matchedHacks) {
            results.push({
                id: `hack-${h.id}`,
                title: h.title,
                module: 'Hackathon Hub',
                subtitle: `${h.organizer} · ${h.mode}`,
                route: 'hackathons',
            });
        }
        const [matchedOpps, matchedPosts] = await Promise.all([
            db
                .select()
                .from(opportunityRecords)
                .where(and(eq(opportunityRecords.isActive, true), or(ilike(opportunityRecords.title, pattern), ilike(opportunityRecords.organization, pattern), ilike(opportunityRecords.category, pattern))))
                .limit(4),
            db
                .select()
                .from(communityPosts)
                .where(and(eq(communityPosts.moderationStatus, 'active'), ilike(communityPosts.title, pattern)))
                .limit(4),
        ]);
        for (const o of matchedOpps) {
            results.push({
                id: `opp-${o.id}`,
                title: o.title,
                module: 'Opportunity Hub',
                subtitle: `${o.organization} · ${o.category}`,
                route: 'jobs',
            });
        }
        for (const p of matchedPosts) {
            results.push({
                id: `comm-${p.id}`,
                title: p.title,
                module: 'Community',
                subtitle: p.category,
                route: 'community',
            });
        }
        if (req.dbUser) {
            const uid = req.dbUser.id;
            const [userProjects, userNotes, userJobs] = await Promise.all([
                db
                    .select()
                    .from(projects)
                    .where(and(eq(projects.userId, uid), ilike(projects.title, pattern)))
                    .limit(4),
                db
                    .select()
                    .from(notes)
                    .where(and(eq(notes.userId, uid), ilike(notes.title, pattern)))
                    .limit(4),
                db
                    .select()
                    .from(jobApplications)
                    .where(and(eq(jobApplications.userId, uid), or(ilike(jobApplications.company, pattern), ilike(jobApplications.role, pattern))))
                    .limit(4),
            ]);
            for (const p of userProjects) {
                results.push({
                    id: `proj-${p.id}`,
                    title: p.title,
                    module: 'Project Hub',
                    subtitle: p.status,
                    route: 'projects',
                });
            }
            for (const n of userNotes) {
                results.push({
                    id: `note-${n.id}`,
                    title: n.title,
                    module: 'Notes & Tasks',
                    subtitle: n.subject,
                    route: 'notes',
                });
            }
            for (const j of userJobs) {
                results.push({
                    id: `job-${j.id}`,
                    title: `${j.role} at ${j.company}`,
                    module: 'Internships & Jobs',
                    subtitle: j.stage,
                    route: 'jobs',
                });
            }
        }
        res.json({ results: results.slice(0, 15) });
    }
    catch (error) {
        console.error('Search error:', error);
        res.status(500).json({ error: 'Search failed.' });
    }
});
// Keep gte referenced if needed in future filters; avoid unused import lint
void gte;
