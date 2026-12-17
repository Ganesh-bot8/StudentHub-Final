import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Database,
  ExternalLink,
  Flag,
  MessageSquare,
  Pin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { UserProfile } from '../types.ts';
import {
  AuthGateCard,
  DangerButton,
  EmptyState,
  FieldLabel,
  LoadingRows,
  PageHeader,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StatusBanner,
  inputClass,
} from '../components/ui.tsx';
import type { HackathonItem } from './HackathonsView.tsx';

interface AdminJobListing {
  id: number;
  title: string;
  company: string;
  workMode: string;
  location: string;
  category: string;
  applyUrl: string;
  deadline: string;
  description: string;
  isActive: boolean;
}

interface AdminApiProvider {
  providerKey: string;
  displayName: string;
  category: string;
  authType: string;
  envVars: string[];
  enabled: boolean;
  configStatus: 'public_ready' | 'configured' | 'needs_api_key' | 'disabled';
  missingEnvVars: string[];
  lastSyncAt: string | null;
  lastSyncStatus: string;
  lastSyncMessage: string;
  itemsSynced: number;
  description: string;
}

interface AdminSyncLog {
  id: number;
  providerKey: string;
  status: string;
  itemsFetched: number;
  itemsUpserted: number;
  durationMs: number;
  errorMessage: string;
  triggeredBy: string;
  createdAt: string;
}

interface AdminOpportunitySource {
  id: number;
  providerKey: string;
  sourceKey: string;
  name: string;
  category: string;
  endpointOrToken: string;
  countryScope: string;
  enabled: boolean;
}

interface AdminOpportunityRecord {
  id: number;
  providerKey: string;
  title: string;
  organization: string;
  category: string;
  workMode: string;
  location: string;
  verificationStatus: string;
  isActive: boolean;
  deadline: string;
  applyUrl: string;
}

interface AdminOpportunityReport {
  id: number;
  opportunityId: number;
  reason: string;
  details: string;
  status: string;
  createdAt: string;
  opportunityTitle: string;
  organization: string;
}

interface AdminCommunityPost {
  id: number;
  title: string;
  category: string;
  isPinned: boolean;
  moderationStatus: string;
  createdAt: string;
  authorName: string;
}

interface AdminOverview {
  stats: {
    usersCount: number;
    hackathonsCount: number;
    pendingHackathonsCount: number;
    projectsCount: number;
    teamsCount: number;
    globalResourcesCount: number;
    jobListingsCount: number;
    opportunitiesCount?: number;
    openReportsCount?: number;
  };
  users: UserProfile[];
  hackathons: HackathonItem[];
  globalResources: Array<{
    id: number;
    title: string;
    category: string;
    resourceType: string;
    url: string;
    description: string;
  }>;
  jobListings: AdminJobListing[];
  recentLogs: Array<{
    id: number;
    userId: number | null;
    action: string;
    module: string;
    details: string;
    createdAt: string;
  }>;
  apiProviders?: AdminApiProvider[];
  apiSyncLogs?: AdminSyncLog[];
  opportunitySources?: AdminOpportunitySource[];
  opportunityRecords?: AdminOpportunityRecord[];
  opportunityReports?: AdminOpportunityReport[];
  communityPosts?: AdminCommunityPost[];
  backupArchitecture: {
    status: string;
    registeredTables: string[];
  };
}

export function AdminView({
  user,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onOpenAuth: () => void;
}) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [tab, setTab] = useState<
    | 'integrations'
    | 'opportunities'
    | 'community'
    | 'hackathons'
    | 'jobs'
    | 'users'
    | 'resources'
    | 'logs'
  >('integrations');

  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingKey, setSyncingKey] = useState<string | null>(null);

  // Add Greenhouse/Lever source form
  const [srcProvider, setSrcProvider] = useState<'greenhouse' | 'lever'>('greenhouse');
  const [srcName, setSrcName] = useState('');
  const [srcToken, setSrcToken] = useState('');
  const [srcCategory, setSrcCategory] = useState('Internship');
  const [savingSrc, setSavingSrc] = useState(false);

  // Add verified opportunity form
  const [oppTitle, setOppTitle] = useState('');
  const [oppOrg, setOppOrg] = useState('');
  const [oppCat, setOppCat] = useState('Scholarship');
  const [oppMode, setOppMode] = useState('Online');
  const [oppLocation, setOppLocation] = useState('India');
  const [oppStipend, setOppStipend] = useState('');
  const [oppDeadline, setOppDeadline] = useState('');
  const [oppUrl, setOppUrl] = useState('');
  const [oppDesc, setOppDesc] = useState('');
  const [savingOpp, setSavingOpp] = useState(false);

  // Global resource form
  const [resTitle, setResTitle] = useState('');
  const [resCat, setResCat] = useState('Algorithms & DSA');
  const [resType, setResType] = useState('Documentation');
  const [resUrl, setResUrl] = useState('');
  const [resDesc, setResDesc] = useState('');
  const [savingRes, setSavingRes] = useState(false);

  // Job listing form
  const [jobTitle, setJobTitle] = useState('');
  const [jobCompany, setJobCompany] = useState('');
  const [jobMode, setJobMode] = useState('Remote');
  const [jobLocation, setJobLocation] = useState('');
  const [jobCategory, setJobCategory] = useState('Internship');
  const [jobUrl, setJobUrl] = useState('');
  const [jobDeadline, setJobDeadline] = useState('');
  const [jobDesc, setJobDesc] = useState('');
  const [savingJob, setSavingJob] = useState(false);

  const loadAdmin = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<AdminOverview>('/api/admin/overview');
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load admin console.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin]);

  if (!user) {
    return <AuthGateCard featureName="Admin Dashboard" onOpenAuth={onOpenAuth} />;
  }

  if (user.role !== 'admin') {
    return (
      <Panel className="mx-auto max-w-lg py-10 text-center">
        <ShieldCheck className="mx-auto h-8 w-8 text-[#78716C]" />
        <h2 className="mt-3 font-display text-lg font-semibold text-[#1C1917]">
          Administrator Privileges Required
        </h2>
        <p className="mt-1.5 text-sm text-[#57534E]">
          Your account ({user.email}) is signed in with the standard student
          role. Admin privileges can only be provisioned via verified
          server-side administrator checks.
        </p>
      </Panel>
    );
  }

  const handleToggleProvider = async (provider: AdminApiProvider) => {
    setError('');
    setSuccess('');
    try {
      await apiFetch(`/api/admin/integrations/${provider.providerKey}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: !provider.enabled }),
      });
      setSuccess(
        `${provider.displayName} ${!provider.enabled ? 'enabled' : 'disabled'}.`
      );
      await loadAdmin();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update provider.'
      );
    }
  };

  const handleSyncAll = async () => {
    setSyncingAll(true);
    setError('');
    setSuccess('');
    try {
      const res = await apiFetch<{
        results: Array<{ providerKey: string; itemsUpserted: number; status: string }>;
      }>('/api/admin/integrations/sync-all', { method: 'POST' });
      const totalUpserted = res.results.reduce(
        (sum, r) => sum + r.itemsUpserted,
        0
      );
      setSuccess(
        `Global sync finished across ${res.results.length} providers (${totalUpserted} opportunities synced).`
      );
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Global sync failed.');
    } finally {
      setSyncingAll(false);
    }
  };

  const handleSyncProvider = async (providerKey: string) => {
    setSyncingKey(providerKey);
    setError('');
    setSuccess('');
    try {
      const res = await apiFetch<{
        result: { status: string; itemsUpserted: number; message: string };
      }>(`/api/admin/integrations/${providerKey}/sync`, { method: 'POST' });
      setSuccess(
        `${providerKey}: ${res.result.status} — ${res.result.message}`
      );
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Provider sync failed.');
    } finally {
      setSyncingKey(null);
    }
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSrc(true);
    setError('');
    setSuccess('');
    try {
      await apiFetch('/api/admin/opportunity-sources', {
        method: 'POST',
        body: JSON.stringify({
          providerKey: srcProvider,
          name: srcName,
          endpointOrToken: srcToken,
          category: srcCategory,
        }),
      });
      setSrcName('');
      setSrcToken('');
      setSuccess('Added ATS board source. Run sync to ingest live openings.');
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add board source.');
    } finally {
      setSavingSrc(false);
    }
  };

  const handleDeleteSource = async (id: number) => {
    setError('');
    try {
      await apiFetch(`/api/admin/opportunity-sources/${id}`, {
        method: 'DELETE',
      });
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete source.');
    }
  };

  const handleAddVerifiedOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOpp(true);
    setError('');
    setSuccess('');
    try {
      await apiFetch('/api/admin/opportunities', {
        method: 'POST',
        body: JSON.stringify({
          title: oppTitle,
          organization: oppOrg,
          category: oppCat,
          workMode: oppMode,
          location: oppLocation,
          stipendOrSalary: oppStipend,
          deadline: oppDeadline,
          applyUrl: oppUrl,
          description: oppDesc,
        }),
      });
      setOppTitle('');
      setOppOrg('');
      setOppStipend('');
      setOppDeadline('');
      setOppUrl('');
      setOppDesc('');
      setSuccess('Published verified listing to India Opportunity Hub.');
      await loadAdmin();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to publish opportunity.'
      );
    } finally {
      setSavingOpp(false);
    }
  };

  const handleToggleOpportunity = async (opp: AdminOpportunityRecord) => {
    setError('');
    try {
      await apiFetch(`/api/admin/opportunities/${opp.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !opp.isActive }),
      });
      await loadAdmin();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update opportunity.'
      );
    }
  };

  const handleResolveReport = async (
    report: AdminOpportunityReport,
    status: 'resolved' | 'dismissed',
    deactivateOpportunity: boolean
  ) => {
    setError('');
    setSuccess('');
    try {
      await apiFetch(`/api/admin/opportunity-reports/${report.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, deactivateOpportunity }),
      });
      setSuccess(
        deactivateOpportunity
          ? `Report #${report.id} resolved and listing deactivated.`
          : `Report #${report.id} marked as ${status}.`
      );
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resolve report.');
    }
  };

  const handleModeratePost = async (
    post: AdminCommunityPost,
    updates: { isPinned?: boolean; moderationStatus?: 'active' | 'hidden' }
  ) => {
    setError('');
    try {
      await apiFetch(`/api/admin/community/${post.id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Moderation failed.');
    }
  };

  const handleDeleteCommunityPost = async (id: number) => {
    setError('');
    try {
      await apiFetch(`/api/admin/community/${id}`, { method: 'DELETE' });
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete post.');
    }
  };

  const handleVerifyHackathon = async (
    hackathonId: number,
    status: 'verified' | 'rejected' | 'pending'
  ) => {
    setError('');
    setSuccess('');
    try {
      await apiFetch(`/api/admin/hackathons/${hackathonId}/verify`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      setSuccess(`Hackathon #${hackathonId} marked as ${status}.`);
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification update failed.');
    }
  };

  const handleDeleteHackathon = async (hackathonId: number) => {
    setError('');
    try {
      await apiFetch(`/api/admin/hackathons/${hackathonId}`, {
        method: 'DELETE',
      });
      setSuccess(`Deleted hackathon #${hackathonId}.`);
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete hackathon.');
    }
  };

  const handleToggleUserRole = async (target: UserProfile) => {
    const nextRole = target.role === 'admin' ? 'student' : 'admin';
    setError('');
    setSuccess('');
    try {
      await apiFetch(`/api/admin/users/${target.id}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role: nextRole }),
      });
      setSuccess(`Updated ${target.email} role to ${nextRole}.`);
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role update failed.');
    }
  };

  const handleAddGlobalResource = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRes(true);
    setError('');
    setSuccess('');
    try {
      await apiFetch('/api/admin/resources', {
        method: 'POST',
        body: JSON.stringify({
          title: resTitle,
          category: resCat,
          resourceType: resType,
          url: resUrl,
          description: resDesc,
        }),
      });
      setResTitle('');
      setResUrl('');
      setResDesc('');
      setSuccess('Global learning resource published.');
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish resource.');
    } finally {
      setSavingRes(false);
    }
  };

  const handleDeleteResource = async (id: number) => {
    setError('');
    try {
      await apiFetch(`/api/admin/resources/${id}`, { method: 'DELETE' });
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete resource.');
    }
  };

  const handleAddJobListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingJob(true);
    setError('');
    setSuccess('');
    try {
      await apiFetch('/api/admin/jobs', {
        method: 'POST',
        body: JSON.stringify({
          title: jobTitle,
          company: jobCompany,
          workMode: jobMode,
          location: jobLocation,
          category: jobCategory,
          applyUrl: jobUrl,
          deadline: jobDeadline,
          description: jobDesc,
        }),
      });
      setJobTitle('');
      setJobCompany('');
      setJobLocation('');
      setJobUrl('');
      setJobDeadline('');
      setJobDesc('');
      setSuccess('Verified opportunity published to Internships & Jobs.');
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish job listing.');
    } finally {
      setSavingJob(false);
    }
  };

  const handleToggleJobActive = async (item: AdminJobListing) => {
    setError('');
    try {
      await apiFetch(`/api/admin/jobs/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update listing.');
    }
  };

  const handleDeleteJobListing = async (id: number) => {
    setError('');
    try {
      await apiFetch(`/api/admin/jobs/${id}`, { method: 'DELETE' });
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete listing.');
    }
  };

  const providers = data?.apiProviders || [];
  const syncLogs = data?.apiSyncLogs || [];
  const oppSources = data?.opportunitySources || [];
  const oppRecords = data?.opportunityRecords || [];
  const oppReports = data?.opportunityReports || [];
  const communityPosts = data?.communityPosts || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations, API Connectors & Moderation"
        title="Admin Console"
        subtitle="Manage external API connectors, sync India Opportunity Hub feeds, resolve user reports, moderate community discussions, and verify hackathons."
      />

      <StatusBanner type="error" message={error} onDismiss={() => setError('')} />
      <StatusBanner type="success" message={success} onDismiss={() => setSuccess('')} />

      {loading || !data ? (
        <LoadingRows count={5} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-7">
            <Panel>
              <p className="text-[11px] font-semibold tracking-wider text-[#57534E] uppercase">
                Users
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
                {data.stats.usersCount}
              </p>
            </Panel>
            <Panel>
              <p className="text-[11px] font-semibold tracking-wider text-[#57534E] uppercase">
                India Hub
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#115E59] tabular-nums">
                {data.stats.opportunitiesCount ?? oppRecords.length}
              </p>
            </Panel>
            <Panel>
              <p className="text-[11px] font-semibold tracking-wider text-[#57534E] uppercase">
                Open Reports
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#C2591C] tabular-nums">
                {data.stats.openReportsCount ?? 0}
              </p>
            </Panel>
            <Panel>
              <p className="text-[11px] font-semibold tracking-wider text-[#57534E] uppercase">
                Hackathons
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
                {data.stats.hackathonsCount}
              </p>
            </Panel>
            <Panel>
              <p className="text-[11px] font-semibold tracking-wider text-[#57534E] uppercase">
                Job Listings
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
                {data.stats.jobListingsCount}
              </p>
            </Panel>
            <Panel>
              <p className="text-[11px] font-semibold tracking-wider text-[#57534E] uppercase">
                Teams
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
                {data.stats.teamsCount}
              </p>
            </Panel>
            <Panel>
              <p className="text-[11px] font-semibold tracking-wider text-[#57534E] uppercase">
                Projects
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
                {data.stats.projectsCount}
              </p>
            </Panel>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-md border border-[#E5DFD3] bg-[#F3EFE8] p-1.5">
            {(
              [
                ['integrations', `API Connectors (${providers.length})`],
                ['opportunities', `India Hub & Reports (${oppReports.filter((r) => r.status === 'open').length})`],
                ['community', `Community (${communityPosts.length})`],
                ['hackathons', `Hackathons (${data.hackathons.length})`],
                ['jobs', `Verified Jobs (${data.jobListings.length})`],
                ['users', `Users (${data.users.length})`],
                ['resources', `Resources (${data.globalResources.length})`],
                ['logs', 'Logs & Backup'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  tab === key
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'integrations' ? (
            <div className="space-y-6">
              <Panel className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display text-base font-semibold text-[#1C1917]">
                      API Provider Connectors
                    </h2>
                    <p className="text-xs text-[#57534E]">
                      Public zero-key connectors and optional API key integrations.
                      Optional keys degrade gracefully when unset.
                    </p>
                  </div>
                  <PrimaryButton
                    type="button"
                    loading={syncingAll}
                    onClick={() => void handleSyncAll()}
                    className="px-3.5 py-2 text-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Sync All Opportunity Providers
                  </PrimaryButton>
                </div>

                <div className="divide-y divide-[#E5DFD3]">
                  {providers.map((p) => (
                    <div
                      key={p.providerKey}
                      className="flex flex-col gap-3 py-3.5 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <span className="text-sm font-semibold text-[#1C1917]">
                            {p.displayName}
                          </span>
                          <span className="font-mono text-[11px] text-[#78716C]">
                            {p.category} · {p.providerKey}
                          </span>
                          <span
                            className={`font-mono text-[11px] font-semibold uppercase ${
                              p.configStatus === 'public_ready' ||
                              p.configStatus === 'configured'
                                ? 'text-[#115E59]'
                                : p.configStatus === 'needs_api_key'
                                  ? 'text-[#C2591C]'
                                  : 'text-[#78716C]'
                            }`}
                          >
                            {p.configStatus.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-[#57534E]">{p.description}</p>
                        <p className="font-mono text-[11px] text-[#78716C] tabular-nums">
                          {p.envVars.length > 0
                            ? `Env: ${p.envVars.join(', ')}`
                            : 'Public API (no key required)'}
                          {p.lastSyncMessage ? ` · ${p.lastSyncMessage}` : ''}
                          {p.itemsSynced > 0 ? ` · ${p.itemsSynced} items` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <SecondaryButton
                          type="button"
                          onClick={() => void handleToggleProvider(p)}
                          className="px-2.5 py-1 text-xs"
                        >
                          {p.enabled ? 'Disable' : 'Enable'}
                        </SecondaryButton>
                        <PrimaryButton
                          type="button"
                          loading={syncingKey === p.providerKey}
                          disabled={!p.enabled}
                          onClick={() => void handleSyncProvider(p.providerKey)}
                          className="px-2.5 py-1 text-xs"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Sync
                        </PrimaryButton>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>

              <div className="grid gap-6 lg:grid-cols-12">
                <Panel className="space-y-3 lg:col-span-5">
                  <h3 className="font-display text-base font-semibold text-[#1C1917]">
                    Add ATS Job Board (Greenhouse / Lever)
                  </h3>
                  <form onSubmit={handleAddSource} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <FieldLabel htmlFor="src-prov">Provider</FieldLabel>
                        <select
                          id="src-prov"
                          value={srcProvider}
                          onChange={(e) =>
                            setSrcProvider(e.target.value as 'greenhouse' | 'lever')
                          }
                          className={inputClass}
                        >
                          <option value="greenhouse">Greenhouse</option>
                          <option value="lever">Lever</option>
                        </select>
                      </div>
                      <div>
                        <FieldLabel htmlFor="src-cat">Default Category</FieldLabel>
                        <input
                          id="src-cat"
                          type="text"
                          value={srcCategory}
                          onChange={(e) => setSrcCategory(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    </div>
                    <div>
                      <FieldLabel htmlFor="src-name">Company Name</FieldLabel>
                      <input
                        id="src-name"
                        type="text"
                        required
                        value={srcName}
                        onChange={(e) => setSrcName(e.target.value)}
                        placeholder="e.g. Razorpay Engineering"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="src-tok">Board Token / Slug</FieldLabel>
                      <input
                        id="src-tok"
                        type="text"
                        required
                        value={srcToken}
                        onChange={(e) => setSrcToken(e.target.value)}
                        placeholder="e.g. razorpay"
                        className={inputClass}
                      />
                    </div>
                    <PrimaryButton
                      type="submit"
                      loading={savingSrc}
                      className="w-full text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Board Source
                    </PrimaryButton>
                  </form>
                </Panel>

                <Panel className="space-y-3 lg:col-span-7">
                  <h3 className="font-display text-base font-semibold text-[#1C1917]">
                    Configured ATS Sources ({oppSources.length})
                  </h3>
                  <div className="divide-y divide-[#E5DFD3]">
                    {oppSources.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-3 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#1C1917]">{s.name}</p>
                          <p className="font-mono text-[#57534E]">
                            {s.providerKey} · token: {s.endpointOrToken} ·{' '}
                            {s.countryScope}
                          </p>
                        </div>
                        <DangerButton
                          type="button"
                          onClick={() => void handleDeleteSource(s.id)}
                          aria-label={`Delete ${s.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </DangerButton>
                      </div>
                    ))}
                  </div>
                </Panel>
              </div>

              {syncLogs.length > 0 ? (
                <Panel>
                  <h3 className="mb-3 font-display text-base font-semibold text-[#1C1917]">
                    Recent Sync Runs
                  </h3>
                  <div className="divide-y divide-[#E5DFD3]">
                    {syncLogs.slice(0, 10).map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-mono font-semibold text-[#1C1917]">
                            {log.providerKey}
                          </span>{' '}
                          <span
                            className={`font-mono uppercase ${
                              log.status === 'success'
                                ? 'text-[#115E59]'
                                : log.status === 'failed'
                                  ? 'text-red-700'
                                  : 'text-[#C2591C]'
                            }`}
                          >
                            {log.status}
                          </span>{' '}
                          · {log.itemsUpserted}/{log.itemsFetched} upserted (
                          {log.durationMs}ms)
                          {log.errorMessage ? ` · ${log.errorMessage}` : ''}
                        </div>
                        <span className="font-mono text-[#78716C] tabular-nums">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </Panel>
              ) : null}
            </div>
          ) : null}

          {tab === 'opportunities' ? (
            <div className="space-y-6">
              <Panel>
                <div className="mb-3 flex items-center gap-2">
                  <Flag className="h-4 w-4 text-[#C2591C]" />
                  <h2 className="font-display text-base font-semibold text-[#1C1917]">
                    Flagged Opportunity Reports ({oppReports.length})
                  </h2>
                </div>
                {oppReports.length === 0 ? (
                  <EmptyState
                    title="No opportunity reports"
                    description="Student reports for expired deadlines or broken URLs appear here."
                  />
                ) : (
                  <div className="divide-y divide-[#E5DFD3]">
                    {oppReports.map((rep) => (
                      <div
                        key={rep.id}
                        className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#1C1917]">
                            {rep.opportunityTitle} · {rep.organization}
                          </p>
                          <p className="text-xs text-[#C2591C]">
                            {rep.reason} · Status: {rep.status}
                          </p>
                          {rep.details ? (
                            <p className="mt-0.5 text-xs text-[#57534E]">
                              {rep.details}
                            </p>
                          ) : null}
                        </div>
                        {rep.status === 'open' ? (
                          <div className="flex shrink-0 flex-wrap gap-2">
                            <SecondaryButton
                              type="button"
                              onClick={() =>
                                void handleResolveReport(rep, 'resolved', true)
                              }
                              className="px-2.5 py-1 text-xs"
                            >
                              Expire Listing
                            </SecondaryButton>
                            <SecondaryButton
                              type="button"
                              onClick={() =>
                                void handleResolveReport(rep, 'dismissed', false)
                              }
                              className="px-2.5 py-1 text-xs"
                            >
                              Dismiss
                            </SecondaryButton>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </Panel>

              <div className="grid gap-6 lg:grid-cols-12">
                <Panel className="h-fit space-y-3 lg:col-span-5">
                  <h2 className="font-display text-base font-semibold text-[#1C1917]">
                    Publish Verified India Hub Listing
                  </h2>
                  <form onSubmit={handleAddVerifiedOpportunity} className="space-y-3">
                    <div>
                      <FieldLabel htmlFor="adm-opp-title">Title</FieldLabel>
                      <input
                        id="adm-opp-title"
                        type="text"
                        required
                        value={oppTitle}
                        onChange={(e) => setOppTitle(e.target.value)}
                        placeholder="IIT Madras Summer Fellowship"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="adm-opp-org">Organization</FieldLabel>
                      <input
                        id="adm-opp-org"
                        type="text"
                        required
                        value={oppOrg}
                        onChange={(e) => setOppOrg(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <FieldLabel htmlFor="adm-opp-cat">Category</FieldLabel>
                        <select
                          id="adm-opp-cat"
                          value={oppCat}
                          onChange={(e) => setOppCat(e.target.value)}
                          className={inputClass}
                        >
                          <option value="Internship">Internship</option>
                          <option value="Scholarship">Scholarship</option>
                          <option value="Apprenticeship">Apprenticeship</option>
                          <option value="Hackathon">Hackathon</option>
                          <option value="Research">Research</option>
                          <option value="Free Certification">Free Certification</option>
                          <option value="Fresher">Fresher</option>
                        </select>
                      </div>
                      <div>
                        <FieldLabel htmlFor="adm-opp-mode">Mode</FieldLabel>
                        <select
                          id="adm-opp-mode"
                          value={oppMode}
                          onChange={(e) => setOppMode(e.target.value)}
                          className={inputClass}
                        >
                          <option value="Online">Online</option>
                          <option value="Remote">Remote</option>
                          <option value="Hybrid">Hybrid</option>
                          <option value="On-site">On-site</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <FieldLabel htmlFor="adm-opp-loc">Location</FieldLabel>
                        <input
                          id="adm-opp-loc"
                          type="text"
                          value={oppLocation}
                          onChange={(e) => setOppLocation(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor="adm-opp-dl">Deadline</FieldLabel>
                        <input
                          id="adm-opp-dl"
                          type="date"
                          value={oppDeadline}
                          onChange={(e) => setOppDeadline(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <FieldLabel htmlFor="adm-opp-pay">Stipend / Grant</FieldLabel>
                        <input
                          id="adm-opp-pay"
                          type="text"
                          value={oppStipend}
                          onChange={(e) => setOppStipend(e.target.value)}
                          placeholder="₹15,000/mo"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor="adm-opp-url">Official URL</FieldLabel>
                        <input
                          id="adm-opp-url"
                          type="url"
                          required
                          value={oppUrl}
                          onChange={(e) => setOppUrl(e.target.value)}
                          placeholder="https://..."
                          className={inputClass}
                        />
                      </div>
                    </div>
                    <div>
                      <FieldLabel htmlFor="adm-opp-desc">Overview</FieldLabel>
                      <textarea
                        id="adm-opp-desc"
                        rows={2}
                        value={oppDesc}
                        onChange={(e) => setOppDesc(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <PrimaryButton
                      type="submit"
                      loading={savingOpp}
                      className="w-full text-xs"
                    >
                      Publish to India Hub
                    </PrimaryButton>
                  </form>
                </Panel>

                <Panel className="lg:col-span-7">
                  <h2 className="mb-3 font-display text-base font-semibold text-[#1C1917]">
                    Synced &amp; Verified Records ({oppRecords.length})
                  </h2>
                  <div className="divide-y divide-[#E5DFD3]">
                    {oppRecords.slice(0, 20).map((opp) => (
                      <div
                        key={opp.id}
                        className="flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#1C1917]">
                            {opp.title}
                          </p>
                          <p className="font-mono text-[11px] text-[#57534E]">
                            {opp.organization} · {opp.category} ·{' '}
                            {opp.isActive ? 'Active' : 'Archived'}
                          </p>
                        </div>
                        <SecondaryButton
                          type="button"
                          onClick={() => void handleToggleOpportunity(opp)}
                          className="px-2.5 py-1 text-xs"
                        >
                          {opp.isActive ? 'Archive' : 'Restore'}
                        </SecondaryButton>
                      </div>
                    ))}
                  </div>
                </Panel>
              </div>
            </div>
          ) : null}

          {tab === 'community' ? (
            <Panel>
              <div className="mb-4 flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#115E59]" />
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Student Community Moderation
                </h2>
              </div>
              {communityPosts.length === 0 ? (
                <EmptyState
                  title="No community threads yet"
                  description="Student discussions, project feedback, and team requests appear here."
                />
              ) : (
                <div className="divide-y divide-[#E5DFD3]">
                  {communityPosts.map((post) => (
                    <div
                      key={post.id}
                      className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#1C1917]">
                          {post.isPinned ? '[Pinned] ' : ''}
                          {post.title}
                        </p>
                        <p className="text-xs text-[#57534E]">
                          {post.authorName} · {post.category} · Status:{' '}
                          {post.moderationStatus}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <SecondaryButton
                          type="button"
                          onClick={() =>
                            void handleModeratePost(post, {
                              isPinned: !post.isPinned,
                            })
                          }
                          className="px-2.5 py-1 text-xs"
                        >
                          <Pin className="h-3.5 w-3.5" />
                          {post.isPinned ? 'Unpin' : 'Pin'}
                        </SecondaryButton>
                        <SecondaryButton
                          type="button"
                          onClick={() =>
                            void handleModeratePost(post, {
                              moderationStatus:
                                post.moderationStatus === 'active'
                                  ? 'hidden'
                                  : 'active',
                            })
                          }
                          className="px-2.5 py-1 text-xs"
                        >
                          {post.moderationStatus === 'active' ? 'Hide' : 'Restore'}
                        </SecondaryButton>
                        <DangerButton
                          type="button"
                          onClick={() => void handleDeleteCommunityPost(post.id)}
                          aria-label={`Delete ${post.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </DangerButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          ) : null}

          {tab === 'hackathons' ? (
            <Panel>
              <h2 className="mb-4 font-display text-base font-semibold text-[#1C1917]">
                Hackathon Verification Queue
              </h2>
              {data.hackathons.length === 0 ? (
                <EmptyState
                  title="No hackathons submitted yet"
                  description="Student-submitted and admin-published events appear here for verification."
                />
              ) : (
                <div className="divide-y divide-[#E5DFD3]">
                  {data.hackathons.map((h) => (
                    <div
                      key={h.id}
                      className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex flex-wrap items-baseline gap-2">
                          <p className="text-sm font-semibold text-[#1C1917]">
                            {h.title}
                          </p>
                          <span
                            className={`font-mono text-[11px] font-semibold uppercase ${
                              h.verificationStatus === 'verified'
                                ? 'text-[#115E59]'
                                : h.verificationStatus === 'rejected'
                                  ? 'text-red-700'
                                  : 'text-[#C2591C]'
                            }`}
                          >
                            · {h.verificationStatus}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#57534E]">
                          {h.organizer} ·{' '}
                          <span className="font-mono tabular-nums">
                            {h.startDate} to {h.endDate}
                          </span>{' '}
                          ·{' '}
                          <a
                            href={h.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#115E59] hover:underline"
                          >
                            Verify Link <ExternalLink className="h-3 w-3" />
                          </a>
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <SecondaryButton
                          type="button"
                          onClick={() => void handleVerifyHackathon(h.id, 'verified')}
                          className="px-2.5 py-1 text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#115E59]" />
                          Verify
                        </SecondaryButton>
                        <SecondaryButton
                          type="button"
                          onClick={() => void handleVerifyHackathon(h.id, 'rejected')}
                          className="px-2.5 py-1 text-xs"
                        >
                          <XCircle className="h-3.5 w-3.5 text-[#C2591C]" />
                          Reject
                        </SecondaryButton>
                        <DangerButton
                          type="button"
                          onClick={() => void handleDeleteHackathon(h.id)}
                          aria-label={`Delete ${h.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </DangerButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          ) : null}

          {tab === 'jobs' ? (
            <div className="grid gap-6 lg:grid-cols-12">
              <Panel className="h-fit space-y-3 lg:col-span-5">
                <div className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-[#115E59]" />
                  <h2 className="font-display text-base font-semibold text-[#1C1917]">
                    Publish Verified Opportunity
                  </h2>
                </div>
                <form onSubmit={handleAddJobListing} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <FieldLabel htmlFor="adm-job-title">Role Title</FieldLabel>
                      <input
                        id="adm-job-title"
                        type="text"
                        required
                        value={jobTitle}
                        onChange={(e) => setJobTitle(e.target.value)}
                        placeholder="Backend Engineering Intern"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="adm-job-comp">Company</FieldLabel>
                      <input
                        id="adm-job-comp"
                        type="text"
                        required
                        value={jobCompany}
                        onChange={(e) => setJobCompany(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <FieldLabel htmlFor="adm-job-cat">Category</FieldLabel>
                      <select
                        id="adm-job-cat"
                        value={jobCategory}
                        onChange={(e) => setJobCategory(e.target.value)}
                        className={inputClass}
                      >
                        <option value="Internship">Internship</option>
                        <option value="New Grad">New Grad</option>
                        <option value="Fellowship">Fellowship</option>
                        <option value="Apprenticeship">Apprenticeship</option>
                      </select>
                    </div>
                    <div>
                      <FieldLabel htmlFor="adm-job-mode">Work Mode</FieldLabel>
                      <select
                        id="adm-job-mode"
                        value={jobMode}
                        onChange={(e) => setJobMode(e.target.value)}
                        className={inputClass}
                      >
                        <option value="Remote">Remote</option>
                        <option value="Hybrid">Hybrid</option>
                        <option value="On-site">On-site</option>
                      </select>
                    </div>
                    <div>
                      <FieldLabel htmlFor="adm-job-dl">Deadline</FieldLabel>
                      <input
                        id="adm-job-dl"
                        type="date"
                        value={jobDeadline}
                        onChange={(e) => setJobDeadline(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <FieldLabel htmlFor="adm-job-loc">Location</FieldLabel>
                      <input
                        id="adm-job-loc"
                        type="text"
                        value={jobLocation}
                        onChange={(e) => setJobLocation(e.target.value)}
                        placeholder="Bengaluru / Remote"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="adm-job-url">
                        Official Application URL
                      </FieldLabel>
                      <input
                        id="adm-job-url"
                        type="url"
                        required
                        value={jobUrl}
                        onChange={(e) => setJobUrl(e.target.value)}
                        placeholder="https://careers..."
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div>
                    <FieldLabel htmlFor="adm-job-desc">Overview</FieldLabel>
                    <textarea
                      id="adm-job-desc"
                      rows={3}
                      value={jobDesc}
                      onChange={(e) => setJobDesc(e.target.value)}
                      placeholder="Eligibility, core stack, and timeline notes."
                      className={inputClass}
                    />
                  </div>
                  <PrimaryButton
                    type="submit"
                    loading={savingJob}
                    className="w-full"
                  >
                    <Plus className="h-4 w-4" />
                    Publish Opportunity
                  </PrimaryButton>
                </form>
              </Panel>

              <Panel className="lg:col-span-7">
                <h2 className="mb-3 font-display text-base font-semibold text-[#1C1917]">
                  Published Job Listings
                </h2>
                {data.jobListings.length === 0 ? (
                  <EmptyState
                    title="No published listings yet"
                    description="Publish verified internships or new-grad openings on the left so students can browse and track them."
                  />
                ) : (
                  <div className="divide-y divide-[#E5DFD3]">
                    {data.jobListings.map((job) => (
                      <div
                        key={job.id}
                        className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-2">
                            <p className="truncate text-sm font-semibold text-[#1C1917]">
                              {job.title}
                            </p>
                            <span
                              className={`font-mono text-[11px] font-medium ${
                                job.isActive ? 'text-[#115E59]' : 'text-[#78716C]'
                              }`}
                            >
                              {job.isActive ? 'Active' : 'Archived'}
                            </span>
                          </div>
                          <p className="text-xs text-[#57534E]">
                            {job.company} · {job.category} · {job.workMode}
                            {job.deadline ? ` · Closes ${job.deadline}` : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <SecondaryButton
                            type="button"
                            onClick={() => void handleToggleJobActive(job)}
                            className="px-2.5 py-1 text-xs"
                          >
                            {job.isActive ? 'Archive' : 'Activate'}
                          </SecondaryButton>
                          <DangerButton
                            type="button"
                            onClick={() => void handleDeleteJobListing(job.id)}
                            aria-label={`Delete ${job.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </DangerButton>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            </div>
          ) : null}

          {tab === 'users' ? (
            <Panel className="overflow-x-auto">
              <h2 className="mb-4 font-display text-base font-semibold text-[#1C1917]">
                Registered Accounts
              </h2>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5DFD3] text-[11px] font-semibold tracking-wider text-[#57534E] uppercase">
                  <tr>
                    <th className="pb-2.5">Name</th>
                    <th className="pb-2.5">Email</th>
                    <th className="pb-2.5">University</th>
                    <th className="pb-2.5">Role</th>
                    <th className="pb-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DFD3]/70">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 font-medium text-[#1C1917]">
                        {u.fullName}
                      </td>
                      <td className="py-3 text-[#57534E]">{u.email}</td>
                      <td className="py-3 text-[#57534E]">
                        {u.university || '—'}
                      </td>
                      <td className="py-3">
                        <span
                          className={`font-mono text-xs font-semibold uppercase ${
                            u.role === 'admin'
                              ? 'text-[#115E59]'
                              : 'text-[#57534E]'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {u.id === user.id ? (
                          <span className="text-xs text-[#78716C]">
                            Current Admin
                          </span>
                        ) : (
                          <SecondaryButton
                            type="button"
                            onClick={() => void handleToggleUserRole(u)}
                            className="px-2.5 py-1 text-xs"
                          >
                            Make {u.role === 'admin' ? 'Student' : 'Admin'}
                          </SecondaryButton>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          ) : null}

          {tab === 'resources' ? (
            <div className="grid gap-6 lg:grid-cols-12">
              <Panel className="h-fit space-y-3 lg:col-span-4">
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Publish Global Resource
                </h2>
                <form onSubmit={handleAddGlobalResource} className="space-y-3">
                  <div>
                    <FieldLabel htmlFor="adm-res-title">Title</FieldLabel>
                    <input
                      id="adm-res-title"
                      type="text"
                      required
                      value={resTitle}
                      onChange={(e) => setResTitle(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <FieldLabel htmlFor="adm-res-cat">Category</FieldLabel>
                      <input
                        id="adm-res-cat"
                        type="text"
                        value={resCat}
                        onChange={(e) => setResCat(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="adm-res-type">Type</FieldLabel>
                      <select
                        id="adm-res-type"
                        value={resType}
                        onChange={(e) => setResType(e.target.value)}
                        className={inputClass}
                      >
                        <option value="Documentation">Documentation</option>
                        <option value="Course">Course</option>
                        <option value="Guide">Guide</option>
                        <option value="Practice">Practice</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <FieldLabel htmlFor="adm-res-url">Official URL</FieldLabel>
                    <input
                      id="adm-res-url"
                      type="url"
                      required
                      value={resUrl}
                      onChange={(e) => setResUrl(e.target.value)}
                      placeholder="https://..."
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="adm-res-desc">Description</FieldLabel>
                    <textarea
                      id="adm-res-desc"
                      rows={2}
                      value={resDesc}
                      onChange={(e) => setResDesc(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <PrimaryButton
                    type="submit"
                    loading={savingRes}
                    className="w-full"
                  >
                    <Plus className="h-4 w-4" />
                    Publish Resource
                  </PrimaryButton>
                </form>
              </Panel>

              <Panel className="lg:col-span-8">
                <h2 className="mb-3 font-display text-base font-semibold text-[#1C1917]">
                  Curated Global Resources
                </h2>
                <div className="divide-y divide-[#E5DFD3]">
                  {data.globalResources.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <a
                          href={r.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="truncate text-sm font-medium text-[#115E59] hover:underline"
                        >
                          {r.title}
                        </a>
                        <p className="text-xs text-[#57534E]">
                          {r.category} · {r.resourceType}
                        </p>
                      </div>
                      <DangerButton
                        type="button"
                        onClick={() => void handleDeleteResource(r.id)}
                        aria-label={`Remove ${r.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </DangerButton>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          ) : null}

          {tab === 'logs' ? (
            <div className="grid gap-6 lg:grid-cols-12">
              <Panel className="lg:col-span-7">
                <h2 className="mb-3 font-display text-base font-semibold text-[#1C1917]">
                  Recent Platform Activity
                </h2>
                <div className="divide-y divide-[#E5DFD3]">
                  {data.recentLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-baseline justify-between gap-3 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[#44403C]">
                          <span className="font-medium text-[#1C1917]">
                            {log.action}
                          </span>
                          {log.details ? ` — ${log.details}` : ''}
                        </p>
                        <p className="text-xs text-[#57534E]">
                          {log.module} · User #{log.userId ?? 'System'}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-[#78716C] tabular-nums">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </Panel>

              <Panel tone="sand" className="space-y-3 lg:col-span-5">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-[#115E59]" />
                  <h2 className="font-display text-base font-semibold text-[#1C1917]">
                    Backup DBMS Port Readiness
                  </h2>
                </div>
                <p className="text-xs leading-relaxed text-[#57534E]">
                  Database connections, Drizzle schema definitions, and backup
                  port interfaces are decoupled in{' '}
                  <code className="font-mono text-[#1C1917]">
                    src/db/backup-port.ts
                  </code>{' '}
                  so a dedicated Backup DBMS module can be attached
                  independently without modifying application modules.
                </p>
                <div className="rounded-md border border-[#E5DFD3] bg-white p-3">
                  <p className="text-xs font-semibold text-[#1C1917]">
                    Registered Tables ({data.backupArchitecture.registeredTables.length})
                  </p>
                  <p className="mt-2 font-mono text-[11px] leading-relaxed text-[#57534E]">
                    {data.backupArchitecture.registeredTables.join(' · ')}
                  </p>
                </div>
              </Panel>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
