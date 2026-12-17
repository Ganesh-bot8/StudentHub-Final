export type ModuleKey =
  | 'dashboard'
  | 'profile'
  | 'mentor'
  | 'roadmaps'
  | 'resources'
  | 'projects'
  | 'coding'
  | 'prep'
  | 'jobs'
  | 'resume'
  | 'portfolio'
  | 'hackathons'
  | 'teams'
  | 'community'
  | 'planner'
  | 'notes'
  | 'notifications'
  | 'admin';

export interface UserProfile {
  id: number;
  uid: string;
  fullName: string;
  email: string;
  role: 'student' | 'admin' | string;
  headline: string;
  university: string;
  graduationYear: string;
  targetRole: string;
  bio: string;
  skills: string[];
  githubUrl: string;
  linkedinUrl: string;
  portfolioUrl: string;
  openToTeam: boolean;
  preferredTeamRole: string;
  degree: string;
  branch: string;
  currentYear: string;
  interests: string[];
  createdAt?: string;
}

export interface SearchHit {
  id: string;
  title: string;
  module: string;
  subtitle: string;
  route: ModuleKey;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  category: string;
  isRead: boolean;
  createdAt: string;
}

export interface MentorPromptIntent {
  prompt: string;
  mode?: 'career' | 'dsa' | 'resume' | 'interview' | 'hackathon';
  nonce: number;
}
