'use client';
import { useEffect, useState } from 'react';
import type { ReviewFeedbackEntry } from '../../lib/store';

const CATEGORY_LABELS: Record<ReviewFeedbackEntry['category'], string> = {
  question: 'Question',
  edit: 'Wording / Edit',
  bug: 'Technical / Issue',
  approval: 'Approval / Looks Good',
};

function formatEastern(iso: string): string {
  try {
    return (
      new Date(iso).toLocaleString('en-US', {
        timeZone: 'America/New_York',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }) + ' ET'
    );
  } catch {
    return iso;
  }
}

function buildMarkdownDigest(entries: ReviewFeedbackEntry[], includeResolved: boolean): string {
  const filtered = includeResolved ? entries : entries.filter((e) => !e.resolved);
  const lines: string[] = [
    '# Fox Chapel Scholarship Foundation - Committee & Counsel Review Feedback',
    `Exported: ${formatEastern(new Date().toISOString())} | Notes included: ${filtered.length} (${entries.filter((e) => !e.resolved).length} open, ${entries.filter((e) => e.resolved).length} resolved)`,
    '',
  ];
  if (filtered.length === 0) {
    lines.push('_No feedback notes match this filter._');
    return lines.join('\n');
  }

  const bySection = new Map<string, ReviewFeedbackEntry[]>();
  for (const item of filtered) {
    const key = item.section || 'General / Overall';
    const arr = bySection.get(key) || [];
    arr.push(item);
    bySection.set(key, arr);
  }

  for (const [section, list] of bySection.entries()) {
    lines.push(`## ${section}`);
    for (const item of list) {
      const statusTag = item.resolved ? '[RESOLVED] ' : '';
      lines.push(
        `- ${statusTag}**[${CATEGORY_LABELS[item.category] || item.category}]** **${item.reviewerName}** (${item.reviewerRole}) · ${formatEastern(item.createdAt)} · \`${item.page}\``,
      );
      for (const commentLine of item.comment.split('\n')) {
        lines.push(`  > ${commentLine}`);
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

export default function ReviewFeedbackPanel({
  onCountChange,
}: {
  onCountChange?: (openCount: number) => void;
}) {
  const [entries, setEntries] = useState<ReviewFeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [showResolved, setShowResolved] = useState(true);
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
    void refresh();
  }, []);

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/review-feedback', { cache: 'no-store' });
      const body = (await res.json()) as { entries?: ReviewFeedbackEntry[]; error?: string };
      if (!res.ok) throw new Error(body.error || 'Could not load review feedback.');
      const list = body.entries || [];
      setEntries(list);
      onCountChange?.(list.filter((e) => !e.resolved).length);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load review feedback.');
    } finally {
      setLoading(false);
    }
  }

  async function toggleResolved(item: ReviewFeedbackEntry) {
    setError('');
    try {
      const res = await fetch('/api/review-feedback', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, resolved: !item.resolved }),
      });
      const body = (await res.json()) as { entry?: ReviewFeedbackEntry; error?: string };
      if (!res.ok || !body.entry) throw new Error(body.error || 'Could not update note.');
      const next = entries.map((e) => (e.id === item.id ? body.entry! : e));
      setEntries(next);
      onCountChange?.(next.filter((e) => !e.resolved).length);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update note.');
    }
  }

  async function removeNote(id: string) {
    setError('');
    try {
      const res = await fetch(`/api/review-feedback?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Could not delete note.');
      const next = entries.filter((e) => e.id !== id);
      setEntries(next);
      onCountChange?.(next.filter((e) => !e.resolved).length);
      setStatus('Deleted review note.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete note.');
    }
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(label);
    } catch {
      setError('Clipboard copy was blocked by the browser. Use Download instead.');
    }
  }

  function downloadFile(content: string, filename: string, mime: string) {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  const openCount = entries.filter((e) => !e.resolved).length;
  const visible = showResolved ? entries : entries.filter((e) => !e.resolved);
  const reviewHomeLink = origin ? `${origin}/?review=1` : '/?review=1';

  return (
    <div className="v2-stack">
      <section className="editor-section">
        <p className="eyebrow">PRIVATE REVIEW LINK · INVISIBLE TO STUDENTS</p>
        <h2>Committee &amp; Counsel Review Feedback</h2>
        <p>
          Share the special review link below with the Scholarship Committee and legal counsel. It adds a floating{' '}
          <strong>Review Feedback</strong> button on the homepage and every section of the application so reviewers can
          log questions or wording edits right as they browse. Regular students never see it.
        </p>
        <div className="v2-recipients-box">
          <h3>Shareable Committee Review Link</h3>
          <p>
            <code>{reviewHomeLink}</code>
          </p>
          <div className="v2-button-row">
            <button
              type="button"
              onClick={() => void copyText(reviewHomeLink, 'Copied committee review link to clipboard.')}
            >
              Copy review link
            </button>
            <a className="button secondary" href="/?review=1" target="_blank" rel="noopener">
              Test review mode ↗
            </a>
          </div>
        </div>
      </section>

      <section className="editor-section">
        <div className="v2-list-header">
          <div>
            <p className="eyebrow">CENTRAL FEEDBACK LOG</p>
            <h2>
              Submitted notes ({openCount} open · {entries.length} total)
            </h2>
          </div>
          <button type="button" className="secondary" onClick={() => void refresh()} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        <div className="v2-button-row" style={{ marginBottom: '14px' }}>
          <button
            type="button"
            disabled={entries.length === 0}
            onClick={() =>
              void copyText(
                buildMarkdownDigest(entries, false),
                `Copied ${openCount} open feedback note(s) ready to paste.`,
              )
            }
          >
            Copy all open feedback (paste into AI)
          </button>
          <button
            type="button"
            className="secondary"
            disabled={entries.length === 0}
            onClick={() =>
              downloadFile(
                buildMarkdownDigest(entries, true),
                'fcgc-scholarship-review-feedback.md',
                'text/markdown',
              )
            }
          >
            Download Markdown (.md)
          </button>
          <button
            type="button"
            className="secondary"
            disabled={entries.length === 0}
            onClick={() =>
              downloadFile(
                JSON.stringify({ exportedAt: new Date().toISOString(), entries }, null, 2),
                'fcgc-scholarship-review-feedback.json',
                'application/json',
              )
            }
          >
            Download JSON
          </button>
        </div>

        <label className="check" style={{ marginBottom: '12px' }}>
          <input
            type="checkbox"
            checked={showResolved}
            onChange={(e) => setShowResolved(e.target.checked)}
          />
          <span>Show resolved notes</span>
        </label>

        {status && (
          <p className="v2-callout v2-callout-ok" role="status">
            {status}
          </p>
        )}
        {error && (
          <p className="v2-callout v2-callout-err" role="alert">
            {error}
          </p>
        )}

        {loading ? (
          <p className="fine">Loading saved review notes…</p>
        ) : visible.length === 0 ? (
          <p className="fine">
            No feedback notes yet. Once committee members or counsel leave notes using the review link above, every
            note will appear here in one place.
          </p>
        ) : (
          <ol className="v2-history-list">
            {visible.map((item) => (
              <li
                key={item.id}
                className="v2-history-item"
                style={item.resolved ? { opacity: 0.65 } : undefined}
              >
                <div>
                  <p style={{ margin: '0 0 4px' }}>
                    <span className={item.resolved ? 'v2-pill ok' : 'v2-pill warn'}>
                      {item.resolved ? '✓ Resolved' : CATEGORY_LABELS[item.category] || item.category}
                    </span>{' '}
                    <strong>{item.section}</strong>
                  </p>
                  <p className="fine" style={{ margin: '0 0 8px' }}>
                    {item.reviewerName} ({item.reviewerRole}) · {formatEastern(item.createdAt)} ·{' '}
                    <code>{item.page}</code>
                  </p>
                  <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{item.comment}</p>
                </div>
                <div className="v2-button-row">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => void toggleResolved(item)}
                  >
                    {item.resolved ? 'Reopen' : 'Mark resolved'}
                  </button>
                  <button
                    type="button"
                    className="secondary v2-danger-outline"
                    onClick={() => void removeNote(item.id)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
