'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type {
  ActiveScoreSession,
  AwardTier,
  PublicScorePortalData,
  RubricCriterion,
  ScoreApplicant,
} from '../../lib/score-store';

type PreviewAccount = {
  name: string;
  email: string;
  role: 'chair' | 'member';
  code: string;
};

type ActiveTab = 'sheet' | 'board' | 'rubric' | 'seats' | 'activity';
type SheetMode = 'average' | 'mine';

const PALETTE = [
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

function csvEscape(value: string | number | null | undefined): string {
  const s = String(value ?? '');
  if (/[",\r\n]/.test(s)) return '"' + s.replaceAll('"', '""') + '"';
  return s;
}

function formatMoney(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  return '$' + Math.round(n).toLocaleString('en-US');
}

function formatStamp(iso?: string): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function sumValues(values: Record<string, number>, criteria: RubricCriterion[]): number {
  return criteria.reduce((acc, c) => acc + (Number(values[c.key]) || 0), 0);
}

function tierForPercent(pct: number, tiers: AwardTier[]): AwardTier {
  const sorted = [...tiers].sort((a, b) => b.minPct - a.minPct);
  for (const t of sorted) {
    if (pct >= t.minPct) return t;
  }
  return sorted[sorted.length - 1] || { label: 'Merit Consideration', minPct: 0, tone: 'merit' };
}

function defaultValuesForCriteria(criteria: RubricCriterion[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of criteria) {
    const mid = Math.round((c.max * 0.8) / c.step) * c.step;
    out[c.key] = Number(Math.max(0, Math.min(c.max, mid)).toFixed(2));
  }
  return out;
}

export default function ScoreBoard() {
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [session, setSession] = useState<ActiveScoreSession | null>(null);
  const [devPreview, setDevPreview] = useState(false);
  const [previewAccounts, setPreviewAccounts] = useState<PreviewAccount[]>([]);
  const [board, setBoard] = useState<PublicScorePortalData | null>(null);

  // Sign-in form state
  const [identifier, setIdentifier] = useState('');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Workspace UI state (defaults to exact Fox Chapel Master Scoring Sheet view)
  const [activeTab, setActiveTab] = useState<ActiveTab>('sheet');
  const [sheetMode, setSheetMode] = useState<SheetMode>('average');
  const [sheetSort, setSheetSort] = useState<'score' | 'name' | 'verified'>('score');
  const [selectedId, setSelectedId] = useState<string>('');
  const [draftValues, setDraftValues] = useState<Record<string, number>>({});
  const [draftNote, setDraftNote] = useState('');
  const [draftInterview, setDraftInterview] = useState('');
  const [dirtyScore, setDirtyScore] = useState(false);
  const [savingScore, setSavingScore] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Chair award / profile editor for selected applicant
  const [metaInterview, setMetaInterview] = useState('');
  const [metaSummary, setMetaSummary] = useState('');
  const [metaAward25, setMetaAward25] = useState('');
  const [metaAward26, setMetaAward26] = useState('');
  const [metaAward27, setMetaAward27] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);

  // Applicant add form
  const [newName, setNewName] = useState('');
  const [newAffiliation, setNewAffiliation] = useState('');

  // Rubric editor draft
  const [rubricTitle, setRubricTitle] = useState('');
  const [rubricYear, setRubricYear] = useState('');
  const [rubricCriteria, setRubricCriteria] = useState<RubricCriterion[]>([]);
  const [rubricTiers, setRubricTiers] = useState<AwardTier[]>([]);
  const [excelPaste, setExcelPaste] = useState('');
  const [savingRubric, setSavingRubric] = useState(false);

  // Seat manager form
  const [seatName, setSeatName] = useState('');
  const [seatEmail, setSeatEmail] = useState('');
  const [seatRole, setSeatRole] = useState<'member' | 'chair'>('member');
  const [seatCustomCode, setSeatCustomCode] = useState('');
  const [issuedNotice, setIssuedNotice] = useState<{ name: string; email?: string; code: string } | null>(null);

  const dirtyRef = useRef(false);
  dirtyRef.current = dirtyScore;
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchBoard = useCallback(async (silent = false) => {
    try {
      const res = await fetch('/api/score', { cache: 'no-store' });
      if (res.status === 401) {
        setSession(null);
        setBoard(null);
        return;
      }
      if (!res.ok) {
        if (!silent) setErrorMsg('Could not load scoring board.');
        return;
      }
      const data = (await res.json()) as { session: ActiveScoreSession; board: PublicScorePortalData };
      setSession(data.session);
      setBoard(data.board);
      setLastSyncedAt(new Date().toISOString());
      setSelectedId((prev) => {
        if (prev && data.board.applicants.some((a) => a.id === prev)) return prev;
        return data.board.applicants[0]?.id || '';
      });
    } catch {
      if (!silent) setErrorMsg('Network issue while syncing scores.');
    }
  }, []);

  // Initial auth check
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/score/auth', { cache: 'no-store' });
        if (res.ok && active) {
          const data = (await res.json()) as {
            session: ActiveScoreSession | null;
            devPreview: boolean;
            previewAccounts: PreviewAccount[];
          };
          setDevPreview(Boolean(data.devPreview));
          setPreviewAccounts(Array.isArray(data.previewAccounts) ? data.previewAccounts : []);
          if (data.session) {
            setSession(data.session);
            await fetchBoard(false);
          }
        }
      } finally {
        if (active) setLoadingAuth(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchBoard]);

  // Live 4-second sync while signed in
  useEffect(() => {
    if (!session) return;
    const id = setInterval(() => {
      if (!dirtyRef.current && document.visibilityState === 'visible') {
        void fetchBoard(true);
      }
    }, 4000);
    return () => clearInterval(id);
  }, [session, fetchBoard]);

  const selectedApplicant: ScoreApplicant | null = useMemo(() => {
    if (!board || !board.applicants.length) return null;
    return board.applicants.find((a) => a.id === selectedId) || board.applicants[0];
  }, [board, selectedId]);

  useEffect(() => {
    if (!board || !session || !selectedApplicant || dirtyScore) return;
    const mine = selectedApplicant.scoresBySeat[session.seatId];
    if (mine) {
      const merged: Record<string, number> = {};
      for (const c of board.rubric.criteria) {
        const v = mine.values[c.key];
        merged[c.key] = typeof v === 'number' ? v : 0;
      }
      setDraftValues(merged);
      setDraftNote(mine.note || '');
      setDraftInterview(mine.interviewImpact || selectedApplicant.awards?.interviewImpact || '');
    } else {
      setDraftValues(defaultValuesForCriteria(board.rubric.criteria));
      setDraftNote('');
      setDraftInterview(selectedApplicant.awards?.interviewImpact || '');
    }
  }, [board, session, selectedApplicant, dirtyScore]);

  useEffect(() => {
    if (!selectedApplicant) return;
    setMetaInterview(selectedApplicant.awards?.interviewImpact || '');
    setMetaSummary(selectedApplicant.awards?.committeeSummary || '');
    setMetaAward25(selectedApplicant.awards?.award2025 != null ? String(selectedApplicant.awards.award2025) : '');
    setMetaAward26(selectedApplicant.awards?.award2026 != null ? String(selectedApplicant.awards.award2026) : '');
    setMetaAward27(selectedApplicant.awards?.award2027 != null ? String(selectedApplicant.awards.award2027) : '');
  }, [selectedApplicant]);

  useEffect(() => {
    if (!board || activeTab !== 'rubric') return;
    setRubricTitle(board.rubric.title);
    setRubricYear(board.rubric.year);
    setRubricCriteria(board.rubric.criteria.map((c) => ({ ...c })));
    setRubricTiers(board.rubric.tiers.map((t) => ({ ...t })));
  }, [board, activeTab]);

  const performLogin = async (loginId: string, loginCode: string) => {
    setAuthError('');
    setSigningIn(true);
    try {
      const res = await fetch('/api/score/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: loginId, passcode: loginCode }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; session?: ActiveScoreSession };
      if (!res.ok || !data.session) {
        setAuthError(data.error || 'Could not sign in.');
        return;
      }
      setSession(data.session);
      setIdentifier('');
      setPasscode('');
      setActiveTab('sheet');
      setDirtyScore(false);
      await fetchBoard(false);
    } catch {
      setAuthError('Network error while signing in.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await performLogin(identifier, passcode);
  };

  const handleLogout = async () => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    await fetch('/api/score/auth', { method: 'DELETE' });
    setSession(null);
    setBoard(null);
    setDirtyScore(false);
    setStatusMsg('');
    setErrorMsg('');
    setIssuedNotice(null);
  };

  const persistMyScore = useCallback(
    async (applicantId: string, values: Record<string, number>, note: string, interviewImpact: string) => {
      setSavingScore(true);
      setErrorMsg('');
      try {
        const res = await fetch('/api/score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save_score', applicantId, values, note, interviewImpact }),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string; board?: PublicScorePortalData };
        if (!res.ok || !data.board) {
          setErrorMsg(data.error || 'Could not save your score.');
          return;
        }
        setBoard(data.board);
        setDirtyScore(false);
        setLastSyncedAt(new Date().toISOString());
        setStatusMsg(`Saved your score to encrypted storage at ${formatStamp(new Date().toISOString())}.`);
      } catch {
        setErrorMsg('Network error while saving your score.');
      } finally {
        setSavingScore(false);
      }
    },
    [],
  );

  const scheduleScoreSave = (
    applicantId: string,
    nextValues: Record<string, number>,
    nextNote: string,
    nextInterview: string,
  ) => {
    setDirtyScore(true);
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void persistMyScore(applicantId, nextValues, nextNote, nextInterview);
    }, 650);
  };

  const handleCriterionChange = (c: RubricCriterion, rawVal: number) => {
    if (!selectedApplicant) return;
    const clamped = Math.max(0, Math.min(c.max, Number.isFinite(rawVal) ? rawVal : 0));
    const rounded = Number((Math.round(clamped / c.step) * c.step).toFixed(2));
    const nextValues = { ...draftValues, [c.key]: rounded };
    setDraftValues(nextValues);
    scheduleScoreSave(selectedApplicant.id, nextValues, draftNote, draftInterview);
  };

  const handleNoteChange = (nextNote: string) => {
    if (!selectedApplicant) return;
    setDraftNote(nextNote);
    scheduleScoreSave(selectedApplicant.id, draftValues, nextNote, draftInterview);
  };

  const handleInterviewChange = (nextInterview: string) => {
    if (!selectedApplicant) return;
    setDraftInterview(nextInterview);
    scheduleScoreSave(selectedApplicant.id, draftValues, draftNote, nextInterview);
  };

  const handleSelectApplicant = (id: string, jumpToEditor = false) => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (dirtyScore && selectedApplicant && id !== selectedId) {
      void persistMyScore(selectedApplicant.id, draftValues, draftNote, draftInterview);
    }
    setDirtyScore(false);
    setSelectedId(id);
    if (jumpToEditor) setActiveTab('board');
  };

  const callChairAction = async (payload: Record<string, unknown>, successText?: string) => {
    setErrorMsg('');
    const res = await fetch('/api/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      board?: PublicScorePortalData;
      applicantId?: string;
      firstId?: string;
      importedCount?: number;
      issuedCode?: string;
      seatName?: string;
      seatEmail?: string;
      removed?: number;
    };
    if (!res.ok || !data.board) {
      setErrorMsg(data.error || 'Action could not be completed.');
      return null;
    }
    setBoard(data.board);
    setLastSyncedAt(new Date().toISOString());
    if (successText) setStatusMsg(successText);
    return data;
  };

  const handleSaveApplicantMeta = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedApplicant) return;
    setSavingMeta(true);
    try {
      await callChairAction(
        {
          action: 'update_applicant_meta',
          applicantId: selectedApplicant.id,
          awards: {
            interviewImpact: metaInterview,
            committeeSummary: metaSummary,
            award2025: metaAward25 ? Number(metaAward25.replace(/[$,\s]/g, '')) : null,
            award2026: metaAward26 ? Number(metaAward26.replace(/[$,\s]/g, '')) : null,
            award2027: metaAward27 ? Number(metaAward27.replace(/[$,\s]/g, '')) : null,
          },
        },
        `Saved award & interview tracking for ${selectedApplicant.name}.`,
      );
    } finally {
      setSavingMeta(false);
    }
  };

  const handleAddApplicant = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const res = await callChairAction(
      { action: 'add_applicant', name: newName.trim(), affiliation: newAffiliation.trim() },
      `Added ${newName.trim()} to the scoring sheet.`,
    );
    if (res?.applicantId) {
      setSelectedId(res.applicantId);
      setNewName('');
      setNewAffiliation('');
    }
  };

  const handleRemoveApplicant = async (id: string, name: string) => {
    await callChairAction({ action: 'remove_applicant', applicantId: id }, `Removed ${name} from the scoring sheet.`);
  };

  const handleClearSamples = async () => {
    const res = await callChairAction(
      { action: 'clear_samples' },
      'Removed sample preview rows; all verified online submissions remain intact.',
    );
    if (res && res.board?.applicants.length) {
      setSelectedId(res.board.applicants[0].id);
    }
  };

  const handleResetDemo = async () => {
    await callChairAction(
      { action: 'reset_demo' },
      'Restored official 35-point rubric and sample preview rows (verified submissions preserved).',
    );
  };

  const handleCsvImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return;
    const startIdx = /applicant|name/i.test(lines[0]) ? 1 : 0;
    const applicants = lines.slice(startIdx).map((line) => {
      const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      return {
        name: cols[0] || '',
        fafsaScore: cols[1] || '',
        highSchool: cols[2] || '',
        hsGraduation: cols[3] || '',
        testScores: cols[4] || '',
        gpaHs: cols[5] || '',
        college: cols[6] || '',
        gpaCollege: cols[7] || '',
        careerChoice: cols[8] || '',
        affiliation: cols[8] || cols[1] || 'Imported from CSV',
      };
    });
    const res = await callChairAction(
      { action: 'import_applicants', applicants },
      `Imported ${applicants.filter((a) => a.name).length} applicant(s) into the scoring sheet.`,
    );
    if (res?.firstId) setSelectedId(res.firstId);
  };

  const handleParseExcelColumns = () => {
    const raw = excelPaste.trim();
    if (!raw) return;
    const parts = raw
      .split(/[\t,\r\n]+/)
      .map((p) => p.trim())
      .filter(Boolean)
      .slice(0, 12);
    if (!parts.length) return;
    const built: RubricCriterion[] = parts.map((part, idx) => {
      const m = part.match(/^(.+?)\s*\((\d+(?:\.\d+)?)\)\s*$/);
      const label = (m ? m[1] : part).trim().slice(0, 60);
      const max = m ? Math.max(1, Math.min(100, Math.round(Number(m[2])))) : 10;
      const key =
        label
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 24) || `cat_${idx + 1}`;
      return {
        key: `${key}_${idx + 1}`,
        label,
        shortLabel: label.slice(0, 14),
        description: '',
        max,
        step: 0.5,
        color: PALETTE[idx % PALETTE.length],
      };
    });
    setRubricCriteria(built);
    setStatusMsg(`Loaded ${built.length} categories from Excel paste. Click Save Rubric Live to apply.`);
  };

  const handleSaveRubric = async (e: FormEvent) => {
    e.preventDefault();
    setSavingRubric(true);
    try {
      await callChairAction(
        {
          action: 'update_rubric',
          rubric: {
            title: rubricTitle,
            year: rubricYear,
            criteria: rubricCriteria,
            tiers: rubricTiers,
          },
        },
        'Saved custom rubric live across all committee seats.',
      );
    } finally {
      setSavingRubric(false);
    }
  };

  const handleAddSeat = async (e: FormEvent) => {
    e.preventDefault();
    const res = await callChairAction(
      {
        action: 'add_seat',
        name: seatName.trim(),
        email: seatEmail.trim(),
        role: seatRole,
        passcode: seatCustomCode.trim(),
      },
      `Created encrypted committee login for ${seatName.trim()}.`,
    );
    if (res?.issuedCode) {
      setIssuedNotice({ name: res.seatName || seatName.trim(), email: res.seatEmail, code: res.issuedCode });
      setSeatName('');
      setSeatEmail('');
      setSeatCustomCode('');
    }
  };

  const handleRotateCode = async (seatId: string) => {
    const res = await callChairAction({ action: 'reset_seat_pin', seatId }, 'Generated a new access code.');
    if (res?.issuedCode) {
      setIssuedNotice({ name: res.seatName || 'Committee Member', code: res.issuedCode });
    }
  };

  const handleToggleSeat = async (seatId: string, active: boolean) => {
    await callChairAction(
      { action: 'toggle_seat', seatId, active },
      active ? 'Committee login re-enabled.' : 'Committee login disabled immediately.',
    );
  };

  const criteria = board?.rubric.criteria || [];
  const tiers = board?.rubric.tiers || [];
  const maxTotal = useMemo(() => criteria.reduce((acc, c) => acc + c.max, 0) || 1, [criteria]);

  const ranked = useMemo(() => {
    if (!board) return [];
    const list = board.applicants.map((app) => {
      const entries = Object.entries(app.scoresBySeat || {});
      const reviewerCount = entries.length;
      const totals = entries.map(([, entry]) => sumValues(entry.values, criteria));
      const avgTotal = reviewerCount ? totals.reduce((a, b) => a + b, 0) / reviewerCount : 0;
      const spread = reviewerCount > 1 ? Math.max(...totals) - Math.min(...totals) : 0;
      const avgByCriterion: Record<string, number> = {};
      for (const c of criteria) {
        avgByCriterion[c.key] = reviewerCount
          ? entries.reduce((acc, [, entry]) => acc + (Number(entry.values[c.key]) || 0), 0) / reviewerCount
          : 0;
      }
      const myEntry = session ? app.scoresBySeat[session.seatId] : undefined;
      const myTotal = myEntry ? sumValues(myEntry.values, criteria) : null;
      const pct = maxTotal > 0 ? (avgTotal / maxTotal) * 100 : 0;
      return {
        applicant: app,
        entries,
        reviewerCount,
        avgTotal,
        myEntry,
        myTotal,
        spread,
        avgByCriterion,
        tier: tierForPercent(pct, tiers),
      };
    });

    if (sheetSort === 'name') {
      return [...list].sort((a, b) => a.applicant.name.localeCompare(b.applicant.name));
    }
    if (sheetSort === 'verified') {
      return [...list].sort((a, b) => {
        const av = a.applicant.profile?.source === 'submitted' ? 0 : 1;
        const bv = b.applicant.profile?.source === 'submitted' ? 0 : 1;
        if (av !== bv) return av - bv;
        return b.avgTotal - a.avgTotal;
      });
    }
    return [...list].sort((a, b) => b.avgTotal - a.avgTotal);
  }, [board, criteria, maxTotal, tiers, session, sheetSort]);

  const verifiedCount = useMemo(
    () => (board ? board.applicants.filter((a) => a.profile?.source === 'submitted').length : 0),
    [board],
  );
  const sampleCount = useMemo(
    () => (board ? board.applicants.filter((a) => a.profile?.source === 'sample').length : 0),
    [board],
  );
  const totalAward27 = useMemo(
    () => (board ? board.applicants.reduce((acc, a) => acc + (a.awards?.award2027 || 0), 0) : 0),
    [board],
  );

  const handleExportCsv = () => {
    if (!board) return;
    const activeSeats = board.seats.filter((s) => s.active);
    const headers = [
      'Applicant Name',
      'Check-In Status',
      'Submission Ref',
      'FAFSA Score (SAI)',
      'High School',
      'HS Graduation',
      'SAT / ACT',
      'GPA HS',
      'College',
      'GPA College',
      'Career Choice',
      ...criteria.map((c) => `${c.label} (/${c.max})`),
      `SubTotal (/${maxTotal})`,
      'Other / Notes',
      'Interview Impact',
      '2025 Award ($)',
      '2026 Award ($)',
      '2027 Award ($)',
      'Reviewers Scored',
      ...activeSeats.map((s) => `${s.name} Total`),
    ];
    const rows = ranked.map((r) => {
      const p = r.applicant.profile;
      const aw = r.applicant.awards;
      const combinedNotes =
        aw?.committeeSummary ||
        r.entries
          .map(([, e]) => e.note)
          .filter(Boolean)
          .join(' | ');
      return [
        r.applicant.name,
        p?.source === 'submitted' ? 'Verified Online Submission' : p?.source === 'sample' ? 'Sample Preview' : 'Manual Entry',
        p?.reference || '',
        p?.fafsaScore || '',
        p?.highSchool || '',
        p?.hsGraduation || '',
        p?.testScores || '',
        p?.gpaHs || '',
        p?.college || '',
        p?.gpaCollege || '',
        p?.careerChoice || '',
        ...criteria.map((c) => (r.reviewerCount ? (r.avgByCriterion[c.key] || 0).toFixed(2) : '')),
        r.reviewerCount ? r.avgTotal.toFixed(2) : '',
        combinedNotes,
        aw?.interviewImpact || '',
        aw?.award2025 ?? '',
        aw?.award2026 ?? '',
        aw?.award2027 ?? '',
        r.reviewerCount,
        ...activeSeats.map((s) => {
          const entry = r.applicant.scoresBySeat[s.id];
          return entry ? sumValues(entry.values, criteria).toFixed(2) : '';
        }),
      ];
    });
    const csv = [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FCGC-${board.rubric.year || '2027'}-Scholarship-Applicants-Scoring.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusMsg('Exported Excel-ready Scoring Sheet (.csv) matching the official Fox Chapel column layout.');
  };

  if (loadingAuth) {
    return (
      <div className="score-shell">
        <div className="score-auth-wrap">
          <div className="score-auth-card">
            <img src="/fcgc-crest.gif" alt="Fox Chapel Golf Club crest" />
            <p className="eyebrow">FOX CHAPEL GOLF CLUB SCHOLARSHIP FOUNDATION</p>
            <h1>Checking committee session...</h1>
          </div>
        </div>
      </div>
    );
  }

  if (!session || !board) {
    return (
      <div className="score-shell">
        <div className="score-ribbon">
          <div>
            <span className="score-badge">{devPreview ? 'LIVE PREVIEW' : 'ENCRYPTED LOGIN REQUIRED'}</span>
            <span>Committee Applicant Scoring · AES-256-GCM encrypted (zero student PDFs or packets stored)</span>
          </div>
          <div className="score-ribbon-links">
            <a href="/">← Scholarship website</a>
            <a href="/manage">Control Center ↗</a>
          </div>
        </div>

        <div className="score-auth-wrap">
          <div className="score-auth-card">
            <img src="/fcgc-crest.gif" alt="Fox Chapel Golf Club crest" />
            <p className="eyebrow">FOX CHAPEL GOLF CLUB SCHOLARSHIP FOUNDATION</p>
            <h1>Applicant Scoring Sign-In</h1>
            <p className="score-auth-sub">
              Private committee scoring sheet. Sign in with your personal committee access code so scores sync live and stay locked to your name.
            </p>

            <div className="score-sec-pills">
              <span>Zero Student Packets Stored</span>
              <span>AES-256-GCM Encrypted</span>
              <span>Auto-Verified Applicant Roster</span>
            </div>

            <form className="score-auth-form" onSubmit={handleLoginSubmit}>
              <label>
                Committee Name or Email
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g., reviewer@foxchapelgolfclub.com"
                  autoComplete="username"
                  required
                />
              </label>
              <label>
                Personal Access Code
                <input
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter your personal access code"
                  autoComplete="current-password"
                  required
                />
              </label>
              {authError && (
                <p className="score-auth-error" role="alert">
                  {authError}
                </p>
              )}
              <button type="submit" disabled={signingIn}>
                {signingIn ? 'Verifying...' : 'Sign In to Scoring Sheet'}
              </button>
            </form>

            <p className="score-ms-alt">
              Foundation administrators signed into Fox Chapel Office 365 via <a href="/manage">Control Center</a> gain automatic Chair access here.
            </p>

            {devPreview && previewAccounts.length > 0 && (
              <div className="score-preview-box">
                <p className="eyebrow">LOCAL PREVIEW QUICK SIGN-IN (HIDDEN IN PRODUCTION)</p>
                <div className="score-preview-grid">
                  {previewAccounts.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      className="secondary score-preview-btn"
                      disabled={signingIn}
                      onClick={() => void performLogin(acc.email, acc.code)}
                    >
                      <strong>{acc.name}</strong>
                      <span>
                        {acc.role === 'chair' ? 'Chair' : 'Member'} · Code: {acc.code}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const isChair = session.role === 'chair';
  const myExistingEntry = selectedApplicant ? selectedApplicant.scoresBySeat[session.seatId] : undefined;
  const myTotal = sumValues(draftValues, criteria);
  const committeeTopAvg = ranked.length ? ranked[0].avgTotal : 0;
  const allEntriesForSelected = selectedApplicant ? Object.entries(selectedApplicant.scoresBySeat || {}) : [];

  return (
    <div className="score-shell">
      <div className="score-ribbon">
        <div>
          <span className="score-badge">LIVE ENCRYPTED</span>
          <span>
            Signed in as <strong>{session.name}</strong> ({isChair ? 'Committee Chair' : 'Committee Member'}) ·{' '}
            {lastSyncedAt ? `Synced ${formatStamp(lastSyncedAt)}` : 'Connected'}
          </span>
        </div>
        <div className="score-ribbon-links">
          <a href="/">← Scholarship website</a>
          <a href="/manage">Control Center ↗</a>
          <button type="button" className="score-ribbon-signout" onClick={() => void handleLogout()}>
            Sign Out
          </button>
        </div>
      </div>

      <header className="score-header">
        <div className="score-brand">
          <img src="/fcgc-crest.gif" alt="Fox Chapel Golf Club crest" />
          <div>
            <p className="eyebrow">FOX CHAPEL GOLF CLUB SCHOLARSHIP FOUNDATION · {board.rubric.year}</p>
            <h1>{board.rubric.title}</h1>
            <p className="score-sub">
              Official {maxTotal}-point committee scoring sheet. Every verified online submission automatically loads into the left column as a check-and-balance (zero student PDFs stored here).
            </p>
          </div>
        </div>
        <div className="score-header-actions">
          <button type="button" onClick={handleExportCsv}>
            Export Excel (.csv)
          </button>
          <button type="button" className="secondary" onClick={() => window.print()}>
            Print Sheet
          </button>
          {isChair && sampleCount > 0 && (
            <button type="button" className="secondary" onClick={() => void handleClearSamples()}>
              Clear Sample Rows ({sampleCount})
            </button>
          )}
        </div>
      </header>

      <main className="score-main">
        <nav className="score-tabs" aria-label="Committee scoring views">
          <button
            type="button"
            className={activeTab === 'sheet' ? 'score-tab-active' : 'secondary'}
            onClick={() => setActiveTab('sheet')}
          >
            Master Scoring Sheet ({board.applicants.length})
          </button>
          <button
            type="button"
            className={activeTab === 'board' ? 'score-tab-active' : 'secondary'}
            onClick={() => setActiveTab('board')}
          >
            Score &amp; Compare
          </button>
          {isChair && (
            <>
              <button
                type="button"
                className={activeTab === 'rubric' ? 'score-tab-active' : 'secondary'}
                onClick={() => setActiveTab('rubric')}
              >
                Customize Rubric ({criteria.length} · {maxTotal} pts)
              </button>
              <button
                type="button"
                className={activeTab === 'seats' ? 'score-tab-active' : 'secondary'}
                onClick={() => setActiveTab('seats')}
              >
                Committee Logins ({board.seats.filter((s) => s.active).length})
              </button>
              <button
                type="button"
                className={activeTab === 'activity' ? 'score-tab-active' : 'secondary'}
                onClick={() => setActiveTab('activity')}
              >
                Activity Log ({board.activityLog.length})
              </button>
            </>
          )}
        </nav>

        {statusMsg && (
          <p className="score-status" role="status">
            {statusMsg}
          </p>
        )}
        {errorMsg && (
          <p className="score-error-banner" role="alert">
            {errorMsg}
          </p>
        )}

        <section className="score-stats score-stats-4" aria-label="Committee scoring overview">
          <div className="score-stat-card">
            <span className="score-stat-label">Verified Online Submissions</span>
            <strong>{verifiedCount}</strong>
            <small>Auto-loaded on Submit (check-and-balance)</small>
          </div>
          <div className="score-stat-card">
            <span className="score-stat-label">Total Rows on Sheet</span>
            <strong>{board.applicants.length}</strong>
            <small>{sampleCount > 0 ? `Includes ${sampleCount} fictional preview sample(s)` : 'Live 2027 applicants only'}</small>
          </div>
          <div className="score-stat-card">
            <span className="score-stat-label">Top SubTotal Average</span>
            <strong>
              {committeeTopAvg.toFixed(2)} <span className="score-muted">/ {maxTotal}</span>
            </strong>
            <small>{ranked[0] ? ranked[0].applicant.name : 'No scores yet'}</small>
          </div>
          <div className="score-stat-card">
            <span className="score-stat-label">Total {board.rubric.year} Awards</span>
            <strong>{formatMoney(totalAward27)}</strong>
            <small>Tracks live committee award allocations</small>
          </div>
        </section>

        {activeTab === 'sheet' && (
          <section className="score-card score-panel-wide" aria-labelledby="masterSheetHeading">
            <div className="score-card-head score-sheet-head">
              <div>
                <p className="eyebrow">OFFICIAL FOX CHAPEL SCORING MATRIX · MAX {maxTotal} POINTS</p>
                <h2 id="masterSheetHeading">Master Applicant Scoring Sheet</h2>
                <p className="score-hint">
                  Left columns auto-fill from verified online submissions. Right columns calculate the official {maxTotal}-point SubTotal. Click any applicant row to open your scoring sliders.
                </p>
              </div>
              <div className="score-sheet-controls">
                <div className="score-seg-toggle" role="group" aria-label="Score display mode">
                  <button
                    type="button"
                    className={sheetMode === 'average' ? 'score-tab-active' : 'secondary'}
                    onClick={() => setSheetMode('average')}
                  >
                    Committee Avg
                  </button>
                  <button
                    type="button"
                    className={sheetMode === 'mine' ? 'score-tab-active' : 'secondary'}
                    onClick={() => setSheetMode('mine')}
                  >
                    My Scores Only
                  </button>
                </div>
                <select
                  aria-label="Sort scoring sheet"
                  value={sheetSort}
                  onChange={(e) => setSheetSort(e.target.value as 'score' | 'name' | 'verified')}
                  className="score-sort-select"
                >
                  <option value="score">Sort: Highest SubTotal</option>
                  <option value="verified">Sort: Verified Submissions First</option>
                  <option value="name">Sort: Applicant Name (A-Z)</option>
                </select>
                <button type="button" className="secondary" onClick={() => void fetchBoard(false)}>
                  Sync Now
                </button>
              </div>
            </div>

            <div className="score-matrix-wrap">
              <table className="score-matrix">
                <thead>
                  <tr className="score-matrix-groups">
                    <th colSpan={9} className="score-grp-profile">
                      Applicant Profile (Auto-Loaded on Submit · Check &amp; Balance)
                    </th>
                    <th colSpan={criteria.length + 1} className="score-grp-rubric">
                      Scoring Criteria (Maximum Possible Points: {maxTotal})
                    </th>
                    <th colSpan={5} className="score-grp-awards">
                      Notes, Interview &amp; Award Tracking
                    </th>
                  </tr>
                  <tr className="score-matrix-cols">
                    <th className="score-col-sticky">Applicant Name</th>
                    <th>FAFSA (SAI)</th>
                    <th>High School</th>
                    <th>HS Grad</th>
                    <th>SAT / ACT</th>
                    <th>GPA HS</th>
                    <th>College</th>
                    <th>GPA Col.</th>
                    <th>Career Choice</th>
                    {criteria.map((c) => (
                      <th key={c.key} className="score-col-num">
                        {c.shortLabel}
                        <span className="score-th-max">Max {c.max}</span>
                      </th>
                    ))}
                    <th className="score-col-sub">
                      SubTotal
                      <span className="score-th-max">Max {maxTotal}</span>
                    </th>
                    <th>Other / Notes</th>
                    <th>Interview Impact</th>
                    <th className="score-col-num">25 Award</th>
                    <th className="score-col-num">26 Award</th>
                    <th className="score-col-num">{board.rubric.year.slice(-2)} Award</th>
                  </tr>
                </thead>
                <tbody>
                  {ranked.length === 0 ? (
                    <tr>
                      <td colSpan={15 + criteria.length} className="score-matrix-empty">
                        No applicants on the scoring sheet yet. As soon as students submit online, they appear here automatically.
                      </td>
                    </tr>
                  ) : (
                    ranked.map((row) => {
                      const p = row.applicant.profile;
                      const aw = row.applicant.awards;
                      const isVerified = p?.source === 'submitted';
                      const isSample = p?.source === 'sample';
                      const displayVals = sheetMode === 'mine' ? row.myEntry?.values || null : row.reviewerCount > 0 ? row.avgByCriterion : null;
                      const displayTotal = sheetMode === 'mine' ? row.myTotal : row.reviewerCount > 0 ? row.avgTotal : null;
                      const summaryNote =
                        aw?.committeeSummary ||
                        row.myEntry?.note ||
                        row.entries.map(([, e]) => e.note).find(Boolean) ||
                        '';
                      return (
                        <tr
                          key={row.applicant.id}
                          className={selectedApplicant?.id === row.applicant.id ? 'score-row-active' : ''}
                          onClick={() => handleSelectApplicant(row.applicant.id, true)}
                          title="Click to open scoring sliders & notes for this applicant"
                        >
                          <td className="score-col-sticky">
                            <div className="score-name-cell">
                              <strong>{row.applicant.name}</strong>
                              {isVerified ? (
                                <span
                                  className="score-check-badge verified"
                                  title={`Verified online submission · Ref ${p.reference || ''} · ${formatStamp(p.submittedAt)}`}
                                >
                                  ✓ Verified
                                </span>
                              ) : isSample ? (
                                <span className="score-check-badge sample">Sample</span>
                              ) : (
                                <span className="score-check-badge manual">Manual</span>
                              )}
                            </div>
                          </td>
                          <td>{p?.fafsaScore || '—'}</td>
                          <td>{p?.highSchool || '—'}</td>
                          <td>{p?.hsGraduation || '—'}</td>
                          <td>{p?.testScores || '—'}</td>
                          <td>{p?.gpaHs || '—'}</td>
                          <td>{p?.college || '—'}</td>
                          <td>{p?.gpaCollege || '—'}</td>
                          <td>{p?.careerChoice || '—'}</td>
                          {criteria.map((c) => (
                            <td key={c.key} className="score-col-num">
                              {displayVals && typeof displayVals[c.key] === 'number'
                                ? displayVals[c.key].toFixed(2)
                                : '—'}
                            </td>
                          ))}
                          <td className="score-col-sub">
                            {displayTotal !== null ? displayTotal.toFixed(2) : 'Pending'}
                          </td>
                          <td className="score-col-note">{summaryNote || '—'}</td>
                          <td className="score-col-impact">{aw?.interviewImpact || row.myEntry?.interviewImpact || '—'}</td>
                          <td className="score-col-num">{formatMoney(aw?.award2025)}</td>
                          <td className="score-col-num">{formatMoney(aw?.award2026)}</td>
                          <td className="score-col-num score-col-award-now">{formatMoney(aw?.award2027)}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {ranked.length > 0 && (
                  <tfoot>
                    <tr>
                      <td className="score-col-sticky">
                        <strong>Totals ({ranked.length} applicants)</strong>
                      </td>
                      <td colSpan={8 + criteria.length + 3}>
                        <span className="score-hint">
                          {verifiedCount} verified online submission(s) automatically matched against Foundation Outlook delivery.
                        </span>
                      </td>
                      <td className="score-col-num">
                        <strong>{formatMoney(board.applicants.reduce((s, a) => s + (a.awards?.award2025 || 0), 0))}</strong>
                      </td>
                      <td className="score-col-num">
                        <strong>{formatMoney(board.applicants.reduce((s, a) => s + (a.awards?.award2026 || 0), 0))}</strong>
                      </td>
                      <td className="score-col-num score-col-award-now">
                        <strong>{formatMoney(totalAward27)}</strong>
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>
        )}

        {activeTab === 'board' && (
          <>
            {isChair && (
              <section className="score-toolbar" aria-label="Chair roster controls">
                <div className="score-tool-group">
                  <label htmlFor="csvUploadInput">Optional CSV import (Applicant Name, FAFSA, High School, Grad, SAT/ACT, GPA HS, College, GPA Col, Career)</label>
                  <div className="score-inline">
                    <label className="button secondary score-file-btn" htmlFor="csvUploadInput">
                      Import CSV roster
                    </label>
                    <input id="csvUploadInput" type="file" accept=".csv,text/csv" hidden onChange={handleCsvImport} />
                  </div>
                </div>
                <div className="score-tool-group">
                  <label>Quick controls</label>
                  <div className="score-inline">
                    <button type="button" className="secondary" onClick={() => void fetchBoard(false)}>
                      Refresh Now
                    </button>
                    <button type="button" className="secondary" onClick={() => void handleResetDemo()}>
                      Reset 35-Pt Sample Data
                    </button>
                  </div>
                </div>
              </section>
            )}

            <div className="score-workspace">
              <section className="score-card" aria-labelledby="leaderboardHeading">
                <div className="score-card-head">
                  <div>
                    <p className="eyebrow">LIVE COMMITTEE RANKINGS</p>
                    <h2 id="leaderboardHeading">Applicant Leaderboard</h2>
                  </div>
                  <span className="score-hint">Click any row to score</span>
                </div>

                <div className="score-table-wrap">
                  <table className="score-table">
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Applicant</th>
                        <th>SubTotal</th>
                        <th>Who Scored</th>
                        <th>Tier</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ranked.map((row, idx) => {
                        const isSelected = selectedApplicant?.id === row.applicant.id;
                        return (
                          <tr
                            key={row.applicant.id}
                            className={isSelected ? 'score-row-active' : ''}
                            onClick={() => handleSelectApplicant(row.applicant.id)}
                          >
                            <td className="score-rank">#{idx + 1}</td>
                            <td>
                              <div className="score-name-cell">
                                <strong>{row.applicant.name}</strong>
                                {row.applicant.profile?.source === 'submitted' && (
                                  <span className="score-check-badge verified">✓ Verified</span>
                                )}
                              </div>
                              <span className="score-row-sub">
                                {[row.applicant.profile?.college, row.applicant.profile?.careerChoice].filter(Boolean).join(' · ') ||
                                  row.applicant.affiliation}
                              </span>
                            </td>
                            <td className="score-avg">
                              {row.reviewerCount > 0 ? `${row.avgTotal.toFixed(2)} / ${maxTotal}` : 'Pending'}
                            </td>
                            <td>
                              {row.entries.length > 0 ? (
                                <div className="score-who-pills">
                                  {row.entries.map(([seatId, entry]) => (
                                    <span
                                      key={seatId}
                                      className={seatId === session.seatId ? 'score-who-pill mine' : 'score-who-pill'}
                                      title={`Updated ${formatStamp(entry.updatedAt)}`}
                                    >
                                      {entry.reviewerName.split(' ')[0]}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="score-hint">None yet</span>
                              )}
                            </td>
                            <td>
                              <span className={`score-tier score-tier-${row.tier.tone}`}>{row.tier.label}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="score-chart-block">
                  <div className="score-card-head">
                    <div>
                      <p className="eyebrow">VISUAL COMPARISON</p>
                      <h3>Category Breakdown ({maxTotal} Pts Max)</h3>
                    </div>
                  </div>

                  <div className="score-legend" aria-label="Chart color legend">
                    {criteria.map((c) => (
                      <span key={c.key} className="score-legend-item">
                        <i className="score-swatch" style={{ background: c.color }} aria-hidden="true" />
                        {c.shortLabel} (/{c.max})
                      </span>
                    ))}
                  </div>

                  <div className="score-bars">
                    {ranked.map((row, idx) => (
                      <div key={row.applicant.id} className="score-bar-row">
                        <div className="score-bar-meta">
                          <span>
                            <strong>#{idx + 1}</strong> {row.applicant.name}
                          </span>
                          <strong>
                            {row.avgTotal.toFixed(2)} / {maxTotal}
                          </strong>
                        </div>
                        <div
                          className="score-bar-track"
                          role="img"
                          aria-label={`${row.applicant.name} average ${row.avgTotal.toFixed(2)} out of ${maxTotal}`}
                        >
                          {criteria.map((c) => {
                            const pct = ((row.avgByCriterion[c.key] || 0) / maxTotal) * 100;
                            return (
                              <span
                                key={c.key}
                                className="score-bar-seg"
                                style={{ width: `${pct}%`, background: c.color }}
                                title={`${c.label}: ${(row.avgByCriterion[c.key] || 0).toFixed(2)} / ${c.max}`}
                              />
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {isChair && (
                  <form className="score-add-form" onSubmit={handleAddApplicant}>
                    <h3>Manually add an applicant</h3>
                    <div className="score-add-grid">
                      <input
                        type="text"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Applicant name"
                        maxLength={80}
                        required
                      />
                      <input
                        type="text"
                        value={newAffiliation}
                        onChange={(e) => setNewAffiliation(e.target.value)}
                        placeholder="Role / career choice"
                        maxLength={80}
                      />
                      <button type="submit">Add Applicant</button>
                    </div>
                  </form>
                )}
              </section>

              <section className="score-card score-editor" aria-labelledby="editorHeading">
                {selectedApplicant && (
                  <>
                    <div className="score-card-head">
                      <div>
                        <p className="eyebrow">LOCKED TO YOUR LOGIN · {session.name.toUpperCase()}</p>
                        <h2 id="editorHeading">{selectedApplicant.name}</h2>
                        <p className="score-row-sub">
                          {selectedApplicant.profile?.source === 'submitted'
                            ? `✓ Verified Online Submission · Ref ${selectedApplicant.profile.reference?.slice(0, 8)} · Submitted ${formatStamp(selectedApplicant.profile.submittedAt)}`
                            : selectedApplicant.affiliation}
                        </p>
                      </div>
                      <div className="score-total-pill">
                        <span>{myExistingEntry || dirtyScore ? myTotal.toFixed(2) : '--'}</span>
                        <small>/ {maxTotal}</small>
                      </div>
                    </div>

                    <div className="score-profile-strip">
                      <div><span>FAFSA (SAI)</span><strong>{selectedApplicant.profile?.fafsaScore || '—'}</strong></div>
                      <div><span>High School</span><strong>{selectedApplicant.profile?.highSchool || '—'}</strong></div>
                      <div><span>HS Grad</span><strong>{selectedApplicant.profile?.hsGraduation || '—'}</strong></div>
                      <div><span>SAT / ACT</span><strong>{selectedApplicant.profile?.testScores || '—'}</strong></div>
                      <div><span>GPA HS</span><strong>{selectedApplicant.profile?.gpaHs || '—'}</strong></div>
                      <div><span>College</span><strong>{selectedApplicant.profile?.college || '—'}</strong></div>
                      <div><span>GPA College</span><strong>{selectedApplicant.profile?.gpaCollege || '—'}</strong></div>
                      <div><span>Career Choice</span><strong>{selectedApplicant.profile?.careerChoice || '—'}</strong></div>
                    </div>

                    {!myExistingEntry && !dirtyScore && (
                      <p className="score-hint-box">
                        You have not scored {selectedApplicant.name} yet. Adjust any slider below or click Save to record {session.name}&apos;s score.
                      </p>
                    )}

                    <div className="score-sliders">
                      {criteria.map((c) => {
                        const val = draftValues[c.key] ?? 0;
                        return (
                          <div key={c.key} className="score-slider-row">
                            <div className="score-slider-top">
                              <div>
                                <label htmlFor={`slider-${c.key}`}>
                                  {c.label} <span className="score-max-tag">(Max {c.max})</span>
                                </label>
                                {c.description && <p>{c.description}</p>}
                              </div>
                              <input
                                type="number"
                                min={0}
                                max={c.max}
                                step={c.step}
                                value={val}
                                onChange={(e) => handleCriterionChange(c, Number(e.target.value))}
                                aria-label={`${c.label} numeric score`}
                                className="score-num-input"
                              />
                            </div>
                            <input
                              id={`slider-${c.key}`}
                              type="range"
                              min={0}
                              max={c.max}
                              step={c.step}
                              value={val}
                              onChange={(e) => handleCriterionChange(c, Number(e.target.value))}
                              className="score-range"
                            />
                          </div>
                        );
                      })}
                    </div>

                    <div className="score-notes-wrap">
                      <label htmlFor="reviewerInterview">Interview Impact</label>
                      <input
                        id="reviewerInterview"
                        type="text"
                        maxLength={120}
                        value={draftInterview}
                        onChange={(e) => handleInterviewChange(e.target.value)}
                        placeholder="e.g., Excellent interview, strong poise and clear goals"
                        className="score-inline-input"
                      />
                    </div>

                    <div className="score-notes-wrap">
                      <label htmlFor="reviewerNotes">{session.name}&apos;s Other / Committee Notes</label>
                      <textarea
                        id="reviewerNotes"
                        rows={3}
                        value={draftNote}
                        onChange={(e) => handleNoteChange(e.target.value)}
                        placeholder="Club service, essay/reference highlights, or financial context..."
                      />
                    </div>

                    <div className="score-editor-foot">
                      <button
                        type="button"
                        disabled={savingScore}
                        onClick={() => void persistMyScore(selectedApplicant.id, draftValues, draftNote, draftInterview)}
                      >
                        {savingScore ? 'Saving...' : dirtyScore ? 'Save My Scores Now' : 'Saved Live'}
                      </button>
                      {isChair && (
                        <button
                          type="button"
                          className="secondary score-remove-btn"
                          onClick={() => void handleRemoveApplicant(selectedApplicant.id, selectedApplicant.name)}
                        >
                          Remove applicant
                        </button>
                      )}
                    </div>

                    {isChair && (
                      <form className="score-awards-editor" onSubmit={handleSaveApplicantMeta}>
                        <p className="eyebrow">CHAIR AWARD &amp; SHEET TRACKING</p>
                        <div className="score-awards-grid">
                          <label>
                            2025 Award ($)
                            <input
                              type="text"
                              inputMode="numeric"
                              value={metaAward25}
                              onChange={(e) => setMetaAward25(e.target.value)}
                              placeholder="0"
                            />
                          </label>
                          <label>
                            2026 Award ($)
                            <input
                              type="text"
                              inputMode="numeric"
                              value={metaAward26}
                              onChange={(e) => setMetaAward26(e.target.value)}
                              placeholder="0"
                            />
                          </label>
                          <label>
                            {board.rubric.year} Award ($)
                            <input
                              type="text"
                              inputMode="numeric"
                              value={metaAward27}
                              onChange={(e) => setMetaAward27(e.target.value)}
                              placeholder="0"
                            />
                          </label>
                        </div>
                        <label className="score-meta-field">
                          Master Sheet Interview Impact
                          <input
                            type="text"
                            maxLength={140}
                            value={metaInterview}
                            onChange={(e) => setMetaInterview(e.target.value)}
                            placeholder="Committee consensus interview impact"
                          />
                        </label>
                        <label className="score-meta-field">
                          Master Sheet Summary Note (Other Column)
                          <input
                            type="text"
                            maxLength={500}
                            value={metaSummary}
                            onChange={(e) => setMetaSummary(e.target.value)}
                            placeholder="Short note shown in the Master Scoring Sheet Other column"
                          />
                        </label>
                        <button type="submit" className="secondary" disabled={savingMeta}>
                          {savingMeta ? 'Saving...' : 'Save Awards & Sheet Notes'}
                        </button>
                      </form>
                    )}

                    <div className="score-breakdown-box">
                      <p className="eyebrow">WHO SCORED {selectedApplicant.name.toUpperCase()}</p>
                      {allEntriesForSelected.length === 0 ? (
                        <p className="score-hint">No committee scores submitted yet for this applicant.</p>
                      ) : (
                        <div className="score-breakdown-list">
                          {allEntriesForSelected.map(([seatId, entry]) => {
                            const entryTotal = sumValues(entry.values, criteria);
                            return (
                              <div key={seatId} className="score-breakdown-item">
                                <div className="score-breakdown-head">
                                  <strong>
                                    {entry.reviewerName}
                                    {seatId === session.seatId ? ' (You)' : ''}
                                  </strong>
                                  <span>
                                    <strong>
                                      {entryTotal.toFixed(2)} / {maxTotal}
                                    </strong>{' '}
                                    · {formatStamp(entry.updatedAt)}
                                  </span>
                                </div>
                                <div className="score-breakdown-nums">
                                  {criteria.map((c) => (
                                    <span key={c.key}>
                                      {c.shortLabel}: <strong>{(entry.values[c.key] ?? 0).toFixed(1)}</strong>/{c.max}
                                    </span>
                                  ))}
                                </div>
                                {entry.interviewImpact && (
                                  <p className="score-breakdown-note">Interview: {entry.interviewImpact}</p>
                                )}
                                {entry.note && <p className="score-breakdown-note">&ldquo;{entry.note}&rdquo;</p>}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </section>
            </div>
          </>
        )}

        {activeTab === 'rubric' && isChair && (
          <section className="score-card score-panel-wide">
            <div className="score-card-head">
              <div>
                <p className="eyebrow">RUBRIC CUSTOMIZER (CHAIR ONLY)</p>
                <h2>Adjust Criteria &amp; Point Weights Anytime</h2>
              </div>
            </div>

            <div className="score-excel-paste">
              <label htmlFor="excelPasteBox">
                Quick Paste from Excel Headers (optional): separate with commas, tabs, or new lines. Put max points in parentheses like{' '}
                <code>Grades/Scores (5), Other Activities (5), Work Experience (5), Perceived Financial Need (10), Essay &amp; Recs (10)</code>
              </label>
              <div className="score-excel-row">
                <textarea
                  id="excelPasteBox"
                  rows={2}
                  value={excelPaste}
                  onChange={(e) => setExcelPaste(e.target.value)}
                  placeholder="Grades/Scores (5), Other Activities (5), Work Experience (5), Perceived Financial Need (10), Essay & Recs (10)"
                />
                <button type="button" className="secondary" onClick={handleParseExcelColumns}>
                  Build Categories
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveRubric}>
              <div className="score-rubric-meta">
                <label>
                  Portal Title
                  <input type="text" value={rubricTitle} onChange={(e) => setRubricTitle(e.target.value)} maxLength={80} required />
                </label>
                <label>
                  Scholarship Year
                  <input type="text" value={rubricYear} onChange={(e) => setRubricYear(e.target.value)} maxLength={12} required />
                </label>
              </div>

              <div className="score-rubric-list">
                {rubricCriteria.map((c, idx) => (
                  <div key={c.key} className="score-rubric-row">
                    <div className="score-rubric-fields">
                      <label>
                        Category Name
                        <input
                          type="text"
                          value={c.label}
                          onChange={(e) =>
                            setRubricCriteria((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                            )
                          }
                          maxLength={60}
                          required
                        />
                      </label>
                      <label>
                        Short Label
                        <input
                          type="text"
                          value={c.shortLabel}
                          onChange={(e) =>
                            setRubricCriteria((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, shortLabel: e.target.value } : item)),
                            )
                          }
                          maxLength={24}
                          required
                        />
                      </label>
                      <label>
                        Max Points
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={c.max}
                          onChange={(e) =>
                            setRubricCriteria((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, max: Number(e.target.value) || 1 } : item)),
                            )
                          }
                          required
                        />
                      </label>
                      <label>
                        Step
                        <select
                          value={c.step}
                          onChange={(e) =>
                            setRubricCriteria((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, step: Number(e.target.value) } : item)),
                            )
                          }
                        >
                          <option value={0.5}>0.5</option>
                          <option value={1}>1</option>
                          <option value={0.25}>0.25</option>
                        </select>
                      </label>
                      <label className="score-rubric-desc">
                        Description
                        <input
                          type="text"
                          value={c.description}
                          onChange={(e) =>
                            setRubricCriteria((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item)),
                            )
                          }
                          maxLength={180}
                        />
                      </label>
                    </div>
                    <div className="score-rubric-btns">
                      <button
                        type="button"
                        className="secondary"
                        disabled={idx === 0}
                        onClick={() =>
                          setRubricCriteria((prev) => {
                            const copy = [...prev];
                            [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                            return copy;
                          })
                        }
                      >
                        Up
                      </button>
                      <button
                        type="button"
                        className="secondary"
                        disabled={idx === rubricCriteria.length - 1}
                        onClick={() =>
                          setRubricCriteria((prev) => {
                            const copy = [...prev];
                            [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                            return copy;
                          })
                        }
                      >
                        Down
                      </button>
                      <button
                        type="button"
                        className="secondary score-remove-btn"
                        disabled={rubricCriteria.length <= 1}
                        onClick={() => setRubricCriteria((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="score-rubric-tiers">
                <h3>Award Tier Thresholds (% of Total Points)</h3>
                <div className="score-tiers-grid">
                  {rubricTiers.map((t, idx) => (
                    <div key={t.tone} className="score-tier-edit">
                      <label>
                        Tier {idx + 1} Label
                        <input
                          type="text"
                          value={t.label}
                          onChange={(e) =>
                            setRubricTiers((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                            )
                          }
                          maxLength={40}
                          required
                        />
                      </label>
                      <label>
                        Min %
                        <input
                          type="number"
                          min={idx === 2 ? 0 : 1}
                          max={99}
                          disabled={idx === 2}
                          value={t.minPct}
                          onChange={(e) =>
                            setRubricTiers((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, minPct: Number(e.target.value) || 0 } : item)),
                            )
                          }
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="score-rubric-actions">
                <button
                  type="button"
                  className="secondary"
                  disabled={rubricCriteria.length >= 12}
                  onClick={() =>
                    setRubricCriteria((prev) => [
                      ...prev,
                      {
                        key: `cat_${Date.now()}`,
                        label: `New Category ${prev.length + 1}`,
                        shortLabel: `Cat ${prev.length + 1}`,
                        description: '',
                        max: 5,
                        step: 0.5,
                        color: PALETTE[prev.length % PALETTE.length],
                      },
                    ])
                  }
                >
                  + Add Category
                </button>
                <button type="submit" disabled={savingRubric}>
                  {savingRubric ? 'Saving Rubric...' : 'Save Rubric Live'}
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === 'seats' && isChair && (
          <section className="score-card score-panel-wide">
            <div className="score-card-head">
              <div>
                <p className="eyebrow">COMMITTEE ACCESS MANAGEMENT (ZERO CLUB IT NEEDED)</p>
                <h2>Committee Member Logins</h2>
              </div>
            </div>

            {issuedNotice && (
              <div className="score-issued-card" role="status">
                <strong>Access code ready for {issuedNotice.name}:</strong> <code>{issuedNotice.code}</code>
                <p>
                  Share with them: &ldquo;Sign in to the FCGC Scholarship Scoring Portal with your email{' '}
                  {issuedNotice.email ? `(${issuedNotice.email})` : '(or name)'} and personal access code {issuedNotice.code}.&rdquo;
                </p>
              </div>
            )}

            <div className="score-table-wrap">
              <table className="score-table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Last Sign-In</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {board.seats.map((seat) => (
                    <tr key={seat.id}>
                      <td><strong>{seat.name}</strong></td>
                      <td>{seat.email}</td>
                      <td>{seat.role === 'chair' ? 'Chair' : 'Member'}</td>
                      <td>
                        <span className={`score-tier ${seat.active ? 'score-tier-top' : 'score-tier-merit'}`}>
                          {seat.active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td>{formatStamp(seat.lastLoginAt)}</td>
                      <td>
                        <div className="score-seat-actions">
                          <button type="button" className="secondary" onClick={() => void handleRotateCode(seat.id)}>
                            New Code
                          </button>
                          {seat.id !== session.seatId && (
                            <button
                              type="button"
                              className="secondary score-remove-btn"
                              onClick={() => void handleToggleSeat(seat.id, !seat.active)}
                            >
                              {seat.active ? 'Disable' : 'Re-enable'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form className="score-add-form" onSubmit={handleAddSeat}>
              <h3>Add a committee member login</h3>
              <div className="score-seat-form-grid">
                <input
                  type="text"
                  value={seatName}
                  onChange={(e) => setSeatName(e.target.value)}
                  placeholder="Full name"
                  maxLength={70}
                  required
                />
                <input
                  type="email"
                  value={seatEmail}
                  onChange={(e) => setSeatEmail(e.target.value)}
                  placeholder="Email address"
                  maxLength={120}
                  required
                />
                <select value={seatRole} onChange={(e) => setSeatRole(e.target.value === 'chair' ? 'chair' : 'member')}>
                  <option value="member">Committee Member</option>
                  <option value="chair">Committee Chair</option>
                </select>
                <input
                  type="text"
                  value={seatCustomCode}
                  onChange={(e) => setSeatCustomCode(e.target.value)}
                  placeholder="Custom code (or blank = auto)"
                  maxLength={40}
                />
                <button type="submit">Create Login</button>
              </div>
            </form>
          </section>
        )}

        {activeTab === 'activity' && isChair && (
          <section className="score-card score-panel-wide">
            <div className="score-card-head">
              <div>
                <p className="eyebrow">CHECK &amp; BALANCE AUDIT TRAIL</p>
                <h2>Recent Submissions &amp; Scoring Activity</h2>
              </div>
            </div>
            <div className="score-activity-list">
              {board.activityLog.map((item, idx) => (
                <div key={`${item.at}-${idx}`} className="score-activity-row">
                  <span className="score-activity-time">{formatStamp(item.at)}</span>
                  <strong>{item.actor}</strong>
                  <span>{item.action}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="score-roadmap">
          <h3>Zero student PDFs stored here · Encrypted automatic check-and-balance</h3>
          <p>
            Every committee login code is salted and PBKDF2-SHA256 hashed, every scoring update is encrypted with AES-256-GCM inside private Cloudflare R2 storage, and every verified online submission automatically appears in the left column so the committee can reconcile applications 1-to-1 against the Foundation Outlook inbox. Full PDF packets and photos remain exclusively in Outlook.
          </p>
        </section>
      </main>
    </div>
  );
}
