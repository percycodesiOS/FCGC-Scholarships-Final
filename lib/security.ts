import { env } from 'cloudflare:workers';
export { easternWallTimeToUtcMs, formatEasternDeadline, isDeadlinePassed } from './deadline';

const encoder = new TextEncoder();

export function base64Encode(bytes: Uint8Array): string {
  let value = '';
  for (let i = 0; i < bytes.length; i += 16384) {
    value += String.fromCharCode(...bytes.subarray(i, i + 16384));
  }
  return btoa(value);
}

export function base64Decode(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}

function getMasterSecretBytes(): Uint8Array {
  const raw = env.MAIL_ENCRYPTION_KEY;
  if (!raw) throw new Error('Secure storage key is not configured.');
  try {
    const decoded = base64Decode(raw);
    if (decoded.length === 32) return decoded;
  } catch {
    // Fallback to UTF-8 encoding if a dev environment uses a passphrase string.
  }
  return encoder.encode(raw);
}

/**
 * Derive a domain-separated key via HKDF-SHA256 from the master secret.
 * Separating AES-GCM mail storage keys from public submission HMAC keys and
 * rate-limit hashing keys prevents cross-protocol key reuse.
 */
async function importHkdfBaseKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', getMasterSecretBytes(), 'HKDF', false, ['deriveKey']);
}

const HKDF_SALT = encoder.encode('fcgc-scholarships-v2-salt');

export async function deriveAesGcmKey(purpose: 'mail-storage' | 'oauth-state' | 'score-storage'): Promise<CryptoKey> {
  const baseKey = await importHkdfBaseKey();
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: HKDF_SALT, info: encoder.encode(`fcgc:${purpose}:v2`) },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function legacyV1AesGcmKey(): Promise<CryptoKey> {
  if (!env.MAIL_ENCRYPTION_KEY) throw new Error('Secure email storage is not configured.');
  return crypto.subtle.importKey('raw', base64Decode(env.MAIL_ENCRYPTION_KEY), { name: 'AES-GCM' }, false, ['decrypt']);
}

export async function deriveHmacKey(
  purpose: 'submission-token' | 'rate-limit' | 'recipient-limit' | 'admin-session' | 'score-session',
): Promise<CryptoKey> {
  const baseKey = await importHkdfBaseKey();
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: HKDF_SALT, info: encoder.encode(`fcgc:${purpose}:v2`) },
    baseKey,
    { name: 'HMAC', hash: 'SHA-256', length: 256 },
    false,
    ['sign', 'verify'],
  );
}

export type AdminSessionPayload = {
  email: string;
  displayName: string;
  provider: 'microsoft';
  exp: number;
};

export type ScoreSessionPayload = {
  seatId: string;
  name: string;
  email: string;
  role: 'chair' | 'member';
  exp: number;
};

function hexEncode(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return [...bytes].map((x) => x.toString(16).padStart(2, '0')).join('');
}

function hexDecode(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  if (!clean || clean.length % 2 !== 0 || !/^[a-f0-9]+$/.test(clean)) {
    throw new Error('Invalid hex input.');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function randomHex(byteLength = 16): string {
  return hexEncode(crypto.getRandomValues(new Uint8Array(byteLength)));
}

export async function hashPasscode(passcode: string, saltHex: string): Promise<string> {
  const normalized = passcode.trim();
  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(normalized), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: hexDecode(saltHex) as BufferSource,
      iterations: 100_000,
    },
    baseKey,
    256,
  );
  return hexEncode(bits);
}

export async function verifyPasscode(passcode: string, saltHex: string, expectedHex: string): Promise<boolean> {
  if (!passcode || !saltHex || !expectedHex) return false;
  try {
    const computed = await hashPasscode(passcode, saltHex);
    return timingSafeEqualString(computed, expectedHex.trim().toLowerCase());
  } catch {
    return false;
  }
}

export async function signScoreSession(
  input: { seatId: string; name: string; email: string; role: 'chair' | 'member' },
  ttlMs = 12 * 60 * 60 * 1000,
): Promise<string> {
  const payload: ScoreSessionPayload = {
    seatId: input.seatId.trim(),
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    role: input.role === 'chair' ? 'chair' : 'member',
    exp: Date.now() + ttlMs,
  };
  const encoded = base64Encode(encoder.encode(JSON.stringify(payload)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
  const sig = hexEncode(
    await crypto.subtle.sign('HMAC', await deriveHmacKey('score-session'), encoder.encode(encoded)),
  );
  return `${encoded}.${sig}`;
}

export async function verifyScoreSession(token: string | null | undefined): Promise<ScoreSessionPayload | null> {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !/^[a-f0-9]{64}$/.test(parts[1])) return null;
  const signature = Uint8Array.from(parts[1].match(/../g)!, (x) => parseInt(x, 16));
  const ok = await crypto.subtle.verify(
    'HMAC',
    await deriveHmacKey('score-session'),
    signature,
    encoder.encode(parts[0]),
  );
  if (!ok) return null;
  try {
    const padded = parts[0].replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (parts[0].length % 4)) % 4);
    const parsed = JSON.parse(new TextDecoder().decode(base64Decode(padded))) as Partial<ScoreSessionPayload>;
    if (
      typeof parsed.seatId !== 'string' ||
      !parsed.seatId ||
      typeof parsed.name !== 'string' ||
      !parsed.name ||
      typeof parsed.email !== 'string' ||
      !parsed.email ||
      (parsed.role !== 'chair' && parsed.role !== 'member') ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return {
      seatId: parsed.seatId,
      name: parsed.name,
      email: parsed.email.trim().toLowerCase(),
      role: parsed.role,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export async function signAdminSession(email: string, displayName: string, ttlMs = 12 * 60 * 60 * 1000): Promise<string> {
  const payload: AdminSessionPayload = {
    email: email.trim().toLowerCase(),
    displayName: displayName.trim() || email.trim(),
    provider: 'microsoft',
    exp: Date.now() + ttlMs,
  };
  const encoded = base64Encode(encoder.encode(JSON.stringify(payload)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
  const sig = hexEncode(
    await crypto.subtle.sign('HMAC', await deriveHmacKey('admin-session'), encoder.encode(encoded)),
  );
  return `${encoded}.${sig}`;
}

export async function verifyAdminSession(token: string | null | undefined): Promise<AdminSessionPayload | null> {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !/^[a-f0-9]{64}$/.test(parts[1])) return null;
  const signature = Uint8Array.from(parts[1].match(/../g)!, (x) => parseInt(x, 16));
  const ok = await crypto.subtle.verify(
    'HMAC',
    await deriveHmacKey('admin-session'),
    signature,
    encoder.encode(parts[0]),
  );
  if (!ok) return null;
  try {
    const padded = parts[0].replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (parts[0].length % 4)) % 4);
    const parsed = JSON.parse(new TextDecoder().decode(base64Decode(padded))) as Partial<AdminSessionPayload>;
    if (
      typeof parsed.email !== 'string' ||
      !parsed.email ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return {
      email: parsed.email.trim().toLowerCase(),
      displayName: typeof parsed.displayName === 'string' && parsed.displayName ? parsed.displayName : parsed.email,
      provider: 'microsoft',
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

/**
 * Validate uploaded applicant photo magic bytes (JPEG or PNG) server-side.
 */
export function validatePhotoBytes(
  bytes: Uint8Array,
  mimeType: string,
): { ok: true; ext: 'jpg' | 'png'; contentType: 'image/jpeg' | 'image/png' } | { ok: false; reason: string } {
  if (bytes.length < 100 || bytes.length > 5 * 1024 * 1024) {
    return { ok: false, reason: 'Keep the uploaded applicant photo under 5 MB.' };
  }
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;
  if (isJpeg && (!mimeType || mimeType === 'image/jpeg' || mimeType === 'image/jpg')) {
    return { ok: true, ext: 'jpg', contentType: 'image/jpeg' };
  }
  if (isPng && (!mimeType || mimeType === 'image/png')) {
    return { ok: true, ext: 'png', contentType: 'image/png' };
  }
  return { ok: false, reason: 'Upload a valid JPG or PNG applicant photo.' };
}

/**
 * Constant-time string comparison to avoid timing side-channels when validating
 * OAuth state cookies or tokens.
 */
export function timingSafeEqualString(a: string, b: string): boolean {
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  const maxLen = Math.max(left.length, right.length);
  let diff = left.length ^ right.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Scan uploaded PDF bytes for active/executable PDF actions that do not belong
 * in a flat scholarship application packet. Protects the Foundation's Acrobat inbox.
 */
export function scanPdfForActiveContent(bytes: Uint8Array): { ok: true } | { ok: false; reason: string } {
  if (bytes.length < 100) {
    return { ok: false, reason: 'The PDF file appears empty or incomplete.' };
  }
  const header = new TextDecoder('latin1').decode(bytes.slice(0, 8));
  if (!header.startsWith('%PDF-')) {
    return { ok: false, reason: 'The attachment is not a valid PDF.' };
  }
  const tail = new TextDecoder('latin1').decode(bytes.slice(Math.max(0, bytes.length - 1024)));
  if (!tail.includes('%%EOF')) {
    return { ok: false, reason: 'The PDF file appears truncated or corrupted.' };
  }
  const text = new TextDecoder('latin1').decode(bytes);
  const forbiddenOperators: Array<[RegExp, string]> = [
    [/\/JavaScript\b/i, 'embedded JavaScript'],
    [/\/JS\s*(?:\(|<|\d+\s+\d+\s+R)/i, 'embedded JavaScript action'],
    [/\/Launch\b/i, 'external launch action'],
    // Allow benign PDF viewer destination arrays like `/OpenAction [0 /XYZ ...]` used by FAFSA/college PDFs,
    // while strictly blocking dictionary/indirect action dictionaries (`/OpenAction << ... >>` or `/OpenAction 5 0 R`).
    [/\/OpenAction\s*(?:<<|\d+\s+\d+\s+R)/i, 'automatic executable open action'],
    [/\/AA\s*<</i, 'additional trigger action'],
    [/\/RichMedia\b/i, 'embedded rich media'],
    [/\/SubmitForm\b/i, 'remote form submission action'],
  ];
  for (const [pattern, label] of forbiddenOperators) {
    if (pattern.test(text)) {
      return {
        ok: false,
        reason: `The uploaded PDF contains ${label}, which is not permitted for security reasons. Print or export a clean flat PDF copy and upload that instead.`,
      };
    }
  }
  return { ok: true };
}

/**
 * Fetch Metadata resource isolation (runs before auth/handlers on /api/*).
 * Blocks cross-site XSSI/CSRF requests while permitting:
 * 1. Top-level GET OAuth navigations (/api/auth/microsoft and /api/mail/microsoft/callback)
 * 2. Embedded student-facing requests from inside the official foxchapelgolfclub.org iframe
 *    (where browsers label same-origin iframe fetches as Sec-Fetch-Site: cross-site).
 */
export function checkFetchMetadata(request: Request): Response | null {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/')) return null;

  const site = request.headers.get('sec-fetch-site');
  const mode = request.headers.get('sec-fetch-mode');
  const dest = request.headers.get('sec-fetch-dest');
  const origin = request.headers.get('origin');

  if (!site) return null; // Non-browser / legacy client fallback
  if (site === 'same-origin' || site === 'none') return null;

  // Permit Microsoft Entra OAuth start & redirect callback (top-level GET navigation).
  if (
    (url.pathname === '/api/mail/microsoft/callback' || url.pathname === '/api/auth/microsoft') &&
    request.method === 'GET' &&
    mode === 'navigate' &&
    dest === 'document'
  ) {
    return null;
  }

  // Permit public student read endpoints inside the embedded foxchapelgolfclub.org iframe.
  const isPublicStudentRead =
    request.method === 'GET' &&
    (url.pathname === '/api/application' ||
      url.pathname === '/api/content' ||
      url.pathname === '/api/cover-letter');
  if (isPublicStudentRead && (!origin || origin === url.origin)) {
    return null;
  }

  // Permit student application submission or committee review notes from inside an authorized same-origin iframe
  // (handlers also enforce strict Origin === url.origin and input validation).
  if (
    (url.pathname === '/api/applications' || url.pathname === '/api/review-feedback') &&
    request.method === 'POST' &&
    origin === url.origin
  ) {
    return null;
  }

  return new Response(JSON.stringify({ error: 'Cross-site API request rejected.' }), {
    status: 403,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      Vary: 'Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site',
    },
  });
}

const ALLOWED_EMBED_ANCESTORS = "'self' https://foxchapelgolfclub.org https://www.foxchapelgolfclub.org";

/**
 * Attach defense-in-depth HTTP security headers across HTML, static assets, and APIs.
 * - Public pages (/ and /apply/*) allow framing EXCLUSIVELY by foxchapelgolfclub.org
 *   so the Club website embed works cleanly while blocking every other site on the web.
 * - Admin and API routes (/manage, /handoff, /api/*) remain strictly frame-ancestors 'none' + X-Frame-Options: DENY.
 */
export function applySecurityHeaders(request: Request, response: Response): Response {
  const url = new URL(request.url);
  const headers = new Headers(response.headers);

  const isAdminOrApi =
    url.pathname.startsWith('/manage') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/handoff') ||
    url.pathname.startsWith('/score') ||
    url.pathname.startsWith('/api/');

  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  if (isAdminOrApi) {
    headers.set('X-Frame-Options', 'DENY');
  } else {
    headers.delete('X-Frame-Options');
  }
  headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  headers.set('Cross-Origin-Resource-Policy', isAdminOrApi ? 'same-origin' : 'cross-origin');
  headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  );

  if (url.protocol === 'https:') {
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/apply')) {
    headers.set('Referrer-Policy', 'no-referrer');
  } else {
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  }

  if (url.pathname.startsWith('/api/')) {
    headers.append('Vary', 'Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site');
  }

  const contentType = headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    const isApply = url.pathname.startsWith('/apply');
    const frameAncestors = isAdminOrApi ? "frame-ancestors 'none'" : `frame-ancestors ${ALLOWED_EMBED_ANCESTORS}`;
    const csp = isApply
      ? [
          "default-src 'self'",
          "script-src 'self'",
          "style-src 'self'",
          "img-src 'self' data: blob:",
          "frame-src 'self' blob:",
          "connect-src 'self' blob:",
          "font-src 'self'",
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'self'",
          frameAncestors,
        ].join('; ')
      : [
          "default-src 'self'",
          // Next.js / Vinext hydration uses inline bootstrap scripts; enforce strict object/base/frame lockdown
          "script-src 'self' 'unsafe-inline'",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com",
          "img-src 'self' data: blob:",
          "connect-src 'self'",
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'self'",
          frameAncestors,
        ].join('; ');
    headers.set('Content-Security-Policy', csp);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
