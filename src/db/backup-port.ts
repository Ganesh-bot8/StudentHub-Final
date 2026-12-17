/**
 * Isolated extension port for the future Backup DBMS module.
 * Existing StudentHub modules remain completely decoupled from backup storage and scheduling.
 */

export type BackupScheduleFrequency = 'hourly' | 'daily' | 'weekly';
export type BackupJobStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface BackupSnapshotMetadata {
  snapshotId: string;
  label: string;
  createdAt: string;
  tables: string[];
  rowCounts: Record<string, number>;
  checksumSha256: string;
  sizeBytes: number;
  status: BackupJobStatus;
}

export interface BackupScheduleConfig {
  id: string;
  enabled: boolean;
  frequency: BackupScheduleFrequency;
  retentionCount: number;
  nextRunAt: string;
}

export interface BackupRestoreResult {
  snapshotId: string;
  restoredTables: string[];
  restoredAt: string;
  verifiedIntegrity: boolean;
}

export interface BackupIntegrityReport {
  snapshotId: string;
  verified: boolean;
  checkedAt: string;
  mismatchTables: string[];
}

export interface BackupDbmsAdapter {
  createBackup(label?: string): Promise<BackupSnapshotMetadata>;
  listSnapshots(): Promise<BackupSnapshotMetadata[]>;
  getSnapshotHistory(limit?: number): Promise<BackupSnapshotMetadata[]>;
  restoreSnapshot(snapshotId: string): Promise<BackupRestoreResult>;
  verifyIntegrity(snapshotId: string): Promise<BackupIntegrityReport>;
  getSchedule(): Promise<BackupScheduleConfig | null>;
  updateSchedule(config: BackupScheduleConfig): Promise<BackupScheduleConfig>;
}

export const BACKUP_TABLES = [
  'users',
  'weekly_goals',
  'mentor_sessions',
  'mentor_messages',
  'roadmap_progress',
  'custom_roadmaps',
  'learning_resources',
  'resource_progress',
  'projects',
  'coding_submissions',
  'aptitude_attempts',
  'soft_skill_responses',
  'job_listings',
  'job_applications',
  'resumes',
  'portfolios',
  'hackathons',
  'saved_hackathons',
  'hackathon_registrations',
  'hackathon_teams',
  'team_members',
  'team_invitations',
  'team_milestones',
  'team_tasks',
  'team_submissions',
  'planner_events',
  'notes',
  'tasks',
  'notifications',
  'activity_logs',
  'api_providers',
  'api_sync_logs',
  'api_cache_entries',
  'opportunity_sources',
  'opportunity_records',
  'saved_opportunities',
  'opportunity_reports',
  'community_posts',
  'community_comments',
  'community_bookmarks',
] as const;
