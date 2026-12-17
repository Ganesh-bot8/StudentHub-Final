export type ProviderKey =
  | 'greenhouse'
  | 'lever'
  | 'adzuna_in'
  | 'github'
  | 'forem'
  | 'stackexchange'
  | 'youtube'
  | 'codeforces'
  | 'gemini'
  | 'official_india_portals';

export type ProviderCategory =
  | 'Opportunities'
  | 'Learning'
  | 'Contests'
  | 'AI';

export type ProviderAuthType = 'public' | 'optional_key' | 'api_key';

export type ProviderConfigStatus =
  | 'public_ready'
  | 'configured'
  | 'needs_api_key'
  | 'disabled';

export type OpportunityCategory =
  | 'Internship'
  | 'Fresher'
  | 'Entry-Level'
  | 'Part-Time'
  | 'Remote'
  | 'Hackathon'
  | 'Scholarship'
  | 'Apprenticeship'
  | 'Coding Contest'
  | 'Research'
  | 'Open Source'
  | 'Free Certification';

export interface NormalizedOpportunity {
  providerKey: ProviderKey;
  externalId: string;
  title: string;
  organization: string;
  category: OpportunityCategory;
  workMode: 'Remote' | 'Hybrid' | 'On-site' | 'Online';
  location: string;
  indiaEligible: boolean;
  isPaid: boolean;
  stipendOrSalary: string;
  skills: string[];
  eligibility: string;
  description: string;
  applyUrl: string;
  sourceName: string;
  sourceUrl: string;
  deadline: string;
  publishedAt: string;
  expiresAt: Date | null;
  verificationStatus: 'verified' | 'external_api' | 'pending' | 'expired';
}

export interface NormalizedLearningItem {
  id: string;
  providerKey: ProviderKey;
  providerName: string;
  title: string;
  authorOrChannel: string;
  format: 'Video' | 'Playlist' | 'Article' | 'Repository' | 'Q&A' | 'Documentation';
  topic: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'All Levels';
  url: string;
  summary: string;
  metricsLabel: string;
  publishedAt: string;
}

export interface NormalizedContestItem {
  id: string;
  providerKey: ProviderKey;
  platform: string;
  name: string;
  phase: 'BEFORE' | 'CODING' | 'FINISHED';
  type: string;
  startTimeIso: string;
  durationSeconds: number;
  url: string;
}

export interface ProviderDefinition {
  providerKey: ProviderKey;
  displayName: string;
  category: ProviderCategory;
  authType: ProviderAuthType;
  envVars: string[];
  baseUrl: string;
  rateLimitPerMinute: number;
  cacheTtlSeconds: number;
  description: string;
}

export interface ProviderStatusSnapshot {
  providerKey: ProviderKey;
  displayName: string;
  category: ProviderCategory;
  authType: ProviderAuthType;
  envVars: string[];
  enabled: boolean;
  configStatus: ProviderConfigStatus;
  missingEnvVars: string[];
  baseUrl: string;
  rateLimitPerMinute: number;
  cacheTtlSeconds: number;
  lastSyncAt: string | null;
  lastSyncStatus: string;
  lastSyncMessage: string;
  itemsSynced: number;
  description: string;
}
