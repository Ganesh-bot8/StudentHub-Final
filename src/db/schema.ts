import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface CustomRoadmapStep {
  id: string;
  title: string;
  summary: string;
}

export interface ResumeEducation {
  school: string;
  degree: string;
  period: string;
  gpa: string;
}

export interface ResumeExperience {
  company: string;
  role: string;
  period: string;
  bullets: string;
}

export interface ResumeProject {
  name: string;
  stack: string;
  description: string;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('student'),
  tokenVersion: integer('token_version').notNull().default(0),
  headline: text('headline').notNull().default(''),
  university: text('university').notNull().default(''),
  graduationYear: text('graduation_year').notNull().default(''),
  targetRole: text('target_role').notNull().default(''),
  bio: text('bio').notNull().default(''),
  skills: jsonb('skills').$type<string[]>().notNull().default([]),
  githubUrl: text('github_url').notNull().default(''),
  linkedinUrl: text('linkedin_url').notNull().default(''),
  portfolioUrl: text('portfolio_url').notNull().default(''),
  openToTeam: boolean('open_to_team').notNull().default(false),
  preferredTeamRole: text('preferred_team_role').notNull().default(''),
  degree: text('degree').notNull().default(''),
  branch: text('branch').notNull().default(''),
  currentYear: text('current_year').notNull().default(''),
  interests: jsonb('interests').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const weeklyGoals = pgTable(
  'weekly_goals',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    weekStart: text('week_start').notNull(),
    targetRoadmapSteps: integer('target_roadmap_steps').notNull().default(3),
    targetCodingProblems: integer('target_coding_problems').notNull().default(3),
    targetApplications: integer('target_applications').notNull().default(2),
    focusNote: text('focus_note').notNull().default(''),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('weekly_goals_user_week_uidx').on(table.userId, table.weekStart),
  ]
);

export const guestUsage = pgTable('guest_usage', {
  guestId: text('guest_id').primaryKey(),
  used: integer('used').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const mentorSessions = pgTable(
  'mentor_sessions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull().default('New Conversation'),
    mode: text('mode').notNull().default('career'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('mentor_sessions_user_idx').on(table.userId, table.updatedAt)]
);

export const mentorMessages = pgTable(
  'mentor_messages',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    sessionId: integer('session_id').references(() => mentorSessions.id, {
      onDelete: 'cascade',
    }),
    role: text('role').notNull(),
    content: text('content').notNull(),
    contextType: text('context_type').notNull().default('career'),
    hackathonId: integer('hackathon_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('mentor_messages_user_session_idx').on(
      table.userId,
      table.sessionId,
      table.createdAt
    ),
  ]
);

export const roadmapProgress = pgTable(
  'roadmap_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    roadmapKey: text('roadmap_key').notNull(),
    stepId: text('step_id').notNull(),
    completed: boolean('completed').notNull().default(false),
    notes: text('notes').notNull().default(''),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('roadmap_progress_user_step_uidx').on(
      table.userId,
      table.roadmapKey,
      table.stepId
    ),
  ]
);

export const customRoadmaps = pgTable(
  'custom_roadmaps',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    steps: jsonb('steps').$type<CustomRoadmapStep[]>().notNull().default([]),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('custom_roadmaps_user_idx').on(table.userId)]
);

export const learningResources = pgTable(
  'learning_resources',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    category: text('category').notNull(),
    resourceType: text('resource_type').notNull().default('Article'),
    url: text('url').notNull(),
    description: text('description').notNull().default(''),
    isGlobal: boolean('is_global').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('learning_resources_global_idx').on(table.isGlobal, table.userId)]
);

export const resourceProgress = pgTable(
  'resource_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    resourceId: integer('resource_id')
      .references(() => learningResources.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('saved'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('resource_progress_user_res_uidx').on(
      table.userId,
      table.resourceId
    ),
  ]
);

export const projects = pgTable(
  'projects',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    techStack: jsonb('tech_stack').$type<string[]>().notNull().default([]),
    status: text('status').notNull().default('In Progress'),
    progress: integer('progress').notNull().default(0),
    repoUrl: text('repo_url').notNull().default(''),
    demoUrl: text('demo_url').notNull().default(''),
    featured: boolean('featured').notNull().default(false),
    isPublic: boolean('is_public').notNull().default(false),
    lookingForCollaborators: boolean('looking_for_collaborators')
      .notNull()
      .default(false),
    collaborationNotes: text('collaboration_notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('projects_user_idx').on(table.userId, table.updatedAt),
    index('projects_public_idx').on(table.isPublic),
  ]
);

export const codingSubmissions = pgTable(
  'coding_submissions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    problemId: text('problem_id').notNull(),
    status: text('status').notNull().default('Attempted'),
    language: text('language').notNull().default('javascript'),
    code: text('code').notNull(),
    notes: text('notes').notNull().default(''),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('coding_submissions_user_problem_uidx').on(
      table.userId,
      table.problemId
    ),
  ]
);

export const aptitudeAttempts = pgTable(
  'aptitude_attempts',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').notNull(),
    score: integer('score').notNull(),
    total: integer('total').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('aptitude_attempts_user_idx').on(table.userId)]
);

export const softSkillResponses = pgTable(
  'soft_skill_responses',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    promptTitle: text('prompt_title').notNull(),
    situation: text('situation').notNull(),
    task: text('task').notNull(),
    action: text('action').notNull(),
    result: text('result').notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('soft_skills_user_idx').on(table.userId)]
);

export const jobListings = pgTable(
  'job_listings',
  {
    id: serial('id').primaryKey(),
    createdByUserId: integer('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    company: text('company').notNull(),
    workMode: text('work_mode').notNull().default('Remote'),
    location: text('location').notNull().default(''),
    category: text('category').notNull().default('Internship'),
    applyUrl: text('apply_url').notNull(),
    deadline: text('deadline').notNull().default(''),
    description: text('description').notNull().default(''),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('job_listings_active_idx').on(table.isActive)]
);

export const jobApplications = pgTable(
  'job_applications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    listingId: integer('listing_id').references(() => jobListings.id, {
      onDelete: 'set null',
    }),
    opportunityId: integer('opportunity_id').references(
      () => opportunityRecords.id,
      { onDelete: 'set null' }
    ),
    company: text('company').notNull(),
    role: text('role').notNull(),
    workMode: text('work_mode').notNull().default('Remote'),
    location: text('location').notNull().default(''),
    applyUrl: text('apply_url').notNull().default(''),
    stage: text('stage').notNull().default('Saved'),
    deadline: text('deadline').notNull().default(''),
    notes: text('notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('job_applications_user_idx').on(table.userId, table.updatedAt)]
);

export const resumes = pgTable('resumes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  template: text('template').notNull().default('editorial'),
  fullName: text('full_name').notNull().default(''),
  email: text('email').notNull().default(''),
  phone: text('phone').notNull().default(''),
  location: text('location').notNull().default(''),
  links: text('links').notNull().default(''),
  summary: text('summary').notNull().default(''),
  education: jsonb('education').$type<ResumeEducation[]>().notNull().default([]),
  experience: jsonb('experience').$type<ResumeExperience[]>().notNull().default([]),
  projects: jsonb('projects').$type<ResumeProject[]>().notNull().default([]),
  skills: text('skills').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const portfolios = pgTable('portfolios', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  slug: text('slug').notNull().unique(),
  template: text('template').notNull().default('editorial'),
  displayName: text('display_name').notNull().default(''),
  tagline: text('tagline').notNull().default(''),
  about: text('about').notNull().default(''),
  themeColor: text('theme_color').notNull().default('#115E59'),
  achievements: jsonb('achievements').$type<string[]>().notNull().default([]),
  contactEmail: text('contact_email').notNull().default(''),
  githubUrl: text('github_url').notNull().default(''),
  linkedinUrl: text('linkedin_url').notNull().default(''),
  isPublished: boolean('is_published').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const hackathons = pgTable(
  'hackathons',
  {
    id: serial('id').primaryKey(),
    createdByUserId: integer('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    organizer: text('organizer').notNull(),
    description: text('description').notNull(),
    mode: text('mode').notNull().default('Online'),
    location: text('location').notNull().default('Online'),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    registrationDeadline: text('registration_deadline').notNull(),
    submissionDeadline: text('submission_deadline').notNull().default(''),
    officialUrl: text('official_url').notNull(),
    tracks: jsonb('tracks').$type<string[]>().notNull().default([]),
    prizePool: text('prize_pool').notNull().default(''),
    verificationStatus: text('verification_status').notNull().default('pending'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('hackathons_status_idx').on(
      table.verificationStatus,
      table.startDate
    ),
  ]
);

export const savedHackathons = pgTable(
  'saved_hackathons',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    hackathonId: integer('hackathon_id')
      .references(() => hackathons.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('saved_hackathons_user_hack_uidx').on(
      table.userId,
      table.hackathonId
    ),
  ]
);

export const hackathonRegistrations = pgTable(
  'hackathon_registrations',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    hackathonId: integer('hackathon_id')
      .references(() => hackathons.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('Registered'),
    externalRegistered: boolean('external_registered').notNull().default(false),
    notes: text('notes').notNull().default(''),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('hackathon_regs_user_hack_uidx').on(
      table.userId,
      table.hackathonId
    ),
  ]
);

export const hackathonTeams = pgTable(
  'hackathon_teams',
  {
    id: serial('id').primaryKey(),
    hackathonId: integer('hackathon_id').references(() => hackathons.id, {
      onDelete: 'set null',
    }),
    ownerUserId: integer('owner_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    inviteCode: text('invite_code').notNull().unique(),
    lookingForRoles: text('looking_for_roles').notNull().default(''),
    projectTitle: text('project_title').notNull().default(''),
    problemStatement: text('problem_statement').notNull().default(''),
    techStack: jsonb('tech_stack').$type<string[]>().notNull().default([]),
    repoUrl: text('repo_url').notNull().default(''),
    demoUrl: text('demo_url').notNull().default(''),
    pitchDeckUrl: text('pitch_deck_url').notNull().default(''),
    submissionUrl: text('submission_url').notNull().default(''),
    submissionStatus: text('submission_status').notNull().default('Draft'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('hackathon_teams_owner_idx').on(table.ownerUserId)]
);

export const teamMembers = pgTable(
  'team_members',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .references(() => hackathonTeams.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull().default('Member'),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('team_members_team_user_uidx').on(table.teamId, table.userId),
  ]
);

export const teamInvitations = pgTable(
  'team_invitations',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .references(() => hackathonTeams.id, { onDelete: 'cascade' })
      .notNull(),
    invitedByUserId: integer('invited_by_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    invitedEmail: text('invited_email').notNull(),
    roleOffered: text('role_offered').notNull().default('Member'),
    status: text('status').notNull().default('pending'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('team_invitations_email_idx').on(table.invitedEmail, table.status),
  ]
);

export const teamMilestones = pgTable(
  'team_milestones',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .references(() => hackathonTeams.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    targetDate: text('target_date').notNull().default(''),
    status: text('status').notNull().default('Pending'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('team_milestones_team_idx').on(table.teamId)]
);

export const teamTasks = pgTable(
  'team_tasks',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .references(() => hackathonTeams.id, { onDelete: 'cascade' })
      .notNull(),
    assignedToUserId: integer('assigned_to_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    assigneeName: text('assignee_name').notNull().default('Unassigned'),
    priority: text('priority').notNull().default('Medium'),
    dueDate: text('due_date').notNull().default(''),
    status: text('status').notNull().default('Todo'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('team_tasks_team_idx').on(table.teamId)]
);

export const teamSubmissions = pgTable(
  'team_submissions',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .references(() => hackathonTeams.id, { onDelete: 'cascade' })
      .notNull(),
    submittedByUserId: integer('submitted_by_user_id').references(
      () => users.id,
      { onDelete: 'set null' }
    ),
    versionLabel: text('version_label').notNull(),
    repoUrl: text('repo_url').notNull().default(''),
    demoUrl: text('demo_url').notNull().default(''),
    pitchDeckUrl: text('pitch_deck_url').notNull().default(''),
    submissionUrl: text('submission_url').notNull().default(''),
    notes: text('notes').notNull().default(''),
    status: text('status').notNull().default('Submitted'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('team_submissions_team_idx').on(table.teamId, table.createdAt)]
);

export const plannerEvents = pgTable(
  'planner_events',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    category: text('category').notNull().default('Study'),
    eventDate: text('event_date').notNull(),
    timeSlot: text('time_slot').notNull().default(''),
    priority: text('priority').notNull().default('Medium'),
    completed: boolean('completed').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('planner_user_date_idx').on(table.userId, table.eventDate)]
);

export const notes = pgTable(
  'notes',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    subject: text('subject').notNull().default('General'),
    content: text('content').notNull(),
    pinned: boolean('pinned').notNull().default(false),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('notes_user_idx').on(table.userId, table.updatedAt)]
);

export const tasks = pgTable(
  'tasks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    dueDate: text('due_date').notNull().default(''),
    priority: text('priority').notNull().default('Medium'),
    completed: boolean('completed').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('tasks_user_idx').on(table.userId, table.completed)]
);

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    category: text('category').notNull().default('system'),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('notifications_user_read_idx').on(table.userId, table.isRead)]
);

export const activityLogs = pgTable(
  'activity_logs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    action: text('action').notNull(),
    module: text('module').notNull(),
    details: text('details').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('activity_logs_user_idx').on(table.userId, table.createdAt)]
);

// --------------------------------------------------
// CENTRALIZED API INTEGRATION & SYNC TABLES
// --------------------------------------------------

export const apiProviders = pgTable('api_providers', {
  id: serial('id').primaryKey(),
  providerKey: text('provider_key').notNull().unique(),
  displayName: text('display_name').notNull(),
  category: text('category').notNull(),
  authType: text('auth_type').notNull().default('public'),
  envVars: jsonb('env_vars').$type<string[]>().notNull().default([]),
  enabled: boolean('enabled').notNull().default(true),
  baseUrl: text('base_url').notNull(),
  rateLimitPerMinute: integer('rate_limit_per_minute').notNull().default(30),
  cacheTtlSeconds: integer('cache_ttl_seconds').notNull().default(900),
  lastSyncAt: timestamp('last_sync_at'),
  lastSyncStatus: text('last_sync_status').notNull().default('idle'),
  lastSyncMessage: text('last_sync_message').notNull().default(''),
  itemsSynced: integer('items_synced').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const apiSyncLogs = pgTable(
  'api_sync_logs',
  {
    id: serial('id').primaryKey(),
    providerKey: text('provider_key').notNull(),
    status: text('status').notNull(),
    itemsFetched: integer('items_fetched').notNull().default(0),
    itemsUpserted: integer('items_upserted').notNull().default(0),
    durationMs: integer('duration_ms').notNull().default(0),
    errorMessage: text('error_message').notNull().default(''),
    triggeredBy: text('triggered_by').notNull().default('system'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('api_sync_logs_provider_idx').on(table.providerKey, table.createdAt)]
);

export const apiCacheEntries = pgTable(
  'api_cache_entries',
  {
    cacheKey: text('cache_key').primaryKey(),
    providerKey: text('provider_key').notNull(),
    payload: jsonb('payload').$type<unknown>().notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('api_cache_provider_idx').on(table.providerKey, table.expiresAt)]
);

// --------------------------------------------------
// INDIA OPPORTUNITY HUB TABLES
// --------------------------------------------------

export const opportunitySources = pgTable('opportunity_sources', {
  id: serial('id').primaryKey(),
  providerKey: text('provider_key').notNull(),
  sourceKey: text('source_key').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  endpointOrToken: text('endpoint_or_token').notNull(),
  countryScope: text('country_scope').notNull().default('India'),
  enabled: boolean('enabled').notNull().default(true),
  verified: boolean('verified').notNull().default(true),
  lastFetchedAt: timestamp('last_fetched_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const opportunityRecords = pgTable(
  'opportunity_records',
  {
    id: serial('id').primaryKey(),
    providerKey: text('provider_key').notNull(),
    externalId: text('external_id').notNull(),
    title: text('title').notNull(),
    organization: text('organization').notNull(),
    category: text('category').notNull(),
    workMode: text('work_mode').notNull().default('Remote'),
    location: text('location').notNull().default('India'),
    indiaEligible: boolean('india_eligible').notNull().default(true),
    isPaid: boolean('is_paid').notNull().default(true),
    stipendOrSalary: text('stipend_or_salary').notNull().default(''),
    skills: jsonb('skills').$type<string[]>().notNull().default([]),
    eligibility: text('eligibility').notNull().default(''),
    description: text('description').notNull().default(''),
    applyUrl: text('apply_url').notNull(),
    sourceName: text('source_name').notNull(),
    sourceUrl: text('source_url').notNull().default(''),
    deadline: text('deadline').notNull().default(''),
    publishedAt: text('published_at').notNull().default(''),
    expiresAt: timestamp('expires_at'),
    verificationStatus: text('verification_status').notNull().default('verified'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('opportunity_records_provider_ext_uidx').on(
      table.providerKey,
      table.externalId
    ),
    index('opportunity_records_cat_idx').on(table.category, table.isActive),
    index('opportunity_records_india_idx').on(table.indiaEligible, table.isActive),
  ]
);

export const savedOpportunities = pgTable(
  'saved_opportunities',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    opportunityId: integer('opportunity_id')
      .references(() => opportunityRecords.id, { onDelete: 'cascade' })
      .notNull(),
    notes: text('notes').notNull().default(''),
    reminderDate: text('reminder_date').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('saved_opportunities_user_opp_uidx').on(
      table.userId,
      table.opportunityId
    ),
  ]
);

export const opportunityReports = pgTable(
  'opportunity_reports',
  {
    id: serial('id').primaryKey(),
    opportunityId: integer('opportunity_id')
      .references(() => opportunityRecords.id, { onDelete: 'cascade' })
      .notNull(),
    reportedByUserId: integer('reported_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    reason: text('reason').notNull(),
    details: text('details').notNull().default(''),
    status: text('status').notNull().default('open'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('opportunity_reports_status_idx').on(table.status)]
);

// --------------------------------------------------
// STUDENT COMMUNITY TABLES
// --------------------------------------------------

export const communityPosts = pgTable(
  'community_posts',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    category: text('category').notNull().default('Discussion'),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    body: text('body').notNull(),
    linkUrl: text('link_url').notNull().default(''),
    projectId: integer('project_id').references(() => projects.id, {
      onDelete: 'set null',
    }),
    isPinned: boolean('is_pinned').notNull().default(false),
    moderationStatus: text('moderation_status').notNull().default('active'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('community_posts_status_idx').on(table.moderationStatus, table.createdAt),
    index('community_posts_user_idx').on(table.userId),
  ]
);

export const communityComments = pgTable(
  'community_comments',
  {
    id: serial('id').primaryKey(),
    postId: integer('post_id')
      .references(() => communityPosts.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    body: text('body').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('community_comments_post_idx').on(table.postId, table.createdAt)]
);

export const communityBookmarks = pgTable(
  'community_bookmarks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    postId: integer('post_id')
      .references(() => communityPosts.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('community_bookmarks_user_post_uidx').on(table.userId, table.postId),
  ]
);
