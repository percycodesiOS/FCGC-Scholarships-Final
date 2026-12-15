import { env } from 'cloudflare:workers';
import { cookies } from 'next/headers';
import { editorUser } from './auth';
import {
  base64Decode,
  base64Encode,
  deriveAesGcmKey,
  hashPasscode,
  randomHex,
  verifyPasscode,
  verifyScoreSession,
} from './security';

const encoder = new TextEncoder();

export const SCORE_COOKIE_SECURE = '__Secure-fcgc-score';
export const SCORE_COOKIE_DEV = 'fcgc-score';
export const SCORE_DATA_KEY = 'scholarship/private/score-portal-v3.json';

export const RUBRIC_COLORS = [
  '#153d34',
  '#256455',
  '#497c66',
  '#a48954',
  '#cfb070',
  '#355c7d',
  '#6c5b7b',
  '#8c5a3c',
  '#2e7d6b',
  '#7c6a46',
  '#3e5c52',
  '#b68d40',
];

export type RubricCriterion = {
  key: string;
  label: string;
  shortLabel: string;
  description: string;
  max: number;
  step: number;
  color: string;
};

export type AwardTier = {
  label: string;
  minPct: number;
  tone: 'top' | 'strong' | 'merit';
};

export type ScoreRubric = {
  title: string;
  year: string;
  criteria: RubricCriterion[];
  tiers: AwardTier[];
};

export type CommitteeSeatStored = {
  id: string;
  name: string;
  email: string;
  role: 'chair' | 'member';
  pinSalt: string;
  pinHash: string;
  active: boolean;
  lastLoginAt?: string;
};

export type PublicCommitteeSeat = {
  id: string;
  name: string;
  email: string;
  role: 'chair' | 'member';
  active: boolean;
  lastLoginAt?: string;
};

export type ReviewerScoreEntry = {
  values: Record<string, number>;
  note: string;
  interviewImpact?: string;
  updatedAt: string;
  reviewerName: string;
};

export type ApplicantScoreProfile = {
  fafsaScore: string;
  highSchool: string;
  hsGraduation: string;
  testScores: string;
  gpaHs: string;
  college: string;
  gpaCollege: string;
  careerChoice: string;
  clubRole: string;
  source: 'submitted' | 'sample' | 'manual';
  reference?: string;
  submittedAt?: string;
};

export type ApplicantAwards = {
  interviewImpact: string;
  committeeSummary: string;
  award2025: number | null;
  award2026: number | null;
  award2027: number | null;
};

export type ScoreApplicant = {
  id: string;
  name: string;
  affiliation: string;
  profile: ApplicantScoreProfile;
  awards: ApplicantAwards;
  scoresBySeat: Record<string, ReviewerScoreEntry>;
};

export type ActivityEntry = {
  at: string;
  actor: string;
  action: string;
};

export type ScorePortalData = {
  version: 3;
  updatedAt: string;
  rubric: ScoreRubric;
  seats: CommitteeSeatStored[];
  applicants: ScoreApplicant[];
  activityLog: ActivityEntry[];
};

export type PublicScorePortalData = Omit<ScorePortalData, 'seats'> & {
  seats: PublicCommitteeSeat[];
};

export type ActiveScoreSession = {
  seatId: string;
  name: string;
  email: string;
  role: 'chair' | 'member';
  provider: 'passcode' | 'microsoft';
};

type EncryptedEnvelope = {
  v: 2;
  iv: string;
  data: string;
};

export const INITIAL_COMMITTEE_ACCOUNTS = [
  { id: 'seat-kenny', name: 'Kenny Macek', email: 'kmacek715@gmail.com', role: 'chair' as const, code: 'FCGC-KENNY27' },
  { id: 'seat-janet', name: 'Janet Macek', email: 'jmacek3@gmail.com', role: 'chair' as const, code: 'FCGC-JANET27' },
  {
    id: 'seat-scoring-reviewer',
    name: 'Scoring System Reviewer',
    email: 'reviewer@foxchapelgolfclub.com',
    role: 'member' as const,
    code: 'FCGC-SCORE27',
  },
  { id: 'seat-member-1', name: 'Committee Member 1', email: 'member1@foxchapelgolfclub.com', role: 'member' as const, code: 'FCGC-2027A' },
];

/**
 * Official Fox Chapel Golf Club Scholarship Foundation 35-Point Scoring Rubric.
 */
export function defaultRubric(): ScoreRubric {
  return {
    title: 'Scholarship Applicants Scoring',
    year: '2027',
    criteria: [
      {
        key: 'grades_scores',
        label: 'Grades / Scores',
        shortLabel: 'Grades/Scores',
        description: 'High school and college GPA, SAT/ACT scores, and overall academic rigor.',
        max: 5,
        step: 0.5,
        color: RUBRIC_COLORS[0],
      },
      {
        key: 'other_activities',
        label: 'Other Activities',
        shortLabel: 'Activities',
        description: 'Athletics, clubs, music, arts, honors, leadership, and community service.',
        max: 5,
        step: 0.5,
        color: RUBRIC_COLORS[1],
      },
      {
        key: 'work_experience',
        label: 'Work Experience',
        shortLabel: 'Work Exp.',
        description: 'Club employment or caddie record, other jobs, hours/rounds, and dependability.',
        max: 5,
        step: 0.5,
        color: RUBRIC_COLORS[2],
      },
      {
        key: 'financial_need',
        label: 'Perceived Financial Need',
        shortLabel: 'Financial Need',
        description: 'FAFSA Student Aid Index (SAI), net cost gap, family context, and scholarship impact.',
        max: 10,
        step: 0.5,
        color: RUBRIC_COLORS[3],
      },
      {
        key: 'essay_recs',
        label: 'Essay & Recs',
        shortLabel: 'Essay & Recs',
        description: 'Personal essay depth, goals, writing clarity, and outside recommendation strength.',
        max: 10,
        step: 0.5,
        color: RUBRIC_COLORS[4],
      },
    ],
    tiers: [
      { label: 'Top Award Tier (32+)', minPct: 91, tone: 'top' },
      { label: 'Strong Finalist (28-31.5)', minPct: 80, tone: 'strong' },
      { label: 'Merit Consideration', minPct: 0, tone: 'merit' },
    ],
  };
}

export function emptyProfile(source: 'submitted' | 'sample' | 'manual' = 'manual'): ApplicantScoreProfile {
  return {
    fafsaScore: '',
    highSchool: '',
    hsGraduation: '',
    testScores: '',
    gpaHs: '',
    college: '',
    gpaCollege: '',
    careerChoice: '',
    clubRole: '',
    source,
  };
}

export function emptyAwards(): ApplicantAwards {
  return {
    interviewImpact: '',
    committeeSummary: '',
    award2025: null,
    award2026: null,
    award2027: null,
  };
}

/**
 * Fictional sample applicants ONLY (zero real student records) demonstrating the exact
 * Fox Chapel left-hand profile columns + right-hand 35-point scoring layout.
 */
export function defaultApplicants(): ScoreApplicant[] {
  const sampleTime1 = '2026-12-14T18:15:00.000Z';
  const sampleTime2 = '2026-12-14T18:40:00.000Z';
  return [
    {
      id: 'sample-1',
      name: 'Jordan Brooks (Sample)',
      affiliation: 'Caddie · Mechanical Engineering',
      profile: {
        fafsaScore: '14250',
        highSchool: 'Fox Chapel Area HS',
        hsGraduation: '2025',
        testScores: 'SAT 1360',
        gpaHs: '4.1',
        college: 'University of Pittsburgh',
        gpaCollege: '3.8',
        careerChoice: 'Mechanical Engineering',
        clubRole: 'Caddie (3 seasons)',
        source: 'sample',
      },
      awards: {
        interviewImpact: 'Strong interview presence',
        committeeSummary: 'Caddie for 3 seasons; clear engineering goals and documented gap.',
        award2025: 3500,
        award2026: 5000,
        award2027: 6000,
      },
      scoresBySeat: {
        'seat-scoring-reviewer': {
          values: { grades_scores: 5, other_activities: 5, work_experience: 4.5, financial_need: 9.5, essay_recs: 9.5 },
          note: 'Consistent caddie work ethic and standout outside recommendation.',
          interviewImpact: 'Strong interview presence',
          updatedAt: sampleTime1,
          reviewerName: 'Scoring System Reviewer',
        },
        'seat-janet': {
          values: { grades_scores: 5, other_activities: 4.5, work_experience: 5, financial_need: 9, essay_recs: 9.5 },
          note: 'Thoughtful answers on balancing work and college engineering courses.',
          interviewImpact: 'Strong interview presence',
          updatedAt: sampleTime2,
          reviewerName: 'Janet Macek',
        },
      },
    },
    {
      id: 'sample-2',
      name: 'Taylor Hayes (Sample)',
      affiliation: 'Club Employee · Pediatric Nursing',
      profile: {
        fafsaScore: '4800',
        highSchool: 'North Allegheny HS',
        hsGraduation: '2024',
        testScores: 'ACT 29',
        gpaHs: '4.0',
        college: 'Duquesne University',
        gpaCollege: '3.9',
        careerChoice: 'Pediatric Nursing',
        clubRole: 'Banquet Server (2 years)',
        source: 'sample',
      },
      awards: {
        interviewImpact: 'Excellent interview',
        committeeSummary: 'Banquet server 2 years; high financial need and strong clinical mentor reference.',
        award2025: 4000,
        award2026: 6000,
        award2027: 7000,
      },
      scoresBySeat: {
        'seat-scoring-reviewer': {
          values: { grades_scores: 5, other_activities: 5, work_experience: 5, financial_need: 10, essay_recs: 9.5 },
          note: 'Very clear financial need and compelling personal essay.',
          interviewImpact: 'Excellent interview',
          updatedAt: sampleTime1,
          reviewerName: 'Scoring System Reviewer',
        },
      },
    },
    {
      id: 'sample-3',
      name: 'Morgan Ellis (Sample)',
      affiliation: 'Child of Employee · Early Education',
      profile: {
        fafsaScore: '38400',
        highSchool: 'Shaler Area HS',
        hsGraduation: '2027',
        testScores: 'SAT 1210',
        gpaHs: '3.85',
        college: 'Slippery Rock University',
        gpaCollege: '—',
        careerChoice: 'Early / Special Education',
        clubRole: 'Child of Employee',
        source: 'sample',
      },
      awards: {
        interviewImpact: 'Warm, articulate',
        committeeSummary: 'Summer camp counselor and youth volunteer; entering freshman year.',
        award2025: null,
        award2026: null,
        award2027: 4000,
      },
      scoresBySeat: {
        'seat-scoring-reviewer': {
          values: { grades_scores: 4.5, other_activities: 5, work_experience: 4, financial_need: 8, essay_recs: 9 },
          note: 'Great community involvement and clear path toward teaching.',
          interviewImpact: 'Warm, articulate',
          updatedAt: sampleTime1,
          reviewerName: 'Scoring System Reviewer',
        },
      },
    },
    {
      id: 'sample-4',
      name: 'Casey Reed (Sample)',
      affiliation: 'Club Employee · Finance & Analytics',
      profile: {
        fafsaScore: '64200',
        highSchool: 'Pine-Richland HS',
        hsGraduation: '2025',
        testScores: 'SAT 1390',
        gpaHs: '4.2',
        college: 'Penn State University',
        gpaCollege: '3.7',
        careerChoice: 'Finance / Analytics',
        clubRole: 'Pool & Snack Stand',
        source: 'sample',
      },
      awards: {
        interviewImpact: 'Prepared and poised',
        committeeSummary: 'Pool staff 2 seasons; strong academic record, lower financial gap.',
        award2025: null,
        award2026: 2500,
        award2027: 3000,
      },
      scoresBySeat: {
        'seat-scoring-reviewer': {
          values: { grades_scores: 5, other_activities: 4.5, work_experience: 4.5, financial_need: 6.5, essay_recs: 9 },
          note: 'Strong grades and reliable Club employee; moderate financial need.',
          interviewImpact: 'Prepared and poised',
          updatedAt: sampleTime1,
          reviewerName: 'Scoring System Reviewer',
        },
      },
    },
  ];
}

function normalizeApplicant(app: Partial<ScoreApplicant>): ScoreApplicant {
  return {
    id: app.id || `app-${randomHex(4)}`,
    name: app.name || 'Unnamed Applicant',
    affiliation: app.affiliation || '',
    profile: {
      ...emptyProfile(app.profile?.source || 'manual'),
      ...(app.profile || {}),
    },
    awards: {
      ...emptyAwards(),
      ...(app.awards || {}),
    },
    scoresBySeat: app.scoresBySeat || {},
  };
}

async function createInitialPortalData(): Promise<ScorePortalData> {
  const now = new Date().toISOString();
  const seats: CommitteeSeatStored[] = [];
  for (const acc of INITIAL_COMMITTEE_ACCOUNTS) {
    const salt = randomHex(16);
    const hash = await hashPasscode(acc.code, salt);
    seats.push({
      id: acc.id,
      name: acc.name,
      email: acc.email,
      role: acc.role,
      pinSalt: salt,
      pinHash: hash,
      active: true,
    });
  }
  return {
    version: 3,
    updatedAt: now,
    rubric: defaultRubric(),
    seats,
    applicants: defaultApplicants(),
    activityLog: [
      {
        at: now,
        actor: 'System',
        action: 'Initialized encrypted 35-point Fox Chapel scoring portal with sample preview rows (zero student PDFs stored).',
      },
    ],
  };
}

async function encryptPortalData(data: ScorePortalData): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aesKey = await deriveAesGcmKey('score-storage');
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoder.encode(JSON.stringify(data)),
  );
  const envelope: EncryptedEnvelope = {
    v: 2,
    iv: base64Encode(iv),
    data: base64Encode(new Uint8Array(cipher)),
  };
  return JSON.stringify(envelope);
}

async function decryptPortalData(rawText: string): Promise<ScorePortalData> {
  const envelope = JSON.parse(rawText) as EncryptedEnvelope;
  const iv = new Uint8Array(base64Decode(envelope.iv));
  const data = new Uint8Array(base64Decode(envelope.data));
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    await deriveAesGcmKey('score-storage'),
    data,
  );
  const parsed = JSON.parse(new TextDecoder().decode(plain)) as ScorePortalData;
  parsed.applicants = Array.isArray(parsed.applicants) ? parsed.applicants.map(normalizeApplicant) : [];
  return parsed;
}

export function sanitizePublicBoard(data: ScorePortalData): PublicScorePortalData {
  return {
    version: data.version,
    updatedAt: data.updatedAt,
    rubric: data.rubric,
    seats: data.seats.map((s) => ({
      id: s.id,
      name: s.name,
      email: s.email,
      role: s.role,
      active: s.active,
      ...(s.lastLoginAt ? { lastLoginAt: s.lastLoginAt } : {}),
    })),
    applicants: data.applicants.map(normalizeApplicant),
    activityLog: data.activityLog.slice(0, 50),
  };
}

export async function readScoreBoard(): Promise<ScorePortalData> {
  if (!env.BUCKET) {
    throw new Error('Encrypted committee storage is unavailable.');
  }
  const existing = await env.BUCKET.get(SCORE_DATA_KEY);
  if (existing) {
    return decryptPortalData(await existing.text());
  }
  const initial = await createInitialPortalData();
  const payload = await encryptPortalData(initial);
  const putResult = await env.BUCKET.put(SCORE_DATA_KEY, payload, {
    onlyIf: { etagDoesNotMatch: '*' },
    httpMetadata: { contentType: 'application/json' },
  });
  if (!putResult) {
    const raced = await env.BUCKET.get(SCORE_DATA_KEY);
    if (raced) return decryptPortalData(await raced.text());
  }
  return initial;
}

export async function mutateScoreBoard<T = void>(
  mutator: (draft: ScorePortalData) => Promise<T> | T,
): Promise<{ board: ScorePortalData; result: T }> {
  if (!env.BUCKET) {
    throw new Error('Encrypted committee storage is unavailable.');
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = await env.BUCKET.get(SCORE_DATA_KEY);
    const current = existing ? await decryptPortalData(await existing.text()) : await createInitialPortalData();
    const result = await mutator(current);
    current.updatedAt = new Date().toISOString();
    if (current.activityLog.length > 50) {
      current.activityLog = current.activityLog.slice(0, 50);
    }
    const payload = await encryptPortalData(current);
    const saved = await env.BUCKET.put(SCORE_DATA_KEY, payload, {
      onlyIf: existing ? { etagMatches: existing.etag } : { etagDoesNotMatch: '*' },
      httpMetadata: { contentType: 'application/json' },
    });
    if (saved) {
      return { board: current, result };
    }
  }
  throw new Error('Another committee member saved at the same moment. Please try again.');
}

/**
 * Automatic check-and-balance hook called when an online application is accepted and
 * delivered to scholarshipfoundation@foxchapelgolfclub.com.
 * Stores ONLY the non-packet left-hand scoring sheet columns (AES-256-GCM encrypted in R2)
 * — NEVER PDFs, essays, photos, addresses, phone numbers, or parent data.
 */
export async function upsertSubmittedApplicantToScoreBoard(input: {
  reference: string;
  name: string;
  fafsaScore: string;
  highSchool: string;
  hsGraduation: string;
  testScores: string;
  gpaHs: string;
  college: string;
  gpaCollege: string;
  careerChoice: string;
  clubRole: string;
}): Promise<void> {
  if (!env.BUCKET) return;
  const clean = (v: string, max: number) =>
    String(v || '')
      .replace(/[\x00-\x1F\x7F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, max);

  const ref = clean(input.reference, 80);
  const name = clean(input.name, 100);
  if (!ref || !name) return;

  const clubRole = clean(input.clubRole, 60);
  const careerChoice = clean(input.careerChoice, 100);
  const affiliation = [clubRole, careerChoice].filter(Boolean).join(' · ') || 'Submitted Online';
  const now = new Date().toISOString();

  await mutateScoreBoard((draft) => {
    const existing = draft.applicants.find((a) => a.profile?.reference === ref);
    const profile: ApplicantScoreProfile = {
      fafsaScore: clean(input.fafsaScore, 40) || 'na',
      highSchool: clean(input.highSchool, 100),
      hsGraduation: clean(input.hsGraduation, 30),
      testScores: clean(input.testScores, 80) || 'na',
      gpaHs: clean(input.gpaHs, 20),
      college: clean(input.college, 120),
      gpaCollege: clean(input.gpaCollege, 20),
      careerChoice,
      clubRole,
      source: 'submitted',
      reference: ref,
      submittedAt: now,
    };

    if (existing) {
      existing.name = name;
      existing.affiliation = affiliation;
      existing.profile = profile;
    } else {
      draft.applicants.unshift({
        id: `sub-${ref.slice(0, 12)}`,
        name,
        affiliation,
        profile,
        awards: emptyAwards(),
        scoresBySeat: {},
      });
    }

    draft.activityLog.unshift({
      at: now,
      actor: 'Auto Check-In',
      action: `Verified online submission added to scoring roster: ${name} (Ref ${ref.slice(0, 8)}).`,
    });
  });
}

// Per-IP in-memory failed-login throttle (10 failed attempts per 10 minutes).
const loginFailures = new Map<string, { count: number; resetAt: number }>();

export function checkLoginRateLimit(ipKey: string): boolean {
  const now = Date.now();
  const entry = loginFailures.get(ipKey);
  if (!entry || entry.resetAt <= now) return true;
  return entry.count < 10;
}

export function recordLoginFailure(ipKey: string): void {
  const now = Date.now();
  const entry = loginFailures.get(ipKey);
  if (!entry || entry.resetAt <= now) {
    loginFailures.set(ipKey, { count: 1, resetAt: now + 10 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(ipKey: string): void {
  loginFailures.delete(ipKey);
}

export async function authenticateSeat(
  identifier: string,
  passcode: string,
): Promise<{ seat: PublicCommitteeSeat } | null> {
  const cleanId = identifier.trim().toLowerCase();
  const cleanCode = passcode.trim();
  if (!cleanId || !cleanCode) return null;

  const board = await readScoreBoard();
  const matched = board.seats.find(
    (s) => s.active && (s.email.toLowerCase() === cleanId || s.name.toLowerCase() === cleanId),
  );
  if (!matched) {
    await hashPasscode(cleanCode, '00112233445566778899aabbccddeeff');
    return null;
  }

  const ok = await verifyPasscode(cleanCode, matched.pinSalt, matched.pinHash);
  if (!ok) return null;

  const now = new Date().toISOString();
  await mutateScoreBoard((draft) => {
    const target = draft.seats.find((s) => s.id === matched.id);
    if (target) target.lastLoginAt = now;
    draft.activityLog.unshift({
      at: now,
      actor: matched.name,
      action: 'Signed in to scoring portal.',
    });
  });

  return {
    seat: {
      id: matched.id,
      name: matched.name,
      email: matched.email,
      role: matched.role,
      active: matched.active,
      lastLoginAt: now,
    },
  };
}

export async function resolveScoreSession(): Promise<ActiveScoreSession | null> {
  try {
    const cookieStore = await cookies();
    const rawToken =
      cookieStore.get(SCORE_COOKIE_SECURE)?.value || cookieStore.get(SCORE_COOKIE_DEV)?.value;
    if (rawToken) {
      const verified = await verifyScoreSession(rawToken);
      if (verified) {
        const board = await readScoreBoard();
        const seat = board.seats.find((s) => s.id === verified.seatId && s.active);
        if (seat) {
          return {
            seatId: seat.id,
            name: seat.name,
            email: seat.email,
            role: seat.role,
            provider: 'passcode',
          };
        }
      }
    }
  } catch {
    // Ignore cookie access errors outside request context.
  }

  // Also allow an already-signed-in Foundation Microsoft 365 /manage editor as Chair.
  try {
    const msEditor = await editorUser();
    if (msEditor && msEditor.provider === 'microsoft') {
      return {
        seatId: `ms:${msEditor.email.toLowerCase()}`,
        name: msEditor.displayName,
        email: msEditor.email.toLowerCase(),
        role: 'chair',
        provider: 'microsoft',
      };
    }
  } catch {
    // Ignore fallback errors.
  }

  return null;
}

export function generateReadableCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `FCGC-${suffix}`;
}
