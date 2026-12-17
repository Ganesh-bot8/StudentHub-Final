import { GoogleGenAI } from '@google/genai';

export type MentorMode = 'career' | 'dsa' | 'resume' | 'interview' | 'hackathon';

export interface MentorTurn {
  role: 'user' | 'assistant';
  content: string;
}

const MODE_GUIDANCE: Record<MentorMode, string> = {
  career:
    'Focus on career roadmaps, role selection, skill gap analysis, and realistic weekly study milestones.',
  dsa:
    'Focus on algorithmic intuition, time/space complexity analysis, edge cases, and step-by-step hints before full code.',
  resume:
    'Focus on ATS-friendly engineering resume bullets using measurable impact, action verbs, and project framing.',
  interview:
    'Focus on behavioral STAR storytelling, system design trade-offs, and concise technical interview communication.',
  hackathon:
    'Focus on hackathon scoping, MVP architecture, task division, and compelling demo/pitch preparation.',
};

const CAREER_MENTOR_SYSTEM_INSTRUCTION = `
You are Career Mentor inside StudentHub, a structured learning and engineering career platform.

Help students with:
1. Career guidance and role transitions
2. Learning roadmaps and study schedules
3. Programming, DSA, and system design concepts
4. Resume bullets, GitHub repositories, and portfolio framing
5. Internship, placement, and behavioral (STAR) interview preparation

Rules:
- Use clear, direct, encouraging language.
- Provide actionable step-by-step guidance and concrete examples.
- Use fenced code blocks with language tags when sharing code snippets.
- Do not fabricate job openings, salary statistics, or fake URLs.
- Keep responses well-structured with clean headings and bullet lists.
`.trim();

const HACKATHON_ASSISTANT_SYSTEM_INSTRUCTION = `
You are the Hackathon Strategy Assistant inside StudentHub.

Help teams with:
1. Brainstorming realistic hackathon project scopes achievable within event timelines
2. Sharpening problem statements, user value, and demo scripts
3. Breaking down work into frontend, backend, database, and pitch tasks
4. Reviewing submission readiness (README, live demo, pitch deck)

Rules:
- Be concise, pragmatic, and grounded in the team's tech stack and hackathon details.
- Do not invent event prizes, schedules, or external registration links.
`.trim();

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env['GEMINI_API_KEY']?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env['GEMINI_API_KEY']?.trim());
}

export async function generateCareerMentorReply(
  message: string,
  studentContext: string,
  history: MentorTurn[] = [],
  mode: MentorMode = 'career'
): Promise<string> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_MISSING');
  }

  const recentHistory = history.slice(-12);
  const historyBlock =
    recentHistory.length > 0
      ? recentHistory
          .map(
            (turn) =>
              `${turn.role === 'user' ? 'Student' : 'Mentor'}: ${turn.content}`
          )
          .join('\n\n')
      : '';

  const parts = [
    studentContext ? `Student Profile & Workspace Context:\n${studentContext}` : '',
    `Coaching Mode: ${mode.toUpperCase()} — ${MODE_GUIDANCE[mode] || MODE_GUIDANCE.career}`,
    historyBlock ? `Recent Conversation History:\n${historyBlock}` : '',
    `Current Student Message:\n${message}`,
  ].filter(Boolean);

  const interaction = await ai.interactions.create({
    model: 'gemini-3.5-flash-lite',
    input: parts.join('\n\n---\n\n'),
    system_instruction: `${CAREER_MENTOR_SYSTEM_INSTRUCTION}\n\nActive Mode Guidance: ${MODE_GUIDANCE[mode] || MODE_GUIDANCE.career}`,
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('GEMINI_EMPTY');
  }
  return text;
}

export async function generateHackathonAssistantReply(
  message: string,
  workspaceContext: string
): Promise<string> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_MISSING');
  }

  const prompt = workspaceContext
    ? `Team & Hackathon Workspace Context:\n${workspaceContext}\n\nTeam Question:\n${message}`
    : message;

  const interaction = await ai.interactions.create({
    model: 'gemini-3.5-flash-lite',
    input: prompt,
    system_instruction: HACKATHON_ASSISTANT_SYSTEM_INSTRUCTION,
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('GEMINI_EMPTY');
  }
  return text;
}
