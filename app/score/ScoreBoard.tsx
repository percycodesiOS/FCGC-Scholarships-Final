'use client';

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';

type CriterionKey = 'academic' | 'essay' | 'recommendation' | 'financialNeed' | 'interview';

type Criterion = {
  key: CriterionKey;
  label: string;
  shortLabel: string;
  description: string;
  max: number;
  barClass: string;
};

type ScoreMap = Record<CriterionKey, number>;

type Applicant = {
  id: string;
  name: string;
  affiliation: string;
  scoresByReviewer: Record<string, ScoreMap>;
  notesByReviewer: Record<string, string>;
};

type StoredState = {
  reviewers: string[];
  activeReviewer: string;
  applicants: Applicant[];
};

const STORAGE_KEY = 'fcgc_score_portal_v1';

const CRITERIA: Criterion[] = [
  {
    key: 'academic',
    label: 'Academic Performance',
    shortLabel: 'Academic',
    description: 'Transcript strength, coursework rigor, GPA, and test scores.',
    max: 10,
    barClass: 'score-seg-academic',
  },
  {
    key: 'essay',
    label: 'Personal Essay & Goals',
    shortLabel: 'Essay',
    description: 'Clarity of educational and career goals, writing quality, and personal story.',
    max: 10,
    barClass: 'score-seg-essay',
  },
  {
    key: 'recommendation',
    label: 'Recommendation & Character',
    shortLabel: 'Reference',
    description: 'Strength of outside recommendation, service, work ethic, and Club standing.',
    max: 10,
    barClass: 'score-seg-rec',
  },
  {
    key: 'financialNeed',
    label: 'Financial Need Context',
    shortLabel: 'Financial',
    description: 'Estimated unfunded need, family context, and scholarship impact.',
    max: 10,
    barClass: 'score-seg-need',
  },
  {
    key: 'interview',
    label: 'Personal Interview',
    shortLabel: 'Interview',
    description: 'Poise, motivation, preparation, and overall committee impression.',
    max: 10,
    barClass: 'score-seg-interview',
  },
];

const MAX_TOTAL = CRITERIA.reduce((sum, c) => sum + c.max, 0);

const EMPTY_SCORES: ScoreMap = {
  academic: 7,
  essay: 7,
  recommendation: 7,
  financialNeed: 7,
  interview: 7,
};

const INITIAL_STATE: StoredState = {
  reviewers: ['Reviewer 1', 'Reviewer 2', 'Reviewer 3'],
  activeReviewer: 'Reviewer 1',
  applicants: [
    {
      id: 'sample-a',
      name: 'Sample Applicant A',
      affiliation: 'Caddie · Mechanical Engineering',
      scoresByReviewer: {
        'Reviewer 1': { academic: 9.5, essay: 9.0, recommendation: 9.5, financialNeed: 8.5, interview: 9.5 },
        'Reviewer 2': { academic: 9.0, essay: 8.5, recommendation: 9.0, financialNeed: 9.0, interview: 9.0 },
      },
      notesByReviewer: {
        'Reviewer 1': 'Strong interview presence, clear engineering goals, 4 years caddying.',
        'Reviewer 2': 'Very prepared and thoughtful answers about financing college.',
      },
    },
    {
      id: 'sample-b',
      name: 'Sample Applicant B',
      affiliation: 'Club Employee · Nursing',
      scoresByReviewer: {
        'Reviewer 1': { academic: 8.5, essay: 9.5, recommendation: 9.0, financialNeed: 9.5, interview: 8.5 },
        'Reviewer 2': { academic: 8.5, essay: 9.0, recommendation: 8.5, financialNeed: 9.0, interview: 9.0 },
      },
      notesByReviewer: {
        'Reviewer 1': 'Compelling personal essay and significant documented financial need.',
        'Reviewer 2': 'Standout outside recommendation from clinical mentor.',
      },
    },
    {
      id: 'sample-c',
      name: 'Sample Applicant C',
      affiliation: 'Child of Employee · Education',
      scoresByReviewer: {
        'Reviewer 1': { academic: 8.0, essay: 8.5, recommendation: 8.5, financialNeed: 7.5, interview: 8.5 },
        'Reviewer 2': { academic: 8.5, essay: 8.0, recommendation: 8.0, financialNeed: 8.0, interview: 8.0 },
      },
      notesByReviewer: {
        'Reviewer 1': 'Great community involvement and clear path toward teaching.',
        'Reviewer 2': 'Consistent academic record and warm interview.',
      },
    },
    {
      id: 'sample-d',
      name: 'Sample Applicant D',
      affiliation: 'Caddie · Finance',
      scoresByReviewer: {
        'Reviewer 1': { academic: 8.5, essay: 7.5, recommendation: 8.0, financialNeed: 6.5, interview: 8.0 },
        'Reviewer 2': { academic: 8.0, essay: 7.5, recommendation: 7.5, financialNeed: 7.0, interview: 7.5 },
      },
      notesByReviewer: {
        'Reviewer 1': 'Solid GPA and dependable Club caddie; lower unfunded gap.',
        'Reviewer 2': 'Good interview, essay could be a bit more detailed.',
      },
    },
  ],
};

function sumScores(s: ScoreMap): number {
  return CRITERIA.reduce((acc, c) => acc + (Number(s[c.key]) || 0), 0);
}

function tierForAverage(avg: number): { label: string; tone: 'top' | 'strong' | 'merit' } {
  if (avg >= 43) return { label: 'Top Award Tier', tone: 'top' };
  if (avg >= 38) return { label: 'Strong Finalist', tone: 'strong' };
  return { label: 'Merit Consideration', tone: 'merit' };
}

function csvEscape(value: string | number): string {
  const s = String(value ?? '');
  if (/[",\r\n]/.test(s)) return '"' + s.replaceAll('"', '""') + '"';
  return s;
}

export default function ScoreBoard() {
  const [state, setState] = useState<StoredState>(INITIAL_STATE);
  const [selectedId, setSelectedId] = useState<string>(INITIAL_STATE.applicants[0].id);
  const [newName, setNewName] = useState('');
  const [newAffiliation, setNewAffiliation] = useState('');
  const [newReviewer, setNewReviewer] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredState>;
        if (Array.isArray(parsed.applicants) && parsed.applicants.length > 0 && Array.isArray(parsed.reviewers)) {
          const loaded: StoredState = {
            reviewers: parsed.reviewers.length ? parsed.reviewers : INITIAL_STATE.reviewers,
            activeReviewer: parsed.activeReviewer || parsed.reviewers[0] || 'Reviewer 1',
            applicants: parsed.applicants,
          };
          setState(loaded);
          setSelectedId(loaded.applicants[0].id);
        }
      }
    } catch {
      // Ignore storage errors and keep sample data.
    }
  }, []);

  const persist = (next: StoredState) => {
    setState(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors in private browsing.
    }
  };

  const ranked = useMemo(() => {
    return state.applicants
      .map((app) => {
        const entries = Object.entries(app.scoresByReviewer || {});
        const reviewerCount = entries.length;
        const totals = entries.map(([, map]) => sumScores(map));
        const avgTotal = reviewerCount ? totals.reduce((a, b) => a + b, 0) / reviewerCount : 0;
        const spread = reviewerCount > 1 ? Math.max(...totals) - Math.min(...totals) : 0;
        const avgByCriterion = {} as ScoreMap;
        for (const c of CRITERIA) {
          avgByCriterion[c.key] = reviewerCount
            ? entries.reduce((acc, [, map]) => acc + (Number(map[c.key]) || 0), 0) / reviewerCount
            : 0;
        }
        return {
          applicant: app,
          reviewerCount,
          avgTotal,
          spread,
          avgByCriterion,
          tier: tierForAverage(avgTotal),
        };
      })
      .sort((a, b) => b.avgTotal - a.avgTotal);
  }, [state.applicants]);

  const selectedApplicant = useMemo(
    () => state.applicants.find((a) => a.id === selectedId) || state.applicants[0] || null,
    [state.applicants, selectedId],
  );

  const activeScores: ScoreMap = selectedApplicant
    ? selectedApplicant.scoresByReviewer[state.activeReviewer] || EMPTY_SCORES
    : EMPTY_SCORES;

  const activeNote = selectedApplicant
    ? selectedApplicant.notesByReviewer[state.activeReviewer] || ''
    : '';

  const hasActiveScore = selectedApplicant
    ? Boolean(selectedApplicant.scoresByReviewer[state.activeReviewer])
    : false;

  const updateScore = (key: CriterionKey, rawValue: number) => {
    if (!selectedApplicant) return;
    const clamped = Math.max(0, Math.min(10, Math.round(rawValue * 2) / 2));
    const nextApps = state.applicants.map((app) => {
      if (app.id !== selectedApplicant.id) return app;
      const existing = app.scoresByReviewer[state.activeReviewer] || { ...EMPTY_SCORES };
      return {
        ...app,
        scoresByReviewer: {
          ...app.scoresByReviewer,
          [state.activeReviewer]: { ...existing, [key]: clamped },
        },
      };
    });
    persist({ ...state, applicants: nextApps });
  };

  const updateNote = (note: string) => {
    if (!selectedApplicant) return;
    const nextApps = state.applicants.map((app) => {
      if (app.id !== selectedApplicant.id) return app;
      return {
        ...app,
        notesByReviewer: {
          ...app.notesByReviewer,
          [state.activeReviewer]: note,
        },
      };
    });
    persist({ ...state, applicants: nextApps });
  };

  const handleAddApplicant = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    if (!cleanName) return;
    const id = 'app-' + Date.now();
    const created: Applicant = {
      id,
      name: cleanName,
      affiliation: newAffiliation.trim() || '2027 Applicant',
      scoresByReviewer: {},
      notesByReviewer: {},
    };
    const next: StoredState = {
      ...state,
      applicants: [...state.applicants, created],
    };
    persist(next);
    setSelectedId(id);
    setNewName('');
    setNewAffiliation('');
    setStatusMsg(`Added "${cleanName}" to the scoring board.`);
  };

  const handleRemoveApplicant = (id: string) => {
    if (state.applicants.length <= 1) return;
    const target = state.applicants.find((a) => a.id === id);
    const nextApps = state.applicants.filter((a) => a.id !== id);
    persist({ ...state, applicants: nextApps });
    if (selectedId === id) {
      setSelectedId(nextApps[0].id);
    }
    if (target) setStatusMsg(`Removed "${target.name}" from this browser session.`);
  };

  const handleAddReviewer = (e: FormEvent) => {
    e.preventDefault();
    const clean = newReviewer.trim();
    if (!clean) return;
    if (state.reviewers.includes(clean)) {
      persist({ ...state, activeReviewer: clean });
      setNewReviewer('');
      return;
    }
    persist({
      ...state,
      reviewers: [...state.reviewers, clean],
      activeReviewer: clean,
    });
    setNewReviewer('');
    setStatusMsg(`Switched active reviewer to "${clean}".`);
  };

  const handleCsvImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const imported: Applicant[] = [];
      lines.forEach((line, idx) => {
        const parts = line.split(',').map((p) => p.replace(/^"|"$/g, '').trim());
        const name = parts[0] || '';
        if (!name) return;
        if (idx === 0 && /^(name|applicant|student)$/i.test(name)) return;
        imported.push({
          id: 'csv-' + Date.now() + '-' + idx,
          name,
          affiliation: parts[1] || 'Imported from CSV',
          scoresByReviewer: {},
          notesByReviewer: {},
        });
      });
      if (imported.length === 0) {
        setStatusMsg('No applicant names were found in that CSV file.');
        return;
      }
      const next: StoredState = {
        ...state,
        applicants: [...state.applicants, ...imported],
      };
      persist(next);
      setSelectedId(imported[0].id);
      setStatusMsg(`Imported ${imported.length} applicant(s) from ${file.name}.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportCsv = () => {
    const headers = [
      'Rank',
      'Applicant',
      'Affiliation',
      ...CRITERIA.map((c) => `${c.shortLabel} Avg (/${c.max})`),
      `Committee Avg (/${MAX_TOTAL})`,
      'Reviewers Scored',
      'Score Spread',
      'Suggested Tier',
    ];
    const rows = ranked.map((r, i) => [
      i + 1,
      r.applicant.name,
      r.applicant.affiliation,
      ...CRITERIA.map((c) => r.avgByCriterion[c.key].toFixed(1)),
      r.avgTotal.toFixed(1),
      r.reviewerCount,
      r.spread.toFixed(1),
      r.tier.label,
    ]);
    const csv = [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'FCGC-Committee-Scores-2027.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusMsg('Exported Excel-ready CSV: FCGC-Committee-Scores-2027.csv');
  };

  const handleResetDemo = () => {
    persist(INITIAL_STATE);
    setSelectedId(INITIAL_STATE.applicants[0].id);
    setStatusMsg('Reset to the 4 sample preview applicants.');
  };

  const activeTotal = sumScores(activeScores);
  const committeeTopAvg = ranked.length ? ranked[0].avgTotal : 0;

  return (
    <div className="score-shell">
      <div className="score-ribbon">
        <div>
          <span className="score-badge">PREVIEW PROTOTYPE</span>
          <span>Committee Interview Scoring Portal · Sample preview data only (zero real student records)</span>
        </div>
        <div className="score-ribbon-links">
          <a href="/">← Scholarship website</a>
          <a href="/manage">Control Center ↗</a>
        </div>
      </div>

      <header className="score-header">
        <div className="score-brand">
          <img src="/fcgc-crest.gif" alt="Fox Chapel Golf Club crest" />
          <div>
            <p className="eyebrow">FOX CHAPEL GOLF CLUB SCHOLARSHIP FOUNDATION</p>
            <h1>Committee Interview Scoring</h1>
            <p className="score-sub">
              Replace the manual Excel tally sheet with live committee scoring, automatic averages, and side-by-side category comparisons.
            </p>
          </div>
        </div>
        <div className="score-header-actions">
          <button type="button" onClick={handleExportCsv}>
            Export CSV (Excel)
          </button>
          <button type="button" className="secondary" onClick={() => window.print()}>
            Print Summary
          </button>
          <button type="button" className="secondary" onClick={handleResetDemo}>
            Reset Sample Data
          </button>
        </div>
      </header>

      <main className="score-main">
        <section className="score-stats" aria-label="Committee scoring overview">
          <div className="score-stat-card">
            <span className="score-stat-label">Applicants on board</span>
            <strong>{state.applicants.length}</strong>
            <small>No application PDFs stored here</small>
          </div>
          <div className="score-stat-card">
            <span className="score-stat-label">Active reviewer</span>
            <strong>{state.activeReviewer}</strong>
            <small>{state.reviewers.length} committee seats configured</small>
          </div>
          <div className="score-stat-card">
            <span className="score-stat-label">Current top average</span>
            <strong>
              {committeeTopAvg.toFixed(1)} <span className="score-muted">/ {MAX_TOTAL}</span>
            </strong>
            <small>{ranked[0] ? ranked[0].applicant.name : 'No scores yet'}</small>
          </div>
        </section>

        <section className="score-toolbar" aria-label="Reviewer and applicant controls">
          <div className="score-tool-group">
            <label htmlFor="activeReviewerSelect">Scoring as committee member</label>
            <div className="score-inline">
              <select
                id="activeReviewerSelect"
                value={state.activeReviewer}
                onChange={(e) => persist({ ...state, activeReviewer: e.target.value })}
              >
                {state.reviewers.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <form className="score-inline" onSubmit={handleAddReviewer}>
                <input
                  type="text"
                  value={newReviewer}
                  onChange={(e) => setNewReviewer(e.target.value)}
                  placeholder="Add reviewer name..."
                  maxLength={50}
                  aria-label="New committee reviewer name"
                />
                <button type="submit" className="secondary">
                  Add
                </button>
              </form>
            </div>
          </div>

          <div className="score-tool-group">
            <label htmlFor="csvUploadInput">Quick roster import (CSV)</label>
            <div className="score-inline">
              <label className="button secondary score-file-btn" htmlFor="csvUploadInput">
                Upload applicant names (.csv)
              </label>
              <input id="csvUploadInput" type="file" accept=".csv,text/csv" hidden onChange={handleCsvImport} />
            </div>
          </div>
        </section>

        {statusMsg && (
          <p className="score-status" role="status">
            {statusMsg}
          </p>
        )}

        <div className="score-workspace">
          <section className="score-card" aria-labelledby="leaderboardHeading">
            <div className="score-card-head">
              <div>
                <p className="eyebrow">LIVE COMMITTEE RANKINGS</p>
                <h2 id="leaderboardHeading">Applicant Leaderboard</h2>
              </div>
              <span className="score-hint">Click any row to score or edit</span>
            </div>

            <div className="score-table-wrap">
              <table className="score-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Applicant</th>
                    <th>Committee Avg</th>
                    <th>Reviewers</th>
                    <th>Spread</th>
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
                        onClick={() => setSelectedId(row.applicant.id)}
                      >
                        <td className="score-rank">#{idx + 1}</td>
                        <td>
                          <strong>{row.applicant.name}</strong>
                          <span className="score-row-sub">{row.applicant.affiliation}</span>
                        </td>
                        <td className="score-avg">
                          {row.reviewerCount > 0 ? `${row.avgTotal.toFixed(1)} / ${MAX_TOTAL}` : 'Pending'}
                        </td>
                        <td>{row.reviewerCount}</td>
                        <td>{row.reviewerCount > 1 ? `±${row.spread.toFixed(1)}` : '0.0'}</td>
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
                  <h3>Category Breakdown by Applicant</h3>
                </div>
              </div>

              <div className="score-legend" aria-label="Chart color legend">
                {CRITERIA.map((c) => (
                  <span key={c.key} className="score-legend-item">
                    <i className={`score-swatch ${c.barClass}`} aria-hidden="true" />
                    {c.shortLabel}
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
                      <strong>{row.avgTotal.toFixed(1)} / {MAX_TOTAL}</strong>
                    </div>
                    <div className="score-bar-track" role="img" aria-label={`${row.applicant.name} average ${row.avgTotal.toFixed(1)} out of ${MAX_TOTAL}`}>
                      {CRITERIA.map((c) => {
                        const pct = (row.avgByCriterion[c.key] / MAX_TOTAL) * 100;
                        return (
                          <span
                            key={c.key}
                            className={`score-bar-seg ${c.barClass}`}
                            style={{ width: `${pct}%` }}
                            title={`${c.label}: ${row.avgByCriterion[c.key].toFixed(1)} / ${c.max}`}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <form className="score-add-form" onSubmit={handleAddApplicant}>
              <h3>Add an applicant</h3>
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
                  placeholder="Role / major (e.g., Caddie · Biology)"
                  maxLength={80}
                />
                <button type="submit">Add Applicant</button>
              </div>
            </form>
          </section>

          <section className="score-card score-editor" aria-labelledby="editorHeading">
            {selectedApplicant && (
              <>
                <div className="score-card-head">
                  <div>
                    <p className="eyebrow">SCORING SHEET · {state.activeReviewer.toUpperCase()}</p>
                    <h2 id="editorHeading">{selectedApplicant.name}</h2>
                    <p className="score-row-sub">{selectedApplicant.affiliation}</p>
                  </div>
                  <div className="score-total-pill">
                    <span>{hasActiveScore ? activeTotal.toFixed(1) : '—'}</span>
                    <small>/ {MAX_TOTAL}</small>
                  </div>
                </div>

                {!hasActiveScore && (
                  <p className="score-hint-box">
                    {state.activeReviewer} has not scored {selectedApplicant.name} yet. Move any slider below to save this member&apos;s score.
                  </p>
                )}

                <div className="score-sliders">
                  {CRITERIA.map((c) => {
                    const val = activeScores[c.key];
                    return (
                      <div key={c.key} className="score-slider-row">
                        <div className="score-slider-top">
                          <div>
                            <label htmlFor={`slider-${c.key}`}>{c.label}</label>
                            <p>{c.description}</p>
                          </div>
                          <input
                            type="number"
                            min={0}
                            max={c.max}
                            step={0.5}
                            value={val}
                            onChange={(e) => updateScore(c.key, Number(e.target.value))}
                            aria-label={`${c.label} numeric score`}
                            className="score-num-input"
                          />
                        </div>
                        <input
                          id={`slider-${c.key}`}
                          type="range"
                          min={0}
                          max={c.max}
                          step={0.5}
                          value={val}
                          onChange={(e) => updateScore(c.key, Number(e.target.value))}
                          className="score-range"
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="score-notes-wrap">
                  <label htmlFor="reviewerNotes">{state.activeReviewer}&apos;s interview notes</label>
                  <textarea
                    id="reviewerNotes"
                    rows={3}
                    value={activeNote}
                    onChange={(e) => updateNote(e.target.value)}
                    placeholder="Optional highlights from the interview..."
                  />
                </div>

                <div className="score-editor-foot">
                  <span className="score-hint">Auto-saved in this browser for instant preview</span>
                  {state.applicants.length > 1 && (
                    <button
                      type="button"
                      className="secondary score-remove-btn"
                      onClick={() => handleRemoveApplicant(selectedApplicant.id)}
                    >
                      Remove applicant
                    </button>
                  )}
                </div>
              </>
            )}
          </section>
        </div>

        <section className="score-roadmap">
          <h3>Ready to customize to the Committee&apos;s exact rubric</h3>
          <p>
            This preview runs right inside your browser with zero real student data so the committee can test-drive it today. Once the committee shares its exact Excel scoring columns and point weights, we can swap them in and wire live multi-member saving into the same Office 365 login used by <code>/manage</code>, storing only applicant names and scores (never student PDFs or financial records).
          </p>
        </section>
      </main>
    </div>
  );
}
