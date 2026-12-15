import { sameOrigin } from '../../../../lib/auth';
import {
  authenticateSeat,
  checkLoginRateLimit,
  clearLoginFailures,
  INITIAL_COMMITTEE_ACCOUNTS,
  recordLoginFailure,
  resolveScoreSession,
  SCORE_COOKIE_DEV,
  SCORE_COOKIE_SECURE,
} from '../../../../lib/score-store';
import { signScoreSession } from '../../../../lib/security';

export const dynamic = 'force-dynamic';

const noStoreHeaders = { 'Cache-Control': 'no-store' };

function clientIpKey(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'local'
  );
}

export async function GET() {
  const session = await resolveScoreSession();
  const isDev = Boolean(import.meta.env.DEV);
  return Response.json(
    {
      session,
      devPreview: isDev,
      previewAccounts: isDev
        ? INITIAL_COMMITTEE_ACCOUNTS.map((a) => ({
            name: a.name,
            email: a.email,
            role: a.role,
            code: a.code,
          }))
        : [],
    },
    { headers: noStoreHeaders },
  );
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return Response.json({ error: 'Invalid request origin.' }, { status: 403, headers: noStoreHeaders });
  }

  const ipKey = clientIpKey(request);
  if (!checkLoginRateLimit(ipKey)) {
    return Response.json(
      { error: 'Too many sign-in attempts. Please wait a few minutes and try again.' },
      { status: 429, headers: noStoreHeaders },
    );
  }

  try {
    const raw = await request.text();
    if (raw.length > 2048) {
      return Response.json({ error: 'Request is too large.' }, { status: 413, headers: noStoreHeaders });
    }
    const body = JSON.parse(raw) as { identifier?: unknown; passcode?: unknown };
    const identifier = typeof body.identifier === 'string' ? body.identifier.trim().slice(0, 120) : '';
    const passcode = typeof body.passcode === 'string' ? body.passcode.trim().slice(0, 80) : '';

    if (!identifier || !passcode) {
      return Response.json(
        { error: 'Enter your committee name or email and your personal access code.' },
        { status: 400, headers: noStoreHeaders },
      );
    }

    const auth = await authenticateSeat(identifier, passcode);
    if (!auth) {
      recordLoginFailure(ipKey);
      return Response.json(
        { error: 'That name/email or access code did not match an active committee seat.' },
        { status: 401, headers: noStoreHeaders },
      );
    }

    clearLoginFailures(ipKey);
    const token = await signScoreSession({
      seatId: auth.seat.id,
      name: auth.seat.name,
      email: auth.seat.email,
      role: auth.seat.role,
    });

    const isHttps = new URL(request.url).protocol === 'https:';
    const cookieName = isHttps ? SCORE_COOKIE_SECURE : SCORE_COOKIE_DEV;
    const cookieParts = [
      `${cookieName}=${token}`,
      'HttpOnly',
      'SameSite=Lax',
      'Path=/',
      'Max-Age=43200',
    ];
    if (isHttps) cookieParts.push('Secure');

    return new Response(
      JSON.stringify({
        ok: true,
        session: {
          seatId: auth.seat.id,
          name: auth.seat.name,
          email: auth.seat.email,
          role: auth.seat.role,
          provider: 'passcode',
        },
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'Set-Cookie': cookieParts.join('; '),
        },
      },
    );
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : 'Could not sign in.' },
      { status: 400, headers: noStoreHeaders },
    );
  }
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) {
    return Response.json({ error: 'Invalid request origin.' }, { status: 403, headers: noStoreHeaders });
  }
  const headers = new Headers({
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  });
  headers.append('Set-Cookie', `${SCORE_COOKIE_SECURE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`);
  headers.append('Set-Cookie', `${SCORE_COOKIE_DEV}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
  return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
}
