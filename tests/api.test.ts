import '../src/env.ts';
import http from 'node:http';
import { inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApiApp } from '../src/app.ts';
import { closePool, db } from '../src/db/index.ts';
import {
  hackathons,
  jobListings,
  users,
} from '../src/db/schema.ts';

function extractCookieHeader(setCookies: string[]): string {
  return setCookies
    .map((raw) => raw.split(';')[0]?.trim())
    .filter(Boolean)
    .join('; ');
}

function getSetCookies(res: Response): string[] {
  const headersObj = res.headers as Headers & {
    getSetCookie?: () => string[];
  };
  if (typeof headersObj.getSetCookie === 'function') {
    return headersObj.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

describe('StudentHub API & PostgreSQL Integration', () => {
  let server: http.Server;
  let baseUrl = '';
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const emailA = `vitest_student_${suffix}@studenthub.test`;
  const emailB = `vitest_admin_${suffix}@studenthub.test`;
  const password = 'TestPassword!123';

  let cookieA = '';
  let cookieB = '';
  let userAId = 0;
  let userBId = 0;
  const createdHackathonIds: number[] = [];
  const createdJobListingIds: number[] = [];

  const originalBootstrapSecret = process.env['ADMIN_BOOTSTRAP_SECRET'];

  beforeAll(async () => {
    process.env['ADMIN_BOOTSTRAP_SECRET'] = 'vitest-bootstrap-secret-value-12345';
    const app = createApiApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to start test server');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    if (originalBootstrapSecret === undefined) {
      delete process.env['ADMIN_BOOTSTRAP_SECRET'];
    } else {
      process.env['ADMIN_BOOTSTRAP_SECRET'] = originalBootstrapSecret;
    }

    try {
      if (createdHackathonIds.length > 0) {
        await db
          .delete(hackathons)
          .where(inArray(hackathons.id, createdHackathonIds));
      }
      if (createdJobListingIds.length > 0) {
        await db
          .delete(jobListings)
          .where(inArray(jobListings.id, createdJobListingIds));
      }
      await db
        .delete(users)
        .where(inArray(users.email, [emailA.toLowerCase(), emailB.toLowerCase()]));
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await closePool();
    }
  });

  it('returns connected PostgreSQL status from /api/health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const data = (await res.json()) as { status: string; database: string };
    expect(data.status).toBe('ok');
    expect(data.database).toBe('connected');
  });

  it('registers student accounts with HttpOnly cookie and ignores client role escalation', async () => {
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Test Student A',
        email: emailA,
        password,
        role: 'admin',
      }),
    });
    expect(regA.status).toBe(201);
    const bodyA = (await regA.json()) as {
      user: { id: number; email: string; role: string };
    };
    expect(bodyA.user.role).toBe('student');
    userAId = bodyA.user.id;
    cookieA = extractCookieHeader(getSetCookies(regA));
    expect(cookieA).toContain('sh_session=');

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookieA },
    });
    expect(meRes.status).toBe(200);
    const meData = (await meRes.json()) as { user: { id: number } };
    expect(meData.user.id).toBe(userAId);
  });

  it('enforces CSRF header on cookie mutations and validates profile URLs', async () => {
    const noCsrf = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieA,
      },
      body: JSON.stringify({ fullName: 'Blocked' }),
    });
    expect(noCsrf.status).toBe(403);

    const badUrl = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        fullName: 'Test Student A',
        githubUrl: 'javascript:alert(1)',
      }),
    });
    expect(badUrl.status).toBe(400);

    const goodUpdate = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        fullName: 'Test Student A',
        university: 'Engineering Institute',
        targetRole: 'Backend Engineer',
        skills: ['TypeScript', 'PostgreSQL'],
        openToTeam: true,
        preferredTeamRole: 'Backend',
        githubUrl: 'https://github.com/test-student-a',
      }),
    });
    expect(goodUpdate.status).toBe(200);
  });

  it('revokes session token on logout and restores fresh cookie on login', async () => {
    const staleCookie = cookieA;
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        'X-Requested-With': 'StudentHub',
        Cookie: staleCookie,
      },
    });
    expect(logoutRes.status).toBe(200);

    const staleCheck = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: staleCookie },
    });
    expect(staleCheck.status).toBe(401);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailA, password }),
    });
    expect(loginRes.status).toBe(200);
    cookieA = extractCookieHeader(getSetCookies(loginRes));
    expect(cookieA).toContain('sh_session=');
  });

  it('protects admin routes and verifies bootstrap secret', async () => {
    const denied = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: cookieA },
    });
    expect(denied.status).toBe(403);

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Test Admin B',
        email: emailB,
        password,
      }),
    });
    expect(regB.status).toBe(201);
    const bodyB = (await regB.json()) as { user: { id: number } };
    userBId = bodyB.user.id;
    cookieB = extractCookieHeader(getSetCookies(regB));

    const wrongSecret = await fetch(`${baseUrl}/api/auth/admin-bootstrap`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieB,
      },
      body: JSON.stringify({ secret: 'wrong-secret' }),
    });
    expect(wrongSecret.status).toBe(403);

    const validSecret = await fetch(`${baseUrl}/api/auth/admin-bootstrap`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieB,
      },
      body: JSON.stringify({ secret: 'vitest-bootstrap-secret-value-12345' }),
    });
    expect(validSecret.status).toBe(200);
    const adminBody = (await validSecret.json()) as { user: { role: string } };
    expect(adminBody.user.role).toBe('admin');

    const overviewRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: cookieB },
    });
    expect(overviewRes.status).toBe(200);
  });

  it('supports dashboard weekly goals, roadmaps, public projects, coding, resume templates, and public portfolios', async () => {
    const goalPut = await fetch(`${baseUrl}/api/dashboard/goals`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        targetCodingProblems: 6,
        targetRoadmapSteps: 4,
        targetApplications: 3,
        focusNote: 'Backend systems sprint',
      }),
    });
    expect(goalPut.status).toBe(200);

    const dashRes = await fetch(`${baseUrl}/api/dashboard`, {
      headers: { Cookie: cookieA },
    });
    expect(dashRes.status).toBe(200);
    const dash = (await dashRes.json()) as {
      weeklyGoal: { targetCodingProblems: number; focusNote: string };
      mentorSuggestions: Array<{ label: string; prompt: string; mode: string }>;
    };
    expect(dash.weeklyGoal.targetCodingProblems).toBe(6);
    expect(dash.weeklyGoal.focusNote).toBe('Backend systems sprint');
    expect(dash.mentorSuggestions.length).toBeGreaterThan(0);

    const projRes = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        title: 'Distributed KV Store',
        description: 'Raft-inspired toy storage engine.',
        techStack: ['TypeScript', 'PostgreSQL'],
        featured: true,
        isPublic: true,
        lookingForCollaborators: true,
        collaborationNotes: 'Need frontend visualizer',
      }),
    });
    expect(projRes.status).toBe(201);

    const discoverRes = await fetch(
      `${baseUrl}/api/projects/discover?collaborators=true`
    );
    expect(discoverRes.status).toBe(200);
    const discover = (await discoverRes.json()) as {
      projects: Array<{ title: string }>;
    };
    expect(discover.projects.some((p) => p.title === 'Distributed KV Store')).toBe(
      true
    );

    const resumeRes = await fetch(`${baseUrl}/api/resume`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        template: 'technical',
        fullName: 'Test Student A',
        email: emailA,
        skills: 'TypeScript, SQL',
      }),
    });
    expect(resumeRes.status).toBe(200);
    const resumeData = (await resumeRes.json()) as {
      resume: { template: string };
    };
    expect(resumeData.resume.template).toBe('technical');

    const roadmapToggle = await fetch(`${baseUrl}/api/roadmaps/progress`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        roadmapKey: 'fullstack-web',
        stepId: 'fw-1',
        completed: true,
      }),
    });
    expect(roadmapToggle.status).toBe(200);

    const codingGet = await fetch(`${baseUrl}/api/coding`, {
      headers: { Cookie: cookieA },
    });
    expect(codingGet.status).toBe(200);
    const codingCatalog = (await codingGet.json()) as {
      problems: Array<{ id: string }>;
    };
    expect(codingCatalog.problems.length).toBeGreaterThan(0);

    const codingPost = await fetch(`${baseUrl}/api/coding/submissions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        problemId: codingCatalog.problems[0].id,
        status: 'Solved',
        language: 'javascript',
        code: 'function solve() { return true; }',
      }),
    });
    expect(codingPost.status).toBe(200);

    const slug = `student-a-${suffix.replace(/_/g, '-')}`;
    const pfRes = await fetch(`${baseUrl}/api/portfolio`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        slug,
        template: 'showcase',
        displayName: 'Test Student A',
        tagline: 'Systems & Backend Builder',
        isPublished: true,
      }),
    });
    expect(pfRes.status).toBe(200);

    const publicPf = await fetch(`${baseUrl}/api/portfolio/public/${slug}`);
    expect(publicPf.status).toBe(200);
    const publicBody = (await publicPf.json()) as {
      portfolio: { slug: string; template: string };
      projects: Array<{ title: string }>;
    };
    expect(publicBody.portfolio.slug).toBe(slug);
    expect(publicBody.portfolio.template).toBe('showcase');
    expect(publicBody.projects.some((p) => p.title === 'Distributed KV Store')).toBe(
      true
    );

    // Slug collision returns 409
    const slugConflict = await fetch(`${baseUrl}/api/portfolio`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieB,
      },
      body: JSON.stringify({
        slug,
        displayName: 'Conflict User',
      }),
    });
    expect(slugConflict.status).toBe(409);
  });

  it('persists mentor sessions and handles missing GEMINI_API_KEY without faking AI responses', async () => {
    const sessCreate = await fetch(`${baseUrl}/api/mentor/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({ title: 'DSA Planning', mode: 'dsa' }),
    });
    expect(sessCreate.status).toBe(201);
    const sessBody = (await sessCreate.json()) as {
      session: { id: number; mode: string };
    };
    expect(sessBody.session.mode).toBe('dsa');

    const sessGet = await fetch(
      `${baseUrl}/api/mentor/sessions/${sessBody.session.id}/messages`,
      { headers: { Cookie: cookieA } }
    );
    expect(sessGet.status).toBe(200);

    if (!process.env['GEMINI_API_KEY']?.trim()) {
      const msgRes = await fetch(`${baseUrl}/api/mentor/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'StudentHub',
          Cookie: cookieA,
        },
        body: JSON.stringify({
          sessionId: sessBody.session.id,
          mode: 'dsa',
          message: 'How should I practice graphs?',
        }),
      });
      expect(msgRes.status).toBe(500);
      const errBody = (await msgRes.json()) as { error: string };
      expect(errBody.error).toContain('GEMINI_API_KEY');
    }
  });

  it('handles verified job listings, hackathon verification, external registration tracking, and full team workspace lifecycle', async () => {
    // Admin publishes verified job listing
    const jobCreate = await fetch(`${baseUrl}/api/admin/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieB,
      },
      body: JSON.stringify({
        title: 'Cloud Infrastructure Intern',
        company: 'Acme Cloud',
        workMode: 'Remote',
        category: 'Internship',
        applyUrl: 'https://example.com/jobs/1',
        deadline: '2026-12-31',
      }),
    });
    expect(jobCreate.status).toBe(201);
    const createdJob = (await jobCreate.json()) as { listing: { id: number } };
    createdJobListingIds.push(createdJob.listing.id);

    const trackJob = await fetch(
      `${baseUrl}/api/jobs/listings/${createdJob.listing.id}/track`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'StudentHub',
          Cookie: cookieA,
        },
        body: JSON.stringify({ stage: 'Saved' }),
      }
    );
    expect(trackJob.status).toBe(201);

    // Student submits hackathon -> pending -> Admin verifies -> Student tracks external registration
    const hackRes = await fetch(`${baseUrl}/api/hackathons`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        title: 'Campus Systems Hack',
        organizer: 'CS Dept',
        description: 'Build resilient developer tools.',
        startDate: '2026-11-01',
        endDate: '2026-11-03',
        registrationDeadline: '2026-10-28',
        officialUrl: 'https://example.com/hack',
      }),
    });
    expect(hackRes.status).toBe(201);
    const hackBody = (await hackRes.json()) as {
      hackathon: { id: number; verificationStatus: string };
    };
    expect(hackBody.hackathon.verificationStatus).toBe('pending');
    createdHackathonIds.push(hackBody.hackathon.id);

    const verifyHack = await fetch(
      `${baseUrl}/api/admin/hackathons/${hackBody.hackathon.id}/verify`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'StudentHub',
          Cookie: cookieB,
        },
        body: JSON.stringify({ status: 'verified' }),
      }
    );
    expect(verifyHack.status).toBe(200);

    const regHack = await fetch(
      `${baseUrl}/api/hackathons/${hackBody.hackathon.id}/register`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'StudentHub',
          Cookie: cookieA,
        },
        body: JSON.stringify({
          status: 'Registered',
          externalRegistered: true,
          notes: 'Registered on official portal',
        }),
      }
    );
    expect(regHack.status).toBe(200);
    const regData = (await regHack.json()) as {
      registration: { externalRegistered: boolean };
    };
    expect(regData.registration.externalRegistered).toBe(true);

    // Team lifecycle: 12-char invite code, rotate, join, milestones, member-assigned tasks, submission snapshot, leave, delete
    const teamRes = await fetch(`${baseUrl}/api/hackathons/teams`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        name: 'Vitest Squad',
        hackathonId: hackBody.hackathon.id,
        projectTitle: 'HealthMonitor',
      }),
    });
    expect(teamRes.status).toBe(201);
    const teamData = (await teamRes.json()) as {
      team: { id: number; inviteCode: string };
    };
    expect(teamData.team.inviteCode).toHaveLength(12);

    const rotateRes = await fetch(
      `${baseUrl}/api/hackathons/teams/${teamData.team.id}/rotate-code`,
      {
        method: 'POST',
        headers: {
          'X-Requested-With': 'StudentHub',
          Cookie: cookieA,
        },
      }
    );
    expect(rotateRes.status).toBe(200);
    const rotated = (await rotateRes.json()) as {
      team: { inviteCode: string };
    };
    expect(rotated.team.inviteCode).toHaveLength(12);
    expect(rotated.team.inviteCode).not.toBe(teamData.team.inviteCode);

    // Non-member task assignment fails until userB joins
    const badTask = await fetch(
      `${baseUrl}/api/hackathons/teams/${teamData.team.id}/tasks`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'StudentHub',
          Cookie: cookieA,
        },
        body: JSON.stringify({
          title: 'Deploy API',
          assignedToUserId: userBId,
        }),
      }
    );
    expect(badTask.status).toBe(400);

    const joinRes = await fetch(`${baseUrl}/api/hackathons/teams/join`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieB,
      },
      body: JSON.stringify({ inviteCode: rotated.team.inviteCode }),
    });
    expect(joinRes.status).toBe(200);

    const goodTask = await fetch(
      `${baseUrl}/api/hackathons/teams/${teamData.team.id}/tasks`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'StudentHub',
          Cookie: cookieA,
        },
        body: JSON.stringify({
          title: 'Deploy API',
          assignedToUserId: userBId,
          priority: 'High',
        }),
      }
    );
    expect(goodTask.status).toBe(201);

    const msRes = await fetch(
      `${baseUrl}/api/hackathons/teams/${teamData.team.id}/milestones`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'StudentHub',
          Cookie: cookieA,
        },
        body: JSON.stringify({ title: 'MVP Complete', targetDate: '2026-11-02' }),
      }
    );
    expect(msRes.status).toBe(201);

    const subRes = await fetch(
      `${baseUrl}/api/hackathons/teams/${teamData.team.id}/submissions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'StudentHub',
          Cookie: cookieA,
        },
        body: JSON.stringify({
          repoUrl: 'https://github.com/example/mvp',
          demoUrl: 'https://example.com/demo',
          notes: 'Initial working submission',
          status: 'Submitted',
        }),
      }
    );
    expect(subRes.status).toBe(201);
    const subBody = (await subRes.json()) as {
      submission: { versionLabel: string };
    };
    expect(subBody.submission.versionLabel).toBe('v1');

    const leaveRes = await fetch(
      `${baseUrl}/api/hackathons/teams/${teamData.team.id}/leave`,
      {
        method: 'POST',
        headers: {
          'X-Requested-With': 'StudentHub',
          Cookie: cookieB,
        },
      }
    );
    expect(leaveRes.status).toBe(200);

    const delTeam = await fetch(
      `${baseUrl}/api/hackathons/teams/${teamData.team.id}`,
      {
        method: 'DELETE',
        headers: {
          'X-Requested-With': 'StudentHub',
          Cookie: cookieA,
        },
      }
    );
    expect(delTeam.status).toBe(200);
  });

  it('supports extended profile fields, India Opportunity Hub save/track/report, community threads, and unified planner deadlines', async () => {
    // Extended profile fields: degree, branch, currentYear, interests
    const profRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        fullName: 'Test Student A',
        degree: 'B.Tech',
        branch: 'Computer Science',
        currentYear: '3rd Year',
        interests: ['Open Source', 'Distributed Systems'],
      }),
    });
    expect(profRes.status).toBe(200);
    const profBody = (await profRes.json()) as {
      user: { degree: string; branch: string; currentYear: string; interests: string[] };
    };
    expect(profBody.user.degree).toBe('B.Tech');
    expect(profBody.user.branch).toBe('Computer Science');
    expect(profBody.user.currentYear).toBe('3rd Year');
    expect(profBody.user.interests).toEqual(['Open Source', 'Distributed Systems']);

    // India Opportunity Hub seeds verified Indian portals automatically
    const oppRes = await fetch(`${baseUrl}/api/opportunities?indiaOnly=true&verifiedOnly=true`);
    expect(oppRes.status).toBe(200);
    const oppData = (await oppRes.json()) as {
      items: Array<{ id: number; title: string; verificationStatus: string }>;
    };
    expect(oppData.items.length).toBeGreaterThan(0);
    const firstOppId = oppData.items[0].id;

    // Save with reminder note -> Track into My Pipeline -> Submit report -> Admin resolves report
    const saveOpp = await fetch(`${baseUrl}/api/opportunities/${firstOppId}/save`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        notes: 'Check AICTE documents',
        reminderDate: '2026-12-15',
      }),
    });
    expect(saveOpp.status).toBe(201);

    const trackOpp = await fetch(`${baseUrl}/api/opportunities/${firstOppId}/track`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({ stage: 'Saved' }),
    });
    expect(trackOpp.status).toBe(201);

    const reportOpp = await fetch(`${baseUrl}/api/opportunities/${firstOppId}/report`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        reason: 'Expired deadline',
        details: 'Automated vitest verification report',
      }),
    });
    expect(reportOpp.status).toBe(201);
    const reportBody = (await reportOpp.json()) as { report: { id: number } };

    // Planner aggregates deadlines including saved opportunity reminder
    const plannerRes = await fetch(`${baseUrl}/api/planner`, {
      headers: { Cookie: cookieA },
    });
    expect(plannerRes.status).toBe(200);
    const plannerData = (await plannerRes.json()) as {
      deadlines: Array<{ id: string; source: string; date: string }>;
    };
    expect(
      plannerData.deadlines.some((d) => d.id === `opp-${firstOppId}` && d.date === '2026-12-15')
    ).toBe(true);

    // Community: create post -> comment -> bookmark -> delete
    const postRes = await fetch(`${baseUrl}/api/community`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        title: 'Looking for SIH teammates in Bengaluru',
        category: 'Teammate Finder',
        body: 'Building an open-source campus placement tracker with PostgreSQL.',
        tags: ['sih', 'postgresql'],
      }),
    });
    expect(postRes.status).toBe(201);
    const postData = (await postRes.json()) as { post: { id: number } };

    const commentRes = await fetch(
      `${baseUrl}/api/community/${postData.post.id}/comments`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'StudentHub',
          Cookie: cookieB,
        },
        body: JSON.stringify({ body: 'Interested in helping with backend APIs!' }),
      }
    );
    expect(commentRes.status).toBe(201);

    const bookmarkRes = await fetch(
      `${baseUrl}/api/community/${postData.post.id}/bookmark`,
      {
        method: 'POST',
        headers: {
          'X-Requested-With': 'StudentHub',
          Cookie: cookieA,
        },
      }
    );
    expect(bookmarkRes.status).toBe(200);

    // Admin dismisses report & toggles provider & deletes test community post
    const dismissRes = await fetch(
      `${baseUrl}/api/admin/opportunity-reports/${reportBody.report.id}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'StudentHub',
          Cookie: cookieB,
        },
        body: JSON.stringify({ status: 'dismissed', deactivateOpportunity: false }),
      }
    );
    expect(dismissRes.status).toBe(200);

    const toggleProvider = await fetch(`${baseUrl}/api/admin/integrations/youtube`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'StudentHub',
        Cookie: cookieB,
      },
      body: JSON.stringify({ enabled: true }),
    });
    expect(toggleProvider.status).toBe(200);

    const delPost = await fetch(`${baseUrl}/api/community/${postData.post.id}`, {
      method: 'DELETE',
      headers: {
        'X-Requested-With': 'StudentHub',
        Cookie: cookieA,
      },
    });
    expect(delPost.status).toBe(200);
  });
});
