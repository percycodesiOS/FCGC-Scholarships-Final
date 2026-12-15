import { sameOrigin } from '../../../lib/auth';
import {
  defaultApplicants,
  defaultRubric,
  emptyAwards,
  emptyProfile,
  generateReadableCode,
  mutateScoreBoard,
  readScoreBoard,
  resolveScoreSession,
  RUBRIC_COLORS,
  sanitizePublicBoard,
  type AwardTier,
  type RubricCriterion,
} from '../../../lib/score-store';
import { hashPasscode, randomHex } from '../../../lib/security';

export const dynamic = 'force-dynamic';
const noStoreHeaders = { 'Cache-Control': 'no-store' };

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim().slice(0, maxLen);
}

function cleanDollars(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(String(value).replace(/[$,\s]/g, ''));
  if (!Number.isFinite(num) || num < 0 || num > 250000) return null;
  return Math.round(num);
}

function slugKey(label: string, fallbackIdx: number): string {
  const base = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  return base || `criterion_${fallbackIdx + 1}`;
}

export async function GET() {
  const session = await resolveScoreSession();
  if (!session) {
    return Response.json({ error: 'Sign in with your committee access code first.' }, { status: 401, headers: noStoreHeaders });
  }
  try {
    const board = await readScoreBoard();
    return Response.json({ session, board: sanitizePublicBoard(board) }, { headers: noStoreHeaders });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : 'Could not load committee scoring board.' },
      { status: 500, headers: noStoreHeaders },
    );
  }
}

export async function POST(request: Request) {
  const session = await resolveScoreSession();
  if (!session) {
    return Response.json({ error: 'Sign in with your committee access code first.' }, { status: 401, headers: noStoreHeaders });
  }
  if (!sameOrigin(request)) {
    return Response.json({ error: 'Invalid request origin.' }, { status: 403, headers: noStoreHeaders });
  }

  try {
    const raw = await request.text();
    if (raw.length > 64_000) {
      return Response.json({ error: 'Request payload is too large.' }, { status: 413, headers: noStoreHeaders });
    }
    const body = JSON.parse(raw) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action : '';

    if (action === 'save_score') {
      const applicantId = cleanText(body.applicantId, 80);
      const rawValues = (body.values && typeof body.values === 'object' ? body.values : {}) as Record<string, unknown>;
      const note = cleanText(body.note, 2000);
      const interviewImpact = cleanText(body.interviewImpact, 120);
      if (!applicantId) {
        return Response.json({ error: 'Missing applicant ID.' }, { status: 400, headers: noStoreHeaders });
      }

      const { board } = await mutateScoreBoard((draft) => {
        const applicant = draft.applicants.find((a) => a.id === applicantId);
        if (!applicant) throw new Error('Applicant not found.');

        const sanitizedValues: Record<string, number> = {};
        for (const c of draft.rubric.criteria) {
          const parsed = Number(rawValues[c.key]);
          const safeNum = Number.isFinite(parsed) ? parsed : 0;
          const clamped = Math.max(0, Math.min(c.max, safeNum));
          const rounded = Math.round(clamped / c.step) * c.step;
          sanitizedValues[c.key] = Number(rounded.toFixed(2));
        }

        const now = new Date().toISOString();
        applicant.scoresBySeat[session.seatId] = {
          values: sanitizedValues,
          note,
          interviewImpact,
          updatedAt: now,
          reviewerName: session.name,
        };
        if (interviewImpact && !applicant.awards.interviewImpact) {
          applicant.awards.interviewImpact = interviewImpact;
        }
        const total = Object.values(sanitizedValues).reduce((a, b) => a + b, 0);
        const maxTotal = draft.rubric.criteria.reduce((a, c) => a + c.max, 0);
        draft.activityLog.unshift({
          at: now,
          actor: session.name,
          action: `Saved scores for ${applicant.name} (${total.toFixed(1)} / ${maxTotal}).`,
        });
      });

      return Response.json({ ok: true, board: sanitizePublicBoard(board) }, { headers: noStoreHeaders });
    }

    // Remaining actions require Chair privileges.
    if (session.role !== 'chair') {
      return Response.json(
        { error: 'Only Committee Chairs can edit awards, applicants, rubric criteria, or committee logins.' },
        { status: 403, headers: noStoreHeaders },
      );
    }

    if (action === 'update_applicant_meta') {
      const applicantId = cleanText(body.applicantId, 80);
      if (!applicantId) {
        return Response.json({ error: 'Missing applicant ID.' }, { status: 400, headers: noStoreHeaders });
      }
      const { board } = await mutateScoreBoard((draft) => {
        const applicant = draft.applicants.find((a) => a.id === applicantId);
        if (!applicant) throw new Error('Applicant not found.');

        if (body.awards && typeof body.awards === 'object') {
          const aw = body.awards as Record<string, unknown>;
          applicant.awards = {
            interviewImpact: cleanText(aw.interviewImpact, 140),
            committeeSummary: cleanText(aw.committeeSummary, 500),
            award2025: cleanDollars(aw.award2025),
            award2026: cleanDollars(aw.award2026),
            award2027: cleanDollars(aw.award2027),
          };
        }
        if (body.profile && typeof body.profile === 'object') {
          const pr = body.profile as Record<string, unknown>;
          applicant.profile = {
            ...applicant.profile,
            fafsaScore: cleanText(pr.fafsaScore, 40),
            highSchool: cleanText(pr.highSchool, 100),
            hsGraduation: cleanText(pr.hsGraduation, 30),
            testScores: cleanText(pr.testScores, 80),
            gpaHs: cleanText(pr.gpaHs, 20),
            college: cleanText(pr.college, 120),
            gpaCollege: cleanText(pr.gpaCollege, 20),
            careerChoice: cleanText(pr.careerChoice, 100),
            clubRole: cleanText(pr.clubRole, 60),
          };
          const nextAff = [applicant.profile.clubRole, applicant.profile.careerChoice].filter(Boolean).join(' · ');
          if (nextAff) applicant.affiliation = nextAff;
        }
        draft.activityLog.unshift({
          at: new Date().toISOString(),
          actor: session.name,
          action: `Updated profile / award tracking for ${applicant.name}.`,
        });
      });
      return Response.json({ ok: true, board: sanitizePublicBoard(board) }, { headers: noStoreHeaders });
    }

    if (action === 'add_applicant') {
      const name = cleanText(body.name, 80);
      const affiliation = cleanText(body.affiliation, 80) || '2027 Applicant';
      const pr = (body.profile && typeof body.profile === 'object' ? body.profile : {}) as Record<string, unknown>;
      if (!name) {
        return Response.json({ error: 'Enter an applicant name.' }, { status: 400, headers: noStoreHeaders });
      }
      const id = `app-${Date.now()}-${randomHex(3)}`;
      const { board } = await mutateScoreBoard((draft) => {
        draft.applicants.push({
          id,
          name,
          affiliation,
          profile: {
            ...emptyProfile('manual'),
            fafsaScore: cleanText(pr.fafsaScore, 40),
            highSchool: cleanText(pr.highSchool, 100),
            hsGraduation: cleanText(pr.hsGraduation, 30),
            testScores: cleanText(pr.testScores, 80),
            gpaHs: cleanText(pr.gpaHs, 20),
            college: cleanText(pr.college, 120),
            gpaCollege: cleanText(pr.gpaCollege, 20),
            careerChoice: cleanText(pr.careerChoice, 100),
            clubRole: cleanText(pr.clubRole, 60),
          },
          awards: emptyAwards(),
          scoresBySeat: {},
        });
        draft.activityLog.unshift({
          at: new Date().toISOString(),
          actor: session.name,
          action: `Added applicant "${name}".`,
        });
      });
      return Response.json({ ok: true, applicantId: id, board: sanitizePublicBoard(board) }, { headers: noStoreHeaders });
    }

    if (action === 'remove_applicant') {
      const applicantId = cleanText(body.applicantId, 80);
      const { board } = await mutateScoreBoard((draft) => {
        const target = draft.applicants.find((a) => a.id === applicantId);
        if (!target) throw new Error('Applicant not found.');
        draft.applicants = draft.applicants.filter((a) => a.id !== applicantId);
        draft.activityLog.unshift({
          at: new Date().toISOString(),
          actor: session.name,
          action: `Removed applicant "${target.name}".`,
        });
      });
      return Response.json({ ok: true, board: sanitizePublicBoard(board) }, { headers: noStoreHeaders });
    }

    if (action === 'clear_samples') {
      let removed = 0;
      const { board } = await mutateScoreBoard((draft) => {
        const before = draft.applicants.length;
        draft.applicants = draft.applicants.filter((a) => a.profile?.source !== 'sample');
        removed = before - draft.applicants.length;
        draft.activityLog.unshift({
          at: new Date().toISOString(),
          actor: session.name,
          action: `Cleared ${removed} sample preview row(s); verified online submissions preserved.`,
        });
      });
      return Response.json({ ok: true, removed, board: sanitizePublicBoard(board) }, { headers: noStoreHeaders });
    }

    if (action === 'import_applicants') {
      const rows = Array.isArray(body.applicants) ? body.applicants : [];
      const cleaned = rows
        .slice(0, 100)
        .map((r, idx) => {
          const obj = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
          return {
            id: `csv-${Date.now()}-${idx}-${randomHex(2)}`,
            name: cleanText(obj.name, 80),
            affiliation: cleanText(obj.affiliation, 80) || 'Imported from CSV',
            profile: {
              ...emptyProfile('manual'),
              fafsaScore: cleanText(obj.fafsaScore, 40),
              highSchool: cleanText(obj.highSchool, 100),
              hsGraduation: cleanText(obj.hsGraduation, 30),
              testScores: cleanText(obj.testScores, 80),
              gpaHs: cleanText(obj.gpaHs, 20),
              college: cleanText(obj.college, 120),
              gpaCollege: cleanText(obj.gpaCollege, 20),
              careerChoice: cleanText(obj.careerChoice, 100),
            },
            awards: emptyAwards(),
            scoresBySeat: {},
          };
        })
        .filter((r) => r.name.length > 0);
      if (!cleaned.length) {
        return Response.json({ error: 'No valid applicant names were provided.' }, { status: 400, headers: noStoreHeaders });
      }
      const { board } = await mutateScoreBoard((draft) => {
        draft.applicants.push(...cleaned);
        draft.activityLog.unshift({
          at: new Date().toISOString(),
          actor: session.name,
          action: `Imported ${cleaned.length} applicant(s) from CSV.`,
        });
      });
      return Response.json(
        { ok: true, importedCount: cleaned.length, firstId: cleaned[0].id, board: sanitizePublicBoard(board) },
        { headers: noStoreHeaders },
      );
    }

    if (action === 'update_rubric') {
      const rawRubric = (body.rubric && typeof body.rubric === 'object' ? body.rubric : {}) as Record<string, unknown>;
      const rawCriteria = Array.isArray(rawRubric.criteria) ? rawRubric.criteria : [];
      if (rawCriteria.length < 1 || rawCriteria.length > 12) {
        return Response.json(
          { error: 'A scoring rubric must have between 1 and 12 categories.' },
          { status: 400, headers: noStoreHeaders },
        );
      }

      const usedKeys = new Set<string>();
      const criteria: RubricCriterion[] = rawCriteria.map((item, idx) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const label = cleanText(obj.label, 60) || `Category ${idx + 1}`;
        const shortLabel = cleanText(obj.shortLabel, 24) || label.slice(0, 14);
        const description = cleanText(obj.description, 180) || '';
        const rawKey = cleanText(obj.key, 36);
        let key = rawKey && /^[a-zA-Z0-9_-]+$/.test(rawKey) ? rawKey : slugKey(label, idx);
        while (usedKeys.has(key)) key = `${key}_${idx + 1}`;
        usedKeys.add(key);

        const maxNum = Number(obj.max);
        const max = Number.isFinite(maxNum) ? Math.max(1, Math.min(100, Math.round(maxNum))) : 10;
        const stepNum = Number(obj.step);
        const step = stepNum === 0.25 || stepNum === 0.5 || stepNum === 1 ? stepNum : 0.5;
        const color = RUBRIC_COLORS[idx % RUBRIC_COLORS.length];
        return { key, label, shortLabel, description, max, step, color };
      });

      const rawTiers = Array.isArray(rawRubric.tiers) ? rawRubric.tiers : null;
      let tiers: AwardTier[] = defaultRubric().tiers;
      if (rawTiers && rawTiers.length === 3) {
        const parsedTiers = rawTiers.map((t, idx) => {
          const obj = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>;
          const tones: Array<'top' | 'strong' | 'merit'> = ['top', 'strong', 'merit'];
          const minPct = idx === 2 ? 0 : Math.max(1, Math.min(99, Math.round(Number(obj.minPct) || (idx === 0 ? 91 : 80))));
          return {
            label: cleanText(obj.label, 40) || defaultRubric().tiers[idx].label,
            minPct,
            tone: tones[idx],
          };
        });
        if (parsedTiers[0].minPct > parsedTiers[1].minPct) {
          tiers = parsedTiers;
        }
      }

      const title = cleanText(rawRubric.title, 80) || 'Scholarship Applicants Scoring';
      const year = cleanText(rawRubric.year, 12) || '2027';

      const { board } = await mutateScoreBoard((draft) => {
        draft.rubric = { title, year, criteria, tiers };
        for (const app of draft.applicants) {
          for (const entry of Object.values(app.scoresBySeat)) {
            for (const c of criteria) {
              if (typeof entry.values[c.key] === 'number' && entry.values[c.key] > c.max) {
                entry.values[c.key] = c.max;
              }
            }
          }
        }
        const totalPts = criteria.reduce((s, c) => s + c.max, 0);
        draft.activityLog.unshift({
          at: new Date().toISOString(),
          actor: session.name,
          action: `Updated rubric (${criteria.length} categories, ${totalPts} total pts).`,
        });
      });
      return Response.json({ ok: true, board: sanitizePublicBoard(board) }, { headers: noStoreHeaders });
    }

    if (action === 'add_seat') {
      const name = cleanText(body.name, 70);
      const email = cleanText(body.email, 120).toLowerCase();
      const role = body.role === 'chair' ? 'chair' : 'member';
      const customCode = cleanText(body.passcode, 40);
      if (!name || !email || !email.includes('@')) {
        return Response.json({ error: 'Enter a valid member name and email.' }, { status: 400, headers: noStoreHeaders });
      }
      const plainCode = customCode.length >= 6 ? customCode : generateReadableCode();
      const salt = randomHex(16);
      const pinHash = await hashPasscode(plainCode, salt);
      const seatId = `seat-${Date.now()}-${randomHex(3)}`;

      const { board } = await mutateScoreBoard((draft) => {
        if (draft.seats.some((s) => s.email.toLowerCase() === email)) {
          throw new Error('A committee login with that email already exists.');
        }
        draft.seats.push({
          id: seatId,
          name,
          email,
          role,
          pinSalt: salt,
          pinHash,
          active: true,
        });
        draft.activityLog.unshift({
          at: new Date().toISOString(),
          actor: session.name,
          action: `Added ${role} login for ${name}.`,
        });
      });
      return Response.json(
        { ok: true, issuedCode: plainCode, seatName: name, seatEmail: email, board: sanitizePublicBoard(board) },
        { headers: noStoreHeaders },
      );
    }

    if (action === 'toggle_seat') {
      const seatId = cleanText(body.seatId, 80);
      const active = Boolean(body.active);
      if (seatId === session.seatId && !active) {
        return Response.json({ error: 'You cannot disable your own active Chair login.' }, { status: 400, headers: noStoreHeaders });
      }
      const { board } = await mutateScoreBoard((draft) => {
        const target = draft.seats.find((s) => s.id === seatId);
        if (!target) throw new Error('Committee login not found.');
        target.active = active;
        draft.activityLog.unshift({
          at: new Date().toISOString(),
          actor: session.name,
          action: `${active ? 'Re-enabled' : 'Disabled'} login for ${target.name}.`,
        });
      });
      return Response.json({ ok: true, board: sanitizePublicBoard(board) }, { headers: noStoreHeaders });
    }

    if (action === 'reset_seat_pin') {
      const seatId = cleanText(body.seatId, 80);
      const customCode = cleanText(body.passcode, 40);
      const plainCode = customCode.length >= 6 ? customCode : generateReadableCode();
      const salt = randomHex(16);
      const pinHash = await hashPasscode(plainCode, salt);
      let targetName = '';
      const { board } = await mutateScoreBoard((draft) => {
        const target = draft.seats.find((s) => s.id === seatId);
        if (!target) throw new Error('Committee login not found.');
        target.pinSalt = salt;
        target.pinHash = pinHash;
        targetName = target.name;
        draft.activityLog.unshift({
          at: new Date().toISOString(),
          actor: session.name,
          action: `Rotated access code for ${target.name}.`,
        });
      });
      return Response.json(
        { ok: true, issuedCode: plainCode, seatName: targetName, board: sanitizePublicBoard(board) },
        { headers: noStoreHeaders },
      );
    }

    if (action === 'reset_demo') {
      const { board } = await mutateScoreBoard((draft) => {
        draft.rubric = defaultRubric();
        const submitted = draft.applicants.filter((a) => a.profile?.source === 'submitted');
        draft.applicants = [...submitted, ...defaultApplicants()];
        draft.activityLog.unshift({
          at: new Date().toISOString(),
          actor: session.name,
          action: 'Reset official 35-point rubric and sample preview rows (verified online submissions kept).',
        });
      });
      return Response.json({ ok: true, board: sanitizePublicBoard(board) }, { headers: noStoreHeaders });
    }

    return Response.json({ error: 'Unknown scoring action.' }, { status: 400, headers: noStoreHeaders });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : 'Could not complete scoring request.' },
      { status: 400, headers: noStoreHeaders },
    );
  }
}
