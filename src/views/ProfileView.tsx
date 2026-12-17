import React, { useEffect, useState } from 'react';
import { ExternalLink, Plus, X } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { UserProfile } from '../types.ts';
import {
  AuthGateCard,
  FieldLabel,
  PageHeader,
  Panel,
  PrimaryButton,
  SecondaryButton,
  StatusBanner,
  inputClass,
} from '../components/ui.tsx';

export function ProfileView({
  user,
  onUserUpdated,
  onOpenAuth,
}: {
  user: UserProfile | null;
  onUserUpdated: (u: UserProfile) => void;
  onOpenAuth: () => void;
}) {
  const [fullName, setFullName] = useState('');
  const [headline, setHeadline] = useState('');
  const [university, setUniversity] = useState('');
  const [degree, setDegree] = useState('');
  const [branch, setBranch] = useState('');
  const [currentYear, setCurrentYear] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [bio, setBio] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [interestInput, setInterestInput] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [openToTeam, setOpenToTeam] = useState(false);
  const [preferredTeamRole, setPreferredTeamRole] = useState('');

  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setHeadline(user.headline);
    setUniversity(user.university);
    setDegree(user.degree || '');
    setBranch(user.branch || '');
    setCurrentYear(user.currentYear || '');
    setGraduationYear(user.graduationYear);
    setTargetRole(user.targetRole);
    setBio(user.bio);
    setSkills(user.skills);
    setInterests(user.interests || []);
    setGithubUrl(user.githubUrl);
    setLinkedinUrl(user.linkedinUrl);
    setPortfolioUrl(user.portfolioUrl);
    setOpenToTeam(user.openToTeam);
    setPreferredTeamRole(user.preferredTeamRole);
  }, [user]);

  if (!user) {
    return (
      <AuthGateCard
        featureName="Student Profile"
        onOpenAuth={onOpenAuth}
      />
    );
  }

  const addSkill = () => {
    const cleaned = skillInput.trim();
    if (!cleaned || skills.includes(cleaned) || skills.length >= 30) return;
    setSkills([...skills, cleaned]);
    setSkillInput('');
  };

  const addInterest = () => {
    const cleaned = interestInput.trim();
    if (!cleaned || interests.includes(cleaned) || interests.length >= 20) return;
    setInterests([...interests, cleaned]);
    setInterestInput('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          headline,
          university,
          degree,
          branch,
          currentYear,
          graduationYear,
          targetRole,
          bio,
          skills,
          interests,
          githubUrl,
          linkedinUrl,
          portfolioUrl,
          openToTeam,
          preferredTeamRole,
        }),
      });
      onUserUpdated(res.user);
      setStatus({
        type: 'success',
        message: 'Student profile updated in PostgreSQL.',
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to save profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  const academicSummary = [degree, branch, currentYear].filter(Boolean).join(' · ');

  return (
    <div>
      <PageHeader
        eyebrow="Identity & Career Intent"
        title="Student Profile"
        subtitle="Your degree, branch, skills, and interests personalize AI Career Mentor guidance, recommended India Hub opportunities, resume defaults, and teammate discovery."
      />

      {status ? (
        <StatusBanner
          type={status.type}
          message={status.message}
          onDismiss={() => setStatus(null)}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-4">
          <Panel tone="sand" className="space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-[#115E59] font-display text-xl font-semibold text-white">
                {(fullName || user.fullName).charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-display text-lg font-semibold text-[#1C1917]">
                  {fullName || user.fullName}
                </h2>
                <p className="truncate text-xs text-[#57534E]">{user.email}</p>
              </div>
            </div>

            <div className="divide-y divide-[#E5DFD3] border-t border-[#E5DFD3] text-xs">
              <div className="flex justify-between gap-2 py-2.5">
                <span className="text-[#78716C]">Role</span>
                <span className="font-medium text-[#1C1917]">
                  {user.role === 'admin' ? 'Administrator' : 'Student'}
                </span>
              </div>
              <div className="flex justify-between gap-2 py-2.5">
                <span className="text-[#78716C]">Target Track</span>
                <span className="text-right font-medium text-[#1C1917]">
                  {targetRole || 'Not set'}
                </span>
              </div>
              <div className="flex justify-between gap-2 py-2.5">
                <span className="text-[#78716C]">Program</span>
                <span className="text-right font-medium text-[#1C1917]">
                  {academicSummary || 'Not set'}
                </span>
              </div>
              <div className="flex justify-between gap-2 py-2.5">
                <span className="text-[#78716C]">College</span>
                <span className="text-right font-medium text-[#1C1917]">
                  {university || 'Not set'}
                  {graduationYear ? ` · ${graduationYear}` : ''}
                </span>
              </div>
              <div className="flex justify-between gap-2 py-2.5">
                <span className="text-[#78716C]">Hackathon Status</span>
                <span
                  className={`text-right font-medium ${
                    openToTeam ? 'text-[#115E59]' : 'text-[#57534E]'
                  }`}
                >
                  {openToTeam
                    ? `Open (${preferredTeamRole || 'Builder'})`
                    : 'Not listed'}
                </span>
              </div>
            </div>

            {(githubUrl || linkedinUrl || portfolioUrl) && (
              <div className="flex flex-wrap gap-3 border-t border-[#E5DFD3] pt-3 text-xs font-medium">
                {githubUrl ? (
                  <a
                    href={githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#115E59] hover:underline"
                  >
                    GitHub <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
                {linkedinUrl ? (
                  <a
                    href={linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#115E59] hover:underline"
                  >
                    LinkedIn <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
                {portfolioUrl ? (
                  <a
                    href={portfolioUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#C2591C] hover:underline"
                  >
                    Website <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
              </div>
            )}
          </Panel>
        </aside>

        <div className="lg:col-span-8">
          <form onSubmit={handleSave} className="space-y-6">
            <Panel className="space-y-5">
              <h2 className="border-b border-[#E5DFD3] pb-3 font-display text-base font-semibold text-[#1C1917]">
                Academic &amp; Career Details
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="prof-name">Full Name</FieldLabel>
                  <input
                    id="prof-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="prof-target">Target Role</FieldLabel>
                  <input
                    id="prof-target"
                    type="text"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g. Backend Engineer, ML Intern"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <FieldLabel htmlFor="prof-headline">Headline</FieldLabel>
                <input
                  id="prof-headline"
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="B.Tech CSE Junior building distributed APIs and developer tools"
                  className={inputClass}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <FieldLabel htmlFor="prof-degree">Degree</FieldLabel>
                  <input
                    id="prof-degree"
                    type="text"
                    value={degree}
                    onChange={(e) => setDegree(e.target.value)}
                    placeholder="B.Tech / B.E. / BCA"
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="prof-branch">Branch / Stream</FieldLabel>
                  <input
                    id="prof-branch"
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="Computer Science / ECE"
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="prof-year">Current Year</FieldLabel>
                  <select
                    id="prof-year"
                    value={currentYear}
                    onChange={(e) => setCurrentYear(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select year</option>
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="4th Year">4th Year</option>
                    <option value="Final Year">Final Year</option>
                    <option value="Postgraduate">Postgraduate</option>
                    <option value="Graduated / Fresher">Graduated / Fresher</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="prof-uni">
                    University / College
                  </FieldLabel>
                  <input
                    id="prof-uni"
                    type="text"
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    placeholder="IIT / NIT / State University"
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="prof-grad">Graduation Year</FieldLabel>
                  <input
                    id="prof-grad"
                    type="text"
                    value={graduationYear}
                    onChange={(e) => setGraduationYear(e.target.value)}
                    placeholder="2027"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <FieldLabel htmlFor="prof-bio">Bio &amp; Focus</FieldLabel>
                <textarea
                  id="prof-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Summarize your technical interests, coursework, and what you want to build next."
                  className={inputClass}
                />
              </div>
            </Panel>

            <Panel className="space-y-5">
              <h2 className="border-b border-[#E5DFD3] pb-3 font-display text-base font-semibold text-[#1C1917]">
                Skills, Interests &amp; Links
              </h2>

              <div>
                <FieldLabel htmlFor="prof-skill-input">
                  Core Technical Skills
                </FieldLabel>
                <div className="flex gap-2">
                  <input
                    id="prof-skill-input"
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addSkill();
                      }
                    }}
                    placeholder="Add a skill (e.g. TypeScript, PostgreSQL, Python)"
                    className={inputClass}
                  />
                  <SecondaryButton type="button" onClick={addSkill}>
                    <Plus className="h-4 w-4" />
                    Add
                  </SecondaryButton>
                </div>

                {skills.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {skills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1.5 rounded border border-[#D4CCB8] bg-[#FAF8F5] px-2.5 py-1 text-xs font-medium text-[#1C1917]"
                      >
                        {skill}
                        <button
                          type="button"
                          onClick={() =>
                            setSkills(skills.filter((s) => s !== skill))
                          }
                          className="text-[#78716C] hover:text-red-700"
                          aria-label={`Remove ${skill}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <div>
                <FieldLabel htmlFor="prof-interest-input">
                  Opportunity &amp; Domain Interests
                </FieldLabel>
                <div className="flex gap-2">
                  <input
                    id="prof-interest-input"
                    type="text"
                    value={interestInput}
                    onChange={(e) => setInterestInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addInterest();
                      }
                    }}
                    placeholder="e.g. Summer Internships, Open Source, Smart India Hackathon, AI/ML"
                    className={inputClass}
                  />
                  <SecondaryButton type="button" onClick={addInterest}>
                    <Plus className="h-4 w-4" />
                    Add
                  </SecondaryButton>
                </div>

                {interests.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {interests.map((interest) => (
                      <span
                        key={interest}
                        className="inline-flex items-center gap-1.5 rounded border border-[#B8DCD4] bg-[#EEF6F4] px-2.5 py-1 text-xs font-medium text-[#0F4C48]"
                      >
                        {interest}
                        <button
                          type="button"
                          onClick={() =>
                            setInterests(interests.filter((i) => i !== interest))
                          }
                          className="text-[#115E59] hover:text-red-700"
                          aria-label={`Remove ${interest}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <FieldLabel htmlFor="prof-github">GitHub URL</FieldLabel>
                  <input
                    id="prof-github"
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="prof-linkedin">LinkedIn URL</FieldLabel>
                  <input
                    id="prof-linkedin"
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="prof-portfolio">
                    Personal Website
                  </FieldLabel>
                  <input
                    id="prof-portfolio"
                    type="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://..."
                    className={inputClass}
                  />
                </div>
              </div>
            </Panel>

            <Panel className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#1C1917]">
                    Hackathon Teammate Availability
                  </h2>
                  <p className="text-xs text-[#57534E]">
                    Allow signed-in students in Hackathon Hub to discover your
                    skills and invite you to a team.
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#1C1917]">
                  <input
                    type="checkbox"
                    checked={openToTeam}
                    onChange={(e) => setOpenToTeam(e.target.checked)}
                    className="h-4 w-4 rounded border-[#D4CCB8] accent-[#115E59]"
                  />
                  Open to join a team
                </label>
              </div>

              {openToTeam ? (
                <div>
                  <FieldLabel htmlFor="prof-team-role">
                    Preferred Hackathon Role
                  </FieldLabel>
                  <input
                    id="prof-team-role"
                    type="text"
                    value={preferredTeamRole}
                    onChange={(e) => setPreferredTeamRole(e.target.value)}
                    placeholder="Full-Stack Builder, Backend & DB, ML Engineer, UI Designer"
                    className={inputClass}
                  />
                </div>
              ) : null}

              <div className="flex justify-end border-t border-[#E5DFD3] pt-4">
                <PrimaryButton type="submit" loading={saving}>
                  Save Profile Changes
                </PrimaryButton>
              </div>
            </Panel>
          </form>
        </div>
      </div>
    </div>
  );
}
