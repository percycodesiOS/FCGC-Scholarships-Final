import { editorUser, sameOrigin } from '../../../lib/auth';
import {
  deleteReviewFeedback,
  listReviewFeedback,
  saveReviewFeedback,
  setReviewFeedbackResolved,
  type ReviewFeedbackCategory,
} from '../../../lib/store';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };

const ALLOWED_CATEGORIES = new Set<ReviewFeedbackCategory>(['question', 'edit', 'bug', 'approval']);

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim().slice(0, maxLen);
}

/**
 * Private read for authorized Foundation editors (Janet & Kenny inside /manage).
 */
export async function GET() {
  if (!(await editorUser())) {
    return Response.json({ error: 'Sign in with an authorized editor account.' }, { status: 403, headers });
  }
  const entries = await listReviewFeedback(200);
  return Response.json({ entries }, { headers });
}

/**
 * Save a committee/counsel review note submitted from the ?review=1 floating drawer.
 * Strictly same-origin, bounded payload, zero PII exposure on public reads.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return Response.json({ error: 'Invalid request origin.' }, { status: 403, headers });
  }
  try {
    const raw = await request.text();
    if (raw.length > 12_000) {
      return Response.json({ error: 'Feedback note is too large.' }, { status: 413, headers });
    }
    const body = JSON.parse(raw) as Record<string, unknown>;

    // Silent honeypot for automated bots
    if (typeof body.website === 'string' && body.website.trim().length > 0) {
      return Response.json({ ok: true }, { status: 201, headers });
    }

    const reviewerName = cleanText(body.reviewerName, 80);
    const reviewerRole = cleanText(body.reviewerRole, 60) || 'Committee Member';
    const page = cleanText(body.page, 120) || '/';
    const section = cleanText(body.section, 120) || 'General / Overall';
    const rawCategory = cleanText(body.category, 20).toLowerCase() as ReviewFeedbackCategory;
    const category: ReviewFeedbackCategory = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'question';
    const comment = cleanText(body.comment, 4000);

    if (!reviewerName) {
      return Response.json({ error: 'Please enter your name so we know who left the note.' }, { status: 400, headers });
    }
    if (comment.length < 2) {
      return Response.json({ error: 'Please enter a short note or question before submitting.' }, { status: 400, headers });
    }

    const entry = await saveReviewFeedback({
      reviewerName,
      reviewerRole,
      page,
      section,
      category,
      comment,
    });
    return Response.json({ ok: true, entry }, { status: 201, headers });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : 'Could not save feedback note.' },
      { status: 400, headers },
    );
  }
}

export async function PATCH(request: Request) {
  if (!(await editorUser()) || !sameOrigin(request)) {
    return Response.json({ error: 'Open Manage scholarship and sign in.' }, { status: 403, headers });
  }
  try {
    const raw = await request.text();
    if (raw.length > 1000) throw new Error('Request is too large.');
    const body = JSON.parse(raw) as { id?: string; resolved?: boolean };
    if (!body.id) throw new Error('Missing feedback note ID.');
    const updated = await setReviewFeedbackResolved(body.id, !!body.resolved);
    if (!updated) {
      return Response.json({ error: 'Feedback note not found.' }, { status: 404, headers });
    }
    return Response.json({ entry: updated }, { headers });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : 'Could not update feedback note.' },
      { status: 400, headers },
    );
  }
}

export async function DELETE(request: Request) {
  if (!(await editorUser()) || !sameOrigin(request)) {
    return Response.json({ error: 'Open Manage scholarship and sign in.' }, { status: 403, headers });
  }
  const url = new URL(request.url);
  const id = url.searchParams.get('id') || '';
  if (!id) {
    return Response.json({ error: 'Missing feedback note ID.' }, { status: 400, headers });
  }
  const ok = await deleteReviewFeedback(id);
  if (!ok) {
    return Response.json({ error: 'Invalid feedback note ID.' }, { status: 400, headers });
  }
  return Response.json({ ok: true }, { headers });
}
