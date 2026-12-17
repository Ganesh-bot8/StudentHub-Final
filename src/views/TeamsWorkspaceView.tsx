import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Flag,
  LogOut,
  PackageCheck,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { ModuleKey, UserProfile } from '../types.ts';
import { MarkdownText } from '../components/MarkdownText.tsx';
import {
  AccentButton,
  AuthGateCard,
  DangerButton,
  EmptyState,
  FieldLabel,
  LoadingRows,
  Modal,
  PageHeader,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StatusBanner,
  inputClass,
} from '../components/ui.tsx';
import type { HackathonItem } from './HackathonsView.tsx';

interface TeamMemberItem {
  id: number;
  teamId: number;
  userId: number;
  role: string;
  fullName: string;
  preferredTeamRole: string;
  skills: string[];
}

interface TeamTaskItem {
  id: number;
  teamId: number;
  assignedToUserId: number | null;
  title: string;
  assigneeName: string;
  status: string;
  priority: string;
  dueDate: string;
}

interface TeamMilestoneItem {
  id: number;
  teamId: number;
  title: string;
  targetDate: string;
  status: string;
}

interface TeamSubmissionItem {
  id: number;
  teamId: number;
  versionLabel: string;
  repoUrl: string;
  demoUrl: string;
  pitchDeckUrl: string;
  submissionUrl: string;
  notes: string;
  status: string;
  createdAt: string;
}

interface TeamInviteItem {
  id: number;
  teamId: number;
  invitedEmail: string;
  roleOffered: string;
  status: string;
}

interface TeamWorkspace {
  id: number;
  hackathonId: number | null;
  ownerUserId: number;
  name: string;
  inviteCode: string;
  lookingForRoles: string;
  projectTitle: string;
  problemStatement: string;
  techStack: string[];
  repoUrl: string;
  demoUrl: string;
  pitchDeckUrl: string;
  submissionUrl: string;
  submissionStatus: string;
  members: TeamMemberItem[];
  tasks: TeamTaskItem[];
  milestones: TeamMilestoneItem[];
  submissions: TeamSubmissionItem[];
  invitations: TeamInviteItem[];
}

interface IncomingInvite {
  id: number;
  teamId: number;
  roleOffered: string;
  status: string;
  teamName: string;
  projectTitle: string;
}

interface TeammateProfile {
  id: number;
  fullName: string;
  headline: string;
  university: string;
  skills: string[];
  preferredTeamRole: string;
  githubUrl: string;
  linkedinUrl: string;
}

export function TeamsWorkspaceView({
  user,
  onNavigate,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onNavigate: (module: ModuleKey) => void;
  onOpenAuth: () => void;
}) {
  const [tab, setTab] = useState<'teams' | 'teammates'>('teams');
  const [teams, setTeams] = useState<TeamWorkspace[]>([]);
  const [incomingInvites, setIncomingInvites] = useState<IncomingInvite[]>([]);
  const [teammates, setTeammates] = useState<TeammateProfile[]>([]);
  const [hackathons, setHackathons] = useState<HackathonItem[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Create & Join team modals/forms
  const [createOpen, setCreateOpen] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamHackathonId, setNewTeamHackathonId] = useState<string>('');
  const [newTeamProjectTitle, setNewTeamProjectTitle] = useState('');
  const [newTeamRoles, setNewTeamRoles] = useState('');
  const [creatingTeam, setCreatingTeam] = useState(false);

  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [rotatingCode, setRotatingCode] = useState(false);
  const [confirmDeleteTeam, setConfirmDeleteTeam] = useState(false);

  // Active workspace edit state
  const [projectTitle, setProjectTitle] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [techStackText, setTechStackText] = useState('');
  const [lookingForRoles, setLookingForRoles] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [pitchDeckUrl, setPitchDeckUrl] = useState('');
  const [submissionUrl, setSubmissionUrl] = useState('');
  const [submissionStatus, setSubmissionStatus] = useState('Draft');
  const [savingWorkspace, setSavingWorkspace] = useState(false);

  // Submission snapshot modal
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [snapshotVersion, setSnapshotVersion] = useState('');
  const [snapshotNotes, setSnapshotNotes] = useState('');
  const [snapshotStatus, setSnapshotStatus] = useState('Submitted');
  const [recordingSnapshot, setRecordingSnapshot] = useState(false);

  // Invite, Milestone & Task state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Full-Stack Developer');
  const [inviting, setInviting] = useState(false);

  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDate, setMilestoneDate] = useState('');
  const [addingMilestone, setAddingMilestone] = useState(false);

  const [taskTitle, setTaskTitle] = useState('');
  const [taskAssignedUserId, setTaskAssignedUserId] = useState<string>('');
  const [taskPriority, setTaskPriority] = useState('Medium');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [addingTask, setAddingTask] = useState(false);

  // Gemini Hackathon Assistant
  const [assistantPrompt, setAssistantPrompt] = useState('');
  const [assistantReply, setAssistantReply] = useState('');
  const [askingAssistant, setAskingAssistant] = useState(false);

  // Teammates search
  const [teammateQuery, setTeammateQuery] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [teamRes, mateRes, hackRes] = await Promise.all([
        apiFetch<{
          teams: TeamWorkspace[];
          incomingInvitations: IncomingInvite[];
        }>('/api/hackathons/teams'),
        apiFetch<{ teammates: TeammateProfile[] }>('/api/hackathons/teammates'),
        apiFetch<{ hackathons: HackathonItem[] }>('/api/hackathons'),
      ]);
      setTeams(teamRes.teams);
      setIncomingInvites(teamRes.incomingInvitations);
      setTeammates(mateRes.teammates);
      setHackathons(hackRes.hackathons);
      setSelectedTeamId((prev) => {
        if (prev && teamRes.teams.some((t) => t.id === prev)) return prev;
        return teamRes.teams[0]?.id ?? null;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load team workspaces.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeTeam = useMemo(
    () => teams.find((t) => t.id === selectedTeamId) || null,
    [teams, selectedTeamId]
  );

  useEffect(() => {
    if (!activeTeam) return;
    setProjectTitle(activeTeam.projectTitle || '');
    setProblemStatement(activeTeam.problemStatement || '');
    setTechStackText((activeTeam.techStack || []).join(', '));
    setLookingForRoles(activeTeam.lookingForRoles || '');
    setRepoUrl(activeTeam.repoUrl || '');
    setDemoUrl(activeTeam.demoUrl || '');
    setPitchDeckUrl(activeTeam.pitchDeckUrl || '');
    setSubmissionUrl(activeTeam.submissionUrl || '');
    setSubmissionStatus(activeTeam.submissionStatus || 'Draft');
    setTaskAssignedUserId(
      user ? String(user.id) : String(activeTeam.members[0]?.userId ?? '')
    );
    setConfirmDeleteTeam(false);
    setAssistantReply('');
  }, [activeTeam, user]);

  const filteredTeammates = useMemo(() => {
    const q = teammateQuery.trim().toLowerCase();
    if (!q) return teammates;
    return teammates.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.preferredTeamRole.toLowerCase().includes(q) ||
        m.university.toLowerCase().includes(q) ||
        m.skills.some((s) => s.toLowerCase().includes(q))
    );
  }, [teammates, teammateQuery]);

  if (!user) {
    return (
      <AuthGateCard
        featureName="Team Management & Hackathon Workspace"
        onOpenAuth={onOpenAuth}
      />
    );
  }

  const isOwner = activeTeam ? activeTeam.ownerUserId === user.id : false;

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newTeamName.trim().length < 2) return;
    setCreatingTeam(true);
    setError('');
    try {
      const res = await apiFetch<{ team: { id: number; name: string } }>(
        '/api/hackathons/teams',
        {
          method: 'POST',
          body: JSON.stringify({
            name: newTeamName.trim(),
            hackathonId: newTeamHackathonId ? Number(newTeamHackathonId) : null,
            projectTitle: newTeamProjectTitle.trim(),
            lookingForRoles: newTeamRoles.trim(),
          }),
        }
      );
      setCreateOpen(false);
      setNewTeamName('');
      setNewTeamHackathonId('');
      setNewTeamProjectTitle('');
      setNewTeamRoles('');
      setSuccess(`Created team "${res.team.name}".`);
      await loadData();
      setSelectedTeamId(res.team.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create team.');
    } finally {
      setCreatingTeam(false);
    }
  };

  const handleJoinTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoining(true);
    setError('');
    try {
      const res = await apiFetch<{ team: { id: number; name: string } }>(
        '/api/hackathons/teams/join',
        {
          method: 'POST',
          body: JSON.stringify({ inviteCode: joinCode.trim().toUpperCase() }),
        }
      );
      setJoinCode('');
      setSuccess(`Joined team "${res.team.name}".`);
      await loadData();
      setSelectedTeamId(res.team.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join team.');
    } finally {
      setJoining(false);
    }
  };

  const handleRotateCode = async () => {
    if (!activeTeam) return;
    setRotatingCode(true);
    setError('');
    try {
      await apiFetch(`/api/hackathons/teams/${activeTeam.id}/rotate-code`, {
        method: 'POST',
      });
      setSuccess('Generated a fresh 12-character invite code.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rotate invite code.');
    } finally {
      setRotatingCode(false);
    }
  };

  const handleLeaveTeam = async () => {
    if (!activeTeam) return;
    setError('');
    try {
      await apiFetch(`/api/hackathons/teams/${activeTeam.id}/leave`, {
        method: 'POST',
      });
      setSuccess(`Left team "${activeTeam.name}".`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to leave team.');
    }
  };

  const handleDeleteTeam = async () => {
    if (!activeTeam) return;
    setError('');
    try {
      await apiFetch(`/api/hackathons/teams/${activeTeam.id}`, {
        method: 'DELETE',
      });
      setSuccess(`Deleted team "${activeTeam.name}".`);
      setConfirmDeleteTeam(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete team.');
    }
  };

  const handleRespondInvite = async (
    invId: number,
    decision: 'accepted' | 'declined'
  ) => {
    setError('');
    try {
      await apiFetch(`/api/hackathons/teams/invitations/${invId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      setSuccess(
        decision === 'accepted'
          ? 'Invitation accepted. Team added to your workspaces.'
          : 'Invitation declined.'
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to respond.');
    }
  };

  const handleSaveWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeam) return;
    setSavingWorkspace(true);
    setError('');
    setSuccess('');
    try {
      const techStack = techStackText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await apiFetch(`/api/hackathons/teams/${activeTeam.id}/workspace`, {
        method: 'PUT',
        body: JSON.stringify({
          projectTitle,
          problemStatement,
          techStack,
          lookingForRoles,
          repoUrl,
          demoUrl,
          pitchDeckUrl,
          submissionUrl,
          submissionStatus,
        }),
      });
      setSuccess('Hackathon workspace saved.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save workspace.');
    } finally {
      setSavingWorkspace(false);
    }
  };

  const handleRecordSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeam) return;
    setRecordingSnapshot(true);
    setError('');
    try {
      await apiFetch(`/api/hackathons/teams/${activeTeam.id}/submissions`, {
        method: 'POST',
        body: JSON.stringify({
          versionLabel: snapshotVersion.trim(),
          repoUrl,
          demoUrl,
          pitchDeckUrl,
          submissionUrl,
          notes: snapshotNotes,
          status: snapshotStatus,
        }),
      });
      setSnapshotOpen(false);
      setSnapshotVersion('');
      setSnapshotNotes('');
      setSuccess('Recorded versioned submission snapshot.');
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to record submission.'
      );
    } finally {
      setRecordingSnapshot(false);
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeam || !inviteEmail.trim()) return;
    setInviting(true);
    setError('');
    try {
      await apiFetch(`/api/hackathons/teams/${activeTeam.id}/invite`, {
        method: 'POST',
        body: JSON.stringify({
          email: inviteEmail.trim(),
          roleOffered: inviteRole.trim() || 'Member',
        }),
      });
      setInviteEmail('');
      setSuccess('Invitation recorded and teammate notified if registered.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send invite.');
    } finally {
      setInviting(false);
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeam || !milestoneTitle.trim()) return;
    setAddingMilestone(true);
    setError('');
    try {
      await apiFetch(`/api/hackathons/teams/${activeTeam.id}/milestones`, {
        method: 'POST',
        body: JSON.stringify({
          title: milestoneTitle.trim(),
          targetDate: milestoneDate,
          status: 'Pending',
        }),
      });
      setMilestoneTitle('');
      setMilestoneDate('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add milestone.');
    } finally {
      setAddingMilestone(false);
    }
  };

  const handleToggleMilestone = async (m: TeamMilestoneItem) => {
    if (!activeTeam) return;
    const nextStatus = m.status === 'Completed' ? 'Pending' : 'Completed';
    try {
      await apiFetch(
        `/api/hackathons/teams/${activeTeam.id}/milestones/${m.id}`,
        {
          method: 'PUT',
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update milestone.');
    }
  };

  const handleDeleteMilestone = async (milestoneId: number) => {
    if (!activeTeam) return;
    try {
      await apiFetch(
        `/api/hackathons/teams/${activeTeam.id}/milestones/${milestoneId}`,
        { method: 'DELETE' }
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete milestone.');
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeam || !taskTitle.trim()) return;
    setAddingTask(true);
    setError('');
    try {
      const assignedIdNum = taskAssignedUserId ? Number(taskAssignedUserId) : null;
      await apiFetch(`/api/hackathons/teams/${activeTeam.id}/tasks`, {
        method: 'POST',
        body: JSON.stringify({
          title: taskTitle.trim(),
          assignedToUserId:
            assignedIdNum && Number.isInteger(assignedIdNum) ? assignedIdNum : null,
          priority: taskPriority,
          dueDate: taskDueDate,
        }),
      });
      setTaskTitle('');
      setTaskDueDate('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add task.');
    } finally {
      setAddingTask(false);
    }
  };

  const handleUpdateTask = async (
    taskId: number,
    patch: { status?: string; assignedToUserId?: number | null }
  ) => {
    if (!activeTeam) return;
    try {
      await apiFetch(`/api/hackathons/teams/${activeTeam.id}/tasks/${taskId}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update task.');
    }
  };

  const handleDeleteTask = async (taskId: number) => {
    if (!activeTeam) return;
    try {
      await apiFetch(`/api/hackathons/teams/${activeTeam.id}/tasks/${taskId}`, {
        method: 'DELETE',
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete task.');
    }
  };

  const handleAskAssistant = async (promptOverride?: string) => {
    if (!activeTeam) return;
    const promptToSend = (promptOverride ?? assistantPrompt).trim();
    if (!promptToSend) return;
    setAskingAssistant(true);
    setError('');
    try {
      const res = await apiFetch<{ reply: string }>(
        `/api/hackathons/teams/${activeTeam.id}/assistant`,
        {
          method: 'POST',
          body: JSON.stringify({ prompt: promptToSend }),
        }
      );
      setAssistantReply(res.reply);
      if (!promptOverride) setAssistantPrompt('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Hackathon assistant could not respond.'
      );
    } finally {
      setAskingAssistant(false);
    }
  };

  const linkedHackathon = activeTeam?.hackathonId
    ? hackathons.find((h) => h.id === activeTeam.hackathonId)
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Squad Coordination"
        title="Team Management & Hackathon Workspace"
        subtitle="Coordinate squads with 12-character invite codes, assign deliverables to real members, log milestones, snapshot submissions, and consult the Hackathon Assistant."
        action={
          <div className="flex flex-wrap gap-2">
            <div className="flex rounded-md border border-[#D4CCB8] bg-[#F3EFE8] p-1">
              <button
                type="button"
                onClick={() => setTab('teams')}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                  tab === 'teams'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Teams &amp; Workspace ({teams.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('teammates')}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                  tab === 'teammates'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Find Teammates ({teammates.length})
              </button>
            </div>
            <PrimaryButton type="button" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Create Team
            </PrimaryButton>
          </div>
        }
      />

      <StatusBanner type="error" message={error} onDismiss={() => setError('')} />
      <StatusBanner type="success" message={success} onDismiss={() => setSuccess('')} />

      {incomingInvites.length > 0 ? (
        <Panel tone="sand" className="border-[#115E59]/30">
          <h2 className="text-sm font-semibold text-[#1C1917]">
            Incoming Team Invitations
          </h2>
          <div className="mt-3 space-y-2">
            {incomingInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-col justify-between gap-3 rounded-md border border-[#E5DFD3] bg-white p-3 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">
                    {inv.teamName}{' '}
                    <span className="font-normal text-[#115E59]">
                      · Invited as {inv.roleOffered || 'Member'}
                    </span>
                  </p>
                  <p className="text-xs text-[#57534E]">
                    {inv.projectTitle
                      ? `Project: ${inv.projectTitle}`
                      : 'Hackathon team invitation'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <SecondaryButton
                    type="button"
                    onClick={() => handleRespondInvite(inv.id, 'declined')}
                    className="px-3 py-1.5 text-xs"
                  >
                    Decline
                  </SecondaryButton>
                  <PrimaryButton
                    type="button"
                    onClick={() => handleRespondInvite(inv.id, 'accepted')}
                    className="px-3 py-1.5 text-xs"
                  >
                    Accept &amp; Join
                  </PrimaryButton>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      ) : null}

      {loading ? (
        <LoadingRows count={4} />
      ) : tab === 'teammates' ? (
        <div className="space-y-4">
          <Panel tone="sand" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="search"
              value={teammateQuery}
              onChange={(e) => setTeammateQuery(e.target.value)}
              placeholder="Filter teammates by skill, role, or university..."
              className={`${inputClass} sm:max-w-md`}
            />
            <SecondaryButton
              type="button"
              onClick={() => onNavigate('profile')}
              className="text-xs"
            >
              Toggle Your Teammate Visibility in Profile
            </SecondaryButton>
          </Panel>

          {filteredTeammates.length === 0 ? (
            <EmptyState
              title="No teammates currently listed"
              description="Students appear here when they enable 'Open to Hackathon Teams' in their Student Profile."
              action={
                <SecondaryButton
                  type="button"
                  onClick={() => onNavigate('profile')}
                >
                  Open Student Profile
                </SecondaryButton>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredTeammates.map((mate) => (
                <Panel key={mate.id} className="flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#1C1917]">
                      {mate.fullName}
                    </h3>
                    <p className="text-xs font-medium text-[#115E59]">
                      {mate.preferredTeamRole || 'Open to any role'}
                    </p>
                    <p className="mt-1 text-xs text-[#57534E]">
                      {mate.headline || mate.university || 'StudentHub Member'}
                    </p>
                    {mate.skills.length > 0 ? (
                      <p className="mt-2.5 font-mono text-[11px] text-[#78716C]">
                        {mate.skills.slice(0, 6).join(' · ')}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-3 border-t border-[#E5DFD3] pt-3 text-xs">
                    {mate.githubUrl ? (
                      <a
                        href={mate.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#1C1917] hover:text-[#115E59]"
                      >
                        GitHub <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                    {mate.linkedinUrl ? (
                      <a
                        href={mate.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#1C1917] hover:text-[#115E59]"
                      >
                        LinkedIn <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </div>
                </Panel>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <Panel tone="sand" className="space-y-3">
              <h2 className="text-sm font-semibold text-[#1C1917]">
                Join Team with Invite Code
              </h2>
              <form onSubmit={handleJoinTeam} className="flex gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="12-char invite code"
                  maxLength={24}
                  className={`${inputClass} font-mono uppercase`}
                />
                <SecondaryButton type="submit" disabled={joining}>
                  {joining ? 'Joining...' : 'Join'}
                </SecondaryButton>
              </form>
            </Panel>

            <Panel className="space-y-3">
              <h2 className="text-sm font-semibold text-[#1C1917]">
                Your Hackathon Teams
              </h2>
              {teams.length === 0 ? (
                <EmptyState
                  title="No teams yet"
                  description="Create a team or enter a 12-character invite code above to launch a shared hackathon workspace."
                  action={
                    <PrimaryButton
                      type="button"
                      onClick={() => setCreateOpen(true)}
                    >
                      Create First Team
                    </PrimaryButton>
                  }
                />
              ) : (
                <div className="space-y-2">
                  {teams.map((t) => {
                    const selected = t.id === activeTeam?.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTeamId(t.id)}
                        className={`w-full rounded-md border p-3 text-left transition-colors ${
                          selected
                            ? 'border-[#115E59] bg-[#EEF6F4]'
                            : 'border-[#E5DFD3] bg-white hover:bg-[#FAF8F5]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-[#1C1917]">
                            {t.name}
                          </span>
                          <span className="font-mono text-[11px] font-medium text-[#115E59]">
                            {t.submissionStatus}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs text-[#57534E]">
                          {t.projectTitle || 'Untitled project'} ·{' '}
                          {t.members.length} member
                          {t.members.length === 1 ? '' : 's'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </Panel>
          </div>

          <div className="space-y-6 lg:col-span-8">
            {!activeTeam ? (
              <Panel className="py-12 text-center">
                <Users className="mx-auto h-8 w-8 text-[#78716C]" />
                <p className="mt-3 font-display text-base font-semibold text-[#1C1917]">
                  Select or create a team to open its Hackathon Workspace
                </p>
                <p className="mt-1 text-xs text-[#57534E]">
                  Collaborate on project pitch, milestones, deliverables, tasks, and versioned submissions.
                </p>
              </Panel>
            ) : (
              <>
                <Panel className="space-y-4">
                  <div className="flex flex-col gap-3 border-b border-[#E5DFD3] pb-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[#1C1917]">
                        {activeTeam.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#57534E]">
                        {linkedHackathon
                          ? `Event: ${linkedHackathon.title} (Submission closes: ${linkedHackathon.submissionDeadline || linkedHackathon.endDate})`
                          : 'Independent Hackathon Workspace'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(activeTeam.inviteCode);
                          setCopiedCode(true);
                          setTimeout(() => setCopiedCode(false), 1800);
                        }}
                        className="inline-flex items-center gap-2 rounded-md border border-[#D4CCB8] bg-[#FAF8F5] px-3 py-1.5 font-mono text-xs font-semibold text-[#1C1917] hover:bg-[#F3EFE8]"
                      >
                        {activeTeam.inviteCode}
                        {copiedCode ? (
                          <Check className="h-3.5 w-3.5 text-[#115E59]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-[#57534E]" />
                        )}
                      </button>

                      {isOwner ? (
                        <SecondaryButton
                          type="button"
                          onClick={handleRotateCode}
                          disabled={rotatingCode}
                          className="px-2.5 py-1.5 text-xs"
                          title="Generate new invite code"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Rotate
                        </SecondaryButton>
                      ) : (
                        <DangerButton type="button" onClick={handleLeaveTeam}>
                          <LogOut className="h-3.5 w-3.5" />
                          Leave
                        </DangerButton>
                      )}

                      {isOwner && !confirmDeleteTeam ? (
                        <DangerButton
                          type="button"
                          onClick={() => setConfirmDeleteTeam(true)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </DangerButton>
                      ) : null}
                    </div>
                  </div>

                  {confirmDeleteTeam ? (
                    <div className="flex flex-col justify-between gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-900 sm:flex-row sm:items-center">
                      <span>
                        Permanently delete team <strong>{activeTeam.name}</strong> and all milestones, tasks, and snapshots?
                      </span>
                      <div className="flex gap-2">
                        <SecondaryButton
                          type="button"
                          onClick={() => setConfirmDeleteTeam(false)}
                          className="px-2.5 py-1 text-xs"
                        >
                          Cancel
                        </SecondaryButton>
                        <DangerButton type="button" onClick={handleDeleteTeam}>
                          Confirm Delete
                        </DangerButton>
                      </div>
                    </div>
                  ) : null}

                  <form onSubmit={handleSaveWorkspace} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <FieldLabel htmlFor="ws-title">Project Title</FieldLabel>
                        <input
                          id="ws-title"
                          type="text"
                          value={projectTitle}
                          onChange={(e) => setProjectTitle(e.target.value)}
                          placeholder="e.g. GridPulse Energy Router"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor="ws-status">
                          Submission Status
                        </FieldLabel>
                        <select
                          id="ws-status"
                          value={submissionStatus}
                          onChange={(e) => setSubmissionStatus(e.target.value)}
                          className={inputClass}
                        >
                          <option value="Draft">Draft</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Ready for Review">
                            Ready for Review
                          </option>
                          <option value="Submitted">Submitted</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <FieldLabel htmlFor="ws-problem">
                        Problem Statement &amp; Solution Summary
                      </FieldLabel>
                      <textarea
                        id="ws-problem"
                        rows={3}
                        value={problemStatement}
                        onChange={(e) => setProblemStatement(e.target.value)}
                        placeholder="Describe the user problem, target impact, and architecture."
                        className={inputClass}
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <FieldLabel htmlFor="ws-stack">
                          Tech Stack (comma-separated)
                        </FieldLabel>
                        <input
                          id="ws-stack"
                          type="text"
                          value={techStackText}
                          onChange={(e) => setTechStackText(e.target.value)}
                          placeholder="React, TypeScript, PostgreSQL, Gemini"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor="ws-roles">
                          Open Roles Needed
                        </FieldLabel>
                        <input
                          id="ws-roles"
                          type="text"
                          value={lookingForRoles}
                          onChange={(e) => setLookingForRoles(e.target.value)}
                          placeholder="UI/UX Designer, ML Engineer"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor="ws-repo">Repository URL</FieldLabel>
                        <input
                          id="ws-repo"
                          type="url"
                          value={repoUrl}
                          onChange={(e) => setRepoUrl(e.target.value)}
                          placeholder="https://github.com/..."
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor="ws-demo">Live Demo URL</FieldLabel>
                        <input
                          id="ws-demo"
                          type="url"
                          value={demoUrl}
                          onChange={(e) => setDemoUrl(e.target.value)}
                          placeholder="https://demo.app"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor="ws-pitch">Pitch Deck URL</FieldLabel>
                        <input
                          id="ws-pitch"
                          type="url"
                          value={pitchDeckUrl}
                          onChange={(e) => setPitchDeckUrl(e.target.value)}
                          placeholder="https://docs.google.com/presentation/..."
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor="ws-sub">
                          Official Submission URL
                        </FieldLabel>
                        <input
                          id="ws-sub"
                          type="url"
                          value={submissionUrl}
                          onChange={(e) => setSubmissionUrl(e.target.value)}
                          placeholder="https://devpost.com/software/..."
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap justify-end gap-2">
                      <SecondaryButton
                        type="button"
                        onClick={() => setSnapshotOpen(true)}
                      >
                        <PackageCheck className="h-4 w-4 text-[#C2591C]" />
                        Record Submission Snapshot
                      </SecondaryButton>
                      <PrimaryButton type="submit" loading={savingWorkspace}>
                        Save Workspace
                      </PrimaryButton>
                    </div>
                  </form>
                </Panel>

                {activeTeam.submissions.length > 0 ? (
                  <Panel tone="sand" className="space-y-3">
                    <h3 className="font-display text-base font-semibold text-[#1C1917]">
                      Submission History ({activeTeam.submissions.length})
                    </h3>
                    <div className="divide-y divide-[#E5DFD3]">
                      {activeTeam.submissions.map((sub) => (
                        <div
                          key={sub.id}
                          className="flex flex-col justify-between gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="text-sm font-semibold text-[#1C1917]">
                              <span className="font-mono text-[#115E59]">
                                {sub.versionLabel}
                              </span>{' '}
                              · {sub.status}
                            </p>
                            {sub.notes ? (
                              <p className="text-xs text-[#57534E]">{sub.notes}</p>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#115E59]">
                            {sub.repoUrl ? (
                              <a
                                href={sub.repoUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:underline"
                              >
                                Repo
                              </a>
                            ) : null}
                            {sub.demoUrl ? (
                              <a
                                href={sub.demoUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:underline"
                              >
                                Demo
                              </a>
                            ) : null}
                            {sub.submissionUrl ? (
                              <a
                                href={sub.submissionUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:underline"
                              >
                                Portal
                              </a>
                            ) : null}
                            <span className="font-mono text-[11px] text-[#78716C] tabular-nums">
                              {new Date(sub.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Panel>
                ) : null}

                <div className="grid gap-6 md:grid-cols-2">
                  <Panel className="space-y-4">
                    <h3 className="font-display text-base font-semibold text-[#1C1917]">
                      Team Members &amp; Invitations
                    </h3>
                    <div className="divide-y divide-[#E5DFD3]">
                      {activeTeam.members.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between py-2.5 first:pt-0"
                        >
                          <div>
                            <p className="text-sm font-medium text-[#1C1917]">
                              {m.fullName}
                            </p>
                            <p className="text-xs text-[#57534E]">
                              {m.preferredTeamRole || m.role}
                            </p>
                          </div>
                          <span className="font-mono text-[11px] font-medium text-[#115E59]">
                            {m.role}
                          </span>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={handleSendInvite}
                      className="space-y-2 border-t border-[#E5DFD3] pt-3"
                    >
                      <FieldLabel htmlFor="invite-email">
                        Invite Teammate by Email
                      </FieldLabel>
                      <input
                        id="invite-email"
                        type="email"
                        required
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="teammate@university.edu"
                        className={inputClass}
                      />
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={inviteRole}
                          onChange={(e) => setInviteRole(e.target.value)}
                          placeholder="Role offered (e.g. ML Engineer)"
                          className={inputClass}
                          aria-label="Role offered"
                        />
                        <SecondaryButton type="submit" disabled={inviting}>
                          <UserPlus className="h-4 w-4" />
                          Invite
                        </SecondaryButton>
                      </div>
                    </form>

                    {activeTeam.invitations.length > 0 ? (
                      <div className="space-y-1 text-xs text-[#57534E]">
                        <p className="font-semibold text-[#1C1917]">
                          Sent Invitations
                        </p>
                        {activeTeam.invitations.map((inv) => (
                          <div
                            key={inv.id}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate">
                              {inv.invitedEmail} ({inv.roleOffered || 'Member'})
                            </span>
                            <span className="font-mono text-[11px] capitalize text-[#78716C]">
                              {inv.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </Panel>

                  <Panel className="space-y-4">
                    <div className="flex items-center gap-2">
                      <Flag className="h-4 w-4 text-[#C2591C]" />
                      <h3 className="font-display text-base font-semibold text-[#1C1917]">
                        Sprint Milestones
                      </h3>
                    </div>

                    <form onSubmit={handleAddMilestone} className="space-y-2">
                      <input
                        type="text"
                        required
                        value={milestoneTitle}
                        onChange={(e) => setMilestoneTitle(e.target.value)}
                        placeholder="e.g. Working API integration & demo script"
                        className={inputClass}
                      />
                      <div className="flex gap-2">
                        <input
                          type="date"
                          value={milestoneDate}
                          onChange={(e) => setMilestoneDate(e.target.value)}
                          className={inputClass}
                          aria-label="Milestone target date"
                        />
                        <PrimaryButton type="submit" loading={addingMilestone}>
                          Add
                        </PrimaryButton>
                      </div>
                    </form>

                    {activeTeam.milestones.length === 0 ? (
                      <p className="py-3 text-center text-xs text-[#78716C]">
                        No milestones added yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E5DFD3]">
                        {activeTeam.milestones.map((ms) => (
                          <div
                            key={ms.id}
                            className="flex items-center justify-between gap-2 py-2.5"
                          >
                            <label className="flex min-w-0 cursor-pointer items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={ms.status === 'Completed'}
                                onChange={() => handleToggleMilestone(ms)}
                                className="h-4 w-4 accent-[#115E59]"
                              />
                              <div className="min-w-0">
                                <p
                                  className={`truncate text-sm ${
                                    ms.status === 'Completed'
                                      ? 'text-[#78716C] line-through'
                                      : 'font-medium text-[#1C1917]'
                                  }`}
                                >
                                  {ms.title}
                                </p>
                                {ms.targetDate ? (
                                  <p className="font-mono text-[11px] text-[#78716C] tabular-nums">
                                    Due {ms.targetDate}
                                  </p>
                                ) : null}
                              </div>
                            </label>
                            <button
                              type="button"
                              onClick={() => handleDeleteMilestone(ms.id)}
                              className="rounded p-1 text-[#78716C] hover:text-red-700"
                              aria-label="Delete milestone"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>
                </div>

                <Panel className="space-y-4">
                  <h3 className="font-display text-base font-semibold text-[#1C1917]">
                    Team Task Assignments
                  </h3>
                  <form onSubmit={handleAddTask} className="grid gap-2 sm:grid-cols-12">
                    <input
                      type="text"
                      required
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      placeholder="Add sprint deliverable..."
                      className={`${inputClass} sm:col-span-5`}
                    />
                    <select
                      value={taskAssignedUserId}
                      onChange={(e) => setTaskAssignedUserId(e.target.value)}
                      aria-label="Assign to team member"
                      className={`${inputClass} sm:col-span-3`}
                    >
                      {activeTeam.members.map((m) => (
                        <option key={m.userId} value={m.userId}>
                          {m.fullName}
                        </option>
                      ))}
                    </select>
                    <select
                      value={taskPriority}
                      onChange={(e) => setTaskPriority(e.target.value)}
                      aria-label="Task priority"
                      className={`${inputClass} sm:col-span-2`}
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                    <PrimaryButton
                      type="submit"
                      loading={addingTask}
                      className="sm:col-span-2"
                    >
                      Add Task
                    </PrimaryButton>
                  </form>

                  {activeTeam.tasks.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#78716C]">
                      No team tasks assigned yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E5DFD3]">
                      {activeTeam.tasks.map((task) => (
                        <div
                          key={task.id}
                          className="flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#1C1917]">
                              {task.title}
                            </p>
                            <p className="font-mono text-[11px] text-[#57534E]">
                              {task.priority}
                              {task.dueDate ? ` · Due ${task.dueDate}` : ''}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <select
                              value={task.assignedToUserId ?? ''}
                              onChange={(e) =>
                                handleUpdateTask(task.id, {
                                  assignedToUserId: e.target.value
                                    ? Number(e.target.value)
                                    : null,
                                })
                              }
                              aria-label="Assignee"
                              className="rounded border border-[#D4CCB8] bg-white px-2 py-1 text-xs text-[#1C1917]"
                            >
                              <option value="">Unassigned</option>
                              {activeTeam.members.map((m) => (
                                <option key={m.userId} value={m.userId}>
                                  {m.fullName}
                                </option>
                              ))}
                            </select>
                            <select
                              value={task.status}
                              onChange={(e) =>
                                handleUpdateTask(task.id, { status: e.target.value })
                              }
                              aria-label="Task status"
                              className="rounded border border-[#D4CCB8] bg-white px-2 py-1 text-xs text-[#1C1917]"
                            >
                              <option value="Todo">Todo</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Done">Done</option>
                            </select>
                            <DangerButton
                              type="button"
                              onClick={() => handleDeleteTask(task.id)}
                              aria-label="Delete task"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </DangerButton>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Panel>

                <Panel tone="sand" className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#C2591C]" />
                    <h3 className="font-display text-base font-semibold text-[#1C1917]">
                      Hackathon Strategy Assistant
                    </h3>
                  </div>
                  <p className="text-xs leading-relaxed text-[#57534E]">
                    Generates tailored architecture scoping, 24-hour sprint plans, and judge pitch feedback using your active project details.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      'Refine our problem statement and 2-minute demo pitch',
                      'Break our MVP into a 24-hour hackathon build schedule',
                      'Identify judging risks and missing deliverables',
                    ].map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        disabled={askingAssistant}
                        onClick={() => handleAskAssistant(starter)}
                        className="rounded-md border border-[#D4CCB8] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#115E59] hover:text-[#115E59]"
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAskAssistant();
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={assistantPrompt}
                      onChange={(e) => setAssistantPrompt(e.target.value)}
                      placeholder="Ask for architecture tradeoffs, demo script, or pitch critique..."
                      className={inputClass}
                    />
                    <AccentButton type="submit" loading={askingAssistant}>
                      <Send className="h-4 w-4" />
                      Ask
                    </AccentButton>
                  </form>
                  {assistantReply ? (
                    <div className="rounded-md border border-[#E5DFD3] bg-white p-4">
                      <MarkdownText content={assistantReply} />
                    </div>
                  ) : null}
                </Panel>
              </>
            )}
          </div>
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Hackathon Team"
      >
        <form onSubmit={handleCreateTeam} className="space-y-4">
          <div>
            <FieldLabel htmlFor="ct-name">Team Name</FieldLabel>
            <input
              id="ct-name"
              type="text"
              required
              minLength={2}
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              placeholder="e.g. ByteBuilders"
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="ct-hack">
              Link to Listed Hackathon (optional)
            </FieldLabel>
            <select
              id="ct-hack"
              value={newTeamHackathonId}
              onChange={(e) => setNewTeamHackathonId(e.target.value)}
              className={inputClass}
            >
              <option value="">Independent / Not linked yet</option>
              {hackathons.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.title} ({h.startDate})
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="ct-proj">Initial Project Title</FieldLabel>
            <input
              id="ct-proj"
              type="text"
              value={newTeamProjectTitle}
              onChange={(e) => setNewTeamProjectTitle(e.target.value)}
              placeholder="Working project name"
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="ct-roles">Roles Looking For</FieldLabel>
            <input
              id="ct-roles"
              type="text"
              value={newTeamRoles}
              onChange={(e) => setNewTeamRoles(e.target.value)}
              placeholder="Frontend, Backend, ML"
              className={inputClass}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setCreateOpen(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" loading={creatingTeam}>
              Create Team
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      <Modal
        open={snapshotOpen}
        onClose={() => setSnapshotOpen(false)}
        title="Record Submission Snapshot"
      >
        <form onSubmit={handleRecordSubmission} className="space-y-3.5">
          <p className="text-xs leading-relaxed text-[#57534E]">
            Saves an immutable versioned record of your current repository, demo, pitch deck, and official portal URLs.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="snap-ver">Version Label (optional)</FieldLabel>
              <input
                id="snap-ver"
                type="text"
                value={snapshotVersion}
                onChange={(e) => setSnapshotVersion(e.target.value)}
                placeholder="Auto (e.g. v1, v2)"
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="snap-status">Snapshot Status</FieldLabel>
              <select
                id="snap-status"
                value={snapshotStatus}
                onChange={(e) => setSnapshotStatus(e.target.value)}
                className={inputClass}
              >
                <option value="Ready for Review">Ready for Review</option>
                <option value="Submitted">Submitted</option>
              </select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="snap-notes">Release / Submission Notes</FieldLabel>
            <textarea
              id="snap-notes"
              rows={3}
              value={snapshotNotes}
              onChange={(e) => setSnapshotNotes(e.target.value)}
              placeholder="What was completed in this milestone or final hackathon submission..."
              className={inputClass}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setSnapshotOpen(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" loading={recordingSnapshot}>
              Save Snapshot
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
