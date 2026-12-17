import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  Code2,
  FileText,
  FolderKanban,
  Globe,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  MessagesSquare,
  MessageSquareText,
  Search,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from './lib/api.ts';
import { auth, signOutFirebase } from './lib/firebase.ts';
import type {
  MentorPromptIntent,
  ModuleKey,
  NotificationItem,
  SearchHit,
  UserProfile,
} from './types.ts';
import { PrimaryButton, SecondaryButton } from './components/ui.tsx';
import { AuthModal } from './views/AuthModal.tsx';
import { DashboardView } from './views/DashboardView.tsx';
import { ProfileView } from './views/ProfileView.tsx';
import { MentorView } from './views/MentorView.tsx';
import { RoadmapsView } from './views/RoadmapsView.tsx';
import { ResourcesView } from './views/ResourcesView.tsx';
import { ProjectsView } from './views/ProjectsView.tsx';
import { CodingView } from './views/CodingView.tsx';
import { PrepView } from './views/PrepView.tsx';
import { JobsView } from './views/JobsView.tsx';
import { ResumeView } from './views/ResumeView.tsx';
import { PortfolioView } from './views/PortfolioView.tsx';
import { PublicPortfolioView } from './views/PublicPortfolioView.tsx';
import { HackathonsView } from './views/HackathonsView.tsx';
import { TeamsWorkspaceView } from './views/TeamsWorkspaceView.tsx';
import { PlannerView } from './views/PlannerView.tsx';
import { NotesTasksView } from './views/NotesTasksView.tsx';
import { NotificationsView } from './views/NotificationsView.tsx';
import { AdminView } from './views/AdminView.tsx';
import { CommunityView } from './views/CommunityView.tsx';

interface NavGroup {
  label: string;
  items: Array<{
    key: ModuleKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    adminOnly?: boolean;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'WORKSPACE',
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { key: 'mentor', label: 'AI Career Mentor', icon: Sparkles },
      { key: 'planner', label: 'Student Planner', icon: Calendar },
      { key: 'notes', label: 'Notes & Tasks', icon: StickyNote },
    ],
  },
  {
    label: 'LEARNING & PRACTICE',
    items: [
      { key: 'roadmaps', label: 'Learning Roadmaps', icon: MapIcon },
      { key: 'resources', label: 'Learning Resources', icon: BookOpen },
      { key: 'projects', label: 'Project Hub', icon: FolderKanban },
      { key: 'coding', label: 'Coding Practice', icon: Code2 },
      { key: 'prep', label: 'Aptitude & Soft Skills', icon: Award },
    ],
  },
  {
    label: 'CAREER TOOLS',
    items: [
      { key: 'jobs', label: 'Opportunities & Jobs', icon: Briefcase },
      { key: 'resume', label: 'Resume Builder', icon: FileText },
      { key: 'portfolio', label: 'Portfolio Builder', icon: Globe },
    ],
  },
  {
    label: 'HACKATHONS & PEERS',
    items: [
      { key: 'hackathons', label: 'Hackathon Hub', icon: Trophy },
      { key: 'teams', label: 'Teams & Workspace', icon: Users },
      { key: 'community', label: 'Student Community', icon: MessagesSquare },
    ],
  },
  {
    label: 'ACCOUNT',
    items: [
      { key: 'notifications', label: 'Notifications', icon: Bell },
      { key: 'profile', label: 'Student Profile', icon: User },
      {
        key: 'admin',
        label: 'Admin Dashboard',
        icon: ShieldCheck,
        adminOnly: true,
      },
    ],
  },
];

const VALID_MODULES = new Set<ModuleKey>([
  'dashboard',
  'profile',
  'mentor',
  'roadmaps',
  'resources',
  'projects',
  'coding',
  'prep',
  'jobs',
  'resume',
  'portfolio',
  'hackathons',
  'teams',
  'community',
  'planner',
  'notes',
  'notifications',
  'admin',
]);

function readPublicPortfolioSlug(): string | null {
  const hashMatch = window.location.hash.match(/^#\/?p\/([a-z0-9-]+)$/i);
  if (hashMatch) return hashMatch[1];
  const pathMatch = window.location.pathname.match(/^\/p\/([a-z0-9-]+)$/i);
  if (pathMatch) return pathMatch[1];
  return null;
}

function readInitialModule(): ModuleKey {
  const raw = window.location.hash.replace(/^#\/?/, '') as ModuleKey;
  return VALID_MODULES.has(raw) ? raw : 'dashboard';
}

export function App() {
  const [publicSlug, setPublicSlug] = useState<string | null>(
    readPublicPortfolioSlug
  );
  const [activeModule, setActiveModule] = useState<ModuleKey>(readInitialModule);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [mentorIntent, setMentorIntent] = useState<MentorPromptIntent | null>(
    null
  );

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>(
    'login'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement | null>(null);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const res = await apiFetch<{ notifications: NotificationItem[] }>(
        '/api/notifications'
      );
      setUnreadCount(res.notifications.filter((n) => !n.isRead).length);
    } catch {
      setUnreadCount(0);
    }
  }, []);

  const syncCurrentSession = useCallback(async () => {
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/me');
      setUser(res.user);
      void refreshUnreadCount();
    } catch {
      setUser(null);
      setUnreadCount(0);
    } finally {
      setAuthChecking(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    const onHashChange = () => {
      const slug = readPublicPortfolioSlug();
      setPublicSlug(slug);
      if (!slug) {
        setActiveModule(readInitialModule());
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    let active = true;
    auth.authStateReady().then(() => {
      if (active) {
        void syncCurrentSession();
      }
    });

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (!active) return;
      if (fbUser) {
        void syncCurrentSession();
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [syncCurrentSession]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchHits([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch<{ results: SearchHit[] }>(
          `/api/search?q=${encodeURIComponent(q)}`
        );
        setSearchHits(res.results);
      } catch {
        setSearchHits([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const navigateTo = useCallback((module: ModuleKey) => {
    setPublicSlug(null);
    setActiveModule(module);
    window.location.hash = module === 'dashboard' ? '' : `#${module}`;
    setMobileMenuOpen(false);
    setSearchOpen(false);
  }, []);

  const openMentorWithPrompt = useCallback(
    (
      prompt: string,
      mode: MentorPromptIntent['mode'] = 'career'
    ) => {
      setMentorIntent({ prompt, mode, nonce: Date.now() });
      navigateTo('mentor');
    },
    [navigateTo]
  );

  const openAuth = (mode: 'login' | 'register' = 'login') => {
    setAuthInitialMode(mode);
    setAuthModalOpen(true);
  };

  const handleAuthSuccess = (loggedUser: UserProfile) => {
    setUser(loggedUser);
    void refreshUnreadCount();
  };

  const handleSignOut = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Proceed with local cleanup even if request fails
    }
    try {
      await signOutFirebase();
    } catch {
      // Ignore if email/password session only
    }
    setUser(null);
    setUnreadCount(0);
    if (activeModule === 'admin') {
      navigateTo('dashboard');
    }
  };

  if (publicSlug) {
    return (
      <PublicPortfolioView
        slug={publicSlug}
        onBackToApp={() => {
          setPublicSlug(null);
          window.location.hash = '';
        }}
      />
    );
  }

  const activeNavLabel =
    NAV_GROUPS.flatMap((g) => g.items).find((i) => i.key === activeModule)
      ?.label || 'Dashboard';

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#F3EFE8]">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E5DFD3] px-5">
        <button
          type="button"
          onClick={() => navigateTo('dashboard')}
          className="text-left"
        >
          <span className="font-display text-xl font-semibold tracking-tight text-[#1C1917]">
            StudentHub<span className="text-[#115E59]">.</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded p-1 text-[#57534E] hover:bg-[#E5DFD3] lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav
        className="flex-1 space-y-5 overflow-y-auto px-3 py-5"
        aria-label="Primary navigation"
      >
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter(
            (item) => !item.adminOnly || user?.role === 'admin'
          );
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.label}>
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-[0.14em] text-[#78716C]">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => navigateTo(item.key)}
                      className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[#FFFFFF] text-[#115E59] shadow-[0_1px_2px_rgba(28,25,23,0.06)]'
                          : 'text-[#44403C] hover:bg-[#EAE4D8] hover:text-[#1C1917]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'text-[#115E59]' : 'text-[#78716C]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.key === 'notifications' && unreadCount > 0 ? (
                        <span className="ml-2 rounded-sm bg-[#C2591C] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white tabular-nums">
                          {unreadCount}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-[#E5DFD3] p-3">
        {user ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => navigateTo('profile')}
              className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-[#EAE4D8]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#115E59] font-display text-sm font-semibold text-white">
                {user.fullName.charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-[#1C1917]">
                  {user.fullName}
                </span>
                <span className="block truncate text-xs text-[#57534E]">
                  {user.role === 'admin' ? 'Administrator' : user.targetRole || 'Student'}
                </span>
              </span>
            </button>
            <SecondaryButton
              type="button"
              onClick={handleSignOut}
              className="w-full py-1.5 text-xs"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </SecondaryButton>
          </div>
        ) : (
          <div className="space-y-2">
            <PrimaryButton
              type="button"
              onClick={() => openAuth('login')}
              className="w-full py-1.5 text-xs"
            >
              Sign In
            </PrimaryButton>
            <SecondaryButton
              type="button"
              onClick={() => openAuth('register')}
              className="w-full py-1.5 text-xs"
            >
              Create Account
            </SecondaryButton>
          </div>
        )}
      </div>
    </div>
  );

  const renderActiveView = () => {
    switch (activeModule) {
      case 'dashboard':
        return (
          <DashboardView
            user={user}
            onNavigate={navigateTo}
            onOpenMentorPrompt={openMentorWithPrompt}
            onOpenAuth={() => openAuth('login')}
          />
        );
      case 'profile':
        return (
          <ProfileView
            user={user}
            onUserUpdated={setUser}
            onOpenAuth={() => openAuth('login')}
          />
        );
      case 'mentor':
        return (
          <MentorView
            user={user}
            promptIntent={mentorIntent}
            onOpenAuth={() => openAuth('login')}
          />
        );
      case 'roadmaps':
        return (
          <RoadmapsView user={user} onOpenAuth={() => openAuth('login')} />
        );
      case 'resources':
        return (
          <ResourcesView user={user} onOpenAuth={() => openAuth('login')} />
        );
      case 'projects':
        return (
          <ProjectsView user={user} onOpenAuth={() => openAuth('login')} />
        );
      case 'coding':
        return (
          <CodingView user={user} onOpenAuth={() => openAuth('login')} />
        );
      case 'prep':
        return <PrepView user={user} onOpenAuth={() => openAuth('login')} />;
      case 'jobs':
        return <JobsView user={user} onOpenAuth={() => openAuth('login')} />;
      case 'resume':
        return (
          <ResumeView user={user} onOpenAuth={() => openAuth('login')} />
        );
      case 'portfolio':
        return (
          <PortfolioView user={user} onOpenAuth={() => openAuth('login')} />
        );
      case 'hackathons':
        return (
          <HackathonsView
            user={user}
            onNavigate={navigateTo}
            onOpenAuth={() => openAuth('login')}
          />
        );
      case 'teams':
        return (
          <TeamsWorkspaceView
            user={user}
            onNavigate={navigateTo}
            onOpenAuth={() => openAuth('login')}
          />
        );
      case 'community':
        return (
          <CommunityView user={user} onOpenAuth={() => openAuth('login')} />
        );
      case 'planner':
        return (
          <PlannerView user={user} onOpenAuth={() => openAuth('login')} />
        );
      case 'notes':
        return (
          <NotesTasksView user={user} onOpenAuth={() => openAuth('login')} />
        );
      case 'notifications':
        return (
          <NotificationsView
            user={user}
            onOpenAuth={() => openAuth('login')}
            onUnreadChanged={setUnreadCount}
          />
        );
      case 'admin':
        return <AdminView user={user} onOpenAuth={() => openAuth('login')} />;
      default:
        return (
          <DashboardView
            user={user}
            onNavigate={navigateTo}
            onOpenMentorPrompt={openMentorWithPrompt}
            onOpenAuth={() => openAuth('login')}
          />
        );
    }
  };

  return (
    <div className="flex min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      <aside className="no-print hidden w-64 shrink-0 border-r border-[#E5DFD3] bg-[#F3EFE8] lg:block">
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {mobileMenuOpen ? (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#1C1917]/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 h-full w-64 border-r border-[#E5DFD3] bg-[#F3EFE8] shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E5DFD3] bg-[#FAF8F5]/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md border border-[#D4CCB8] bg-white p-1.5 text-[#1C1917] hover:bg-[#F3EFE8] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-[11px] font-medium tracking-wider text-[#78716C] uppercase">
                StudentHub
              </p>
              <p className="font-display text-base font-semibold text-[#1C1917]">
                {activeNavLabel}
              </p>
            </div>
          </div>

          <div ref={searchRef} className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#78716C]" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search roadmaps, resources, projects, notes..."
              aria-label="Global workspace search"
              className="w-full rounded-md border border-[#D4CCB8] bg-white py-1.5 pr-3 pl-9 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#115E59] focus:outline-none"
            />

            {searchOpen && searchQuery.trim().length > 0 ? (
              <div className="absolute right-0 left-0 z-40 mt-1.5 max-h-80 overflow-y-auto rounded-md border border-[#D4CCB8] bg-white p-1.5 shadow-lg">
                {searchHits.length === 0 ? (
                  <p className="px-3 py-3 text-xs text-[#57534E]">
                    No matching workspace items found.
                  </p>
                ) : (
                  searchHits.map((hit) => (
                    <button
                      key={hit.id}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        navigateTo(hit.route);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded px-3 py-2 text-left hover:bg-[#F3EFE8]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#1C1917]">
                          {hit.title}
                        </p>
                        <p className="truncate text-xs text-[#57534E]">
                          {hit.module} · {hit.subtitle}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigateTo('mentor')}
              className="hidden items-center gap-1.5 rounded-md border border-[#D4CCB8] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE8] md:inline-flex"
            >
              <MessageSquareText className="h-3.5 w-3.5 text-[#115E59]" />
              AI Mentor
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => navigateTo('notifications')}
                className="relative rounded-md border border-[#D4CCB8] bg-white p-2 text-[#1C1917] hover:bg-[#F3EFE8]"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 ? (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#C2591C]" />
                ) : null}
              </button>
            ) : !authChecking ? (
              <PrimaryButton
                type="button"
                onClick={() => openAuth('login')}
                className="px-3.5 py-1.5 text-xs"
              >
                Sign In
              </PrimaryButton>
            ) : null}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {renderActiveView()}
        </main>
      </div>

      <AuthModal
        key={authInitialMode}
        open={authModalOpen}
        initialMode={authInitialMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}

export default App;
