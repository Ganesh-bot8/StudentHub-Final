# StudentHub

**Learn. Build. Grow. Get Hired.**

StudentHub is a full-stack career, learning, and engineering workspace tailored for Indian college and engineering students.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS 4
- **Backend:** Node.js, Express 4 (`server.ts` / `src/app.ts`)
- **Database & ORM:** PostgreSQL + Drizzle ORM (`src/db/schema.ts`, `drizzle/`)
- **Authentication:** Cookie-backed sessions (`HttpOnly`, `SameSite=Lax`) + optional Firebase Auth Google Sign-In
- **AI Coaching:** Google Gemini (`@google/genai`) server-side in `src/routes/mentor.ts`
- **External API Hub:** Centralized integration layer in `src/integrations/` with TTL caching, retries, rate limits, and graceful degradation

## Key Modules

1. **Dashboard** — Weekly learning targets, roadmap breakdown, matched India Opportunity Hub recommendations, and unified deadlines.
2. **India Opportunity Hub & Application Pipeline** — Verified Indian portals (NSP, NAPS, AICTE, NCS, SWAYAM/NPTEL, SIH, IAS Summer Research, Skill India Digital) + Greenhouse, Lever, GitHub Open Source, Codeforces, and optional Adzuna India feeds, with 1-click bookmarking, reminders, reporting, and stage tracking.
3. **Learning Roadmaps & Learning Hub** — Structured discipline roadmaps, custom milestone builders, curated technical docs (including freeCodeCamp, W3Schools, Oracle Dev.java), and live multi-provider resource search (DEV/Forem, GitHub Repos, Stack Overflow Q&A, optional YouTube).
4. **Coding Practice & Live Contests** — Timeout-guarded Web Worker JavaScript DSA runner + live Codeforces contest schedule.
5. **Project Hub, Hackathon Hub & Teams** — Public project collaboration, verified hackathons, 12-character team invite codes, milestones, and submission snapshots.
6. **Student Community** — Threaded discussions, project feedback, peer-review requests, and bookmarks.
7. **Resume & Public Portfolio Studios** — Multi-template ATS resume builder and shareable public portfolio pages.
8. **Student Planner, Notes & Tasks, Notifications, AI Mentor & Admin Console** — Unified deadline feed, study notes, API connector sync management, and content moderation.

## Optional API Keys (₹0 Free Setup)

StudentHub boots and works out of the box using PostgreSQL, public zero-key APIs (Greenhouse, Lever, GitHub, DEV/Forem, Stack Exchange, Codeforces), and verified official Indian portal links. Optional keys unlock extra capabilities:

| Variable | Purpose | Required? |
| --- | --- | --- |
| `GEMINI_API_KEY` | Enables AI Career Mentor coaching | Optional (returns `503`/`500` config notice if unset) |
| `YOUTUBE_API_KEY` | Enables live YouTube tutorial/playlist search in Learning Hub | Optional |
| `ADZUNA_APP_ID` / `ADZUNA_APP_KEY` | Enables Adzuna India internship/fresher search | Optional |
| `GITHUB_TOKEN` | Raises GitHub API rate limit | Optional |
| `FOREM_API_KEY` | Optional DEV/Forem API key | Optional |
| `STACKEXCHANGE_KEY` | Raises Stack Exchange API quota | Optional |
| `ADMIN_BOOTSTRAP_SECRET` | Allows verified server-side admin role elevation | Optional |

See `.env.example` for all environment variables.

## Local Development & Verification

```bash
npm install
npm test
npm run lint
npm run build
npm run dev
```

## Production Deployment (Render)

Configured in `render.yaml`:
- Build command: `npm install && npm run build`
- Start command: `npm run start` (`node dist-server/server.js`)
