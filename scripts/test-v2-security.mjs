import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const TMP = mkdtempSync(path.join(os.tmpdir(), 'fcgc-v2-test-'));
test.after(() => rmSync(TMP, { recursive: true, force: true }));

let secModPromise;
function loadSecurityModule() {
  if (!secModPromise) {
    const deadlineSrc = readFileSync(path.join(ROOT, 'lib/deadline.ts'), 'utf8');
    writeFileSync(path.join(TMP, 'deadline.mts'), deadlineSrc, 'utf8');
    const src = readFileSync(path.join(ROOT, 'lib/security.ts'), 'utf8')
      .replace(
        "import { env } from 'cloudflare:workers';",
        'const env = { MAIL_ENCRYPTION_KEY: Buffer.from(new Uint8Array(32).fill(7)).toString("base64") };',
      )
      .replace("from './deadline';", "from './deadline.mts';");
    const out = path.join(TMP, 'security.mts');
    writeFileSync(out, src, 'utf8');
    secModPromise = import(pathToFileURL(out).href);
  }
  return secModPromise;
}

let contentModPromise;
function loadContentModule() {
  if (!contentModPromise) {
    const defaultsJson = readFileSync(path.join(ROOT, 'lib/default-content.json'), 'utf8');
    const src = readFileSync(path.join(ROOT, 'lib/content.ts'), 'utf8').replace(
      "import initial from './default-content.json';",
      `const initial = ${defaultsJson};`,
    );
    const out = path.join(TMP, 'content.mts');
    writeFileSync(out, src, 'utf8');
    contentModPromise = import(pathToFileURL(out).href);
  }
  return contentModPromise;
}

test('constant-time string comparison matches equal strings and rejects mismatches', async () => {
  const sec = await loadSecurityModule();
  assert.equal(sec.timingSafeEqualString('abc-123', 'abc-123'), true);
  assert.equal(sec.timingSafeEqualString('abc-123', 'abc-124'), false);
  assert.equal(sec.timingSafeEqualString('abc', 'abcd'), false);
  assert.equal(sec.timingSafeEqualString('', ''), true);
});

test('Eastern Time automatic deadline handles both EDT (summer) and EST (winter) accurately', async () => {
  const sec = await loadSecurityModule();
  const edtUtc = sec.easternWallTimeToUtcMs('2027-06-18T16:30');
  assert.equal(new Date(edtUtc).toISOString(), '2027-06-18T20:30:00.000Z');
  const estUtc = sec.easternWallTimeToUtcMs('2027-01-15T16:30');
  assert.equal(new Date(estUtc).toISOString(), '2027-01-15T21:30:00.000Z');

  assert.equal(sec.isDeadlinePassed('2027-06-18T16:30', true, edtUtc - 1000), false);
  assert.equal(sec.isDeadlinePassed('2027-06-18T16:30', true, edtUtc), true);
  assert.equal(sec.isDeadlinePassed('2027-06-18T16:30', false, edtUtc + 999999), false);
  assert.match(sec.formatEasternDeadline('2027-06-18T16:30'), /June 18, 2027.*4:30 p\.m\. EDT/);
});

test('PDF scanner accepts Foundation masters + benign FAFSA zoom OpenAction, blocks JS/Launch/action OpenAction', async () => {
  const sec = await loadSecurityModule();
  for (const rel of [
    'public/apply/application.pdf',
    'public/apply/cover-letter.pdf',
    'public/apply/packet-blank.pdf',
  ]) {
    const res = sec.scanPdfForActiveContent(new Uint8Array(readFileSync(path.join(ROOT, rel))));
    assert.equal(res.ok, true, `${rel} should pass: ${res.ok ? '' : res.reason}`);
  }

  // Benign FAFSA / university viewer zoom array destination should PASS
  const benignFafsaPdf = new TextEncoder().encode(
    '%PDF-1.7\n1 0 obj << /Type /Catalog /OpenAction [3 0 R /FitH 792] >> endobj\n' + ' '.repeat(120) + '\n%%EOF',
  );
  assert.equal(sec.scanPdfForActiveContent(benignFafsaPdf).ok, true);

  // Executable OpenAction dictionary / JavaScript / Launch MUST FAIL
  const jsPdf = new TextEncoder().encode(
    '%PDF-1.7\n1 0 obj << /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >> endobj\n' +
      ' '.repeat(120) +
      '\n%%EOF',
  );
  const launchPdf = new TextEncoder().encode(
    '%PDF-1.7\n1 0 obj << /A << /S /Launch /F (cmd.exe) >> >> endobj\n' + ' '.repeat(120) + '\n%%EOF',
  );
  const truncatedPdf = new TextEncoder().encode('%PDF-1.7\n' + 'x'.repeat(150));

  assert.equal(sec.scanPdfForActiveContent(jsPdf).ok, false);
  assert.equal(sec.scanPdfForActiveContent(launchPdf).ok, false);
  assert.equal(sec.scanPdfForActiveContent(truncatedPdf).ok, false);
});

test('Applicant photo magic-byte validator accepts real JPEG/PNG and rejects spoofed files', async () => {
  const sec = await loadSecurityModule();
  const fakeJpg = new Uint8Array(256);
  fakeJpg[0] = 0xff;
  fakeJpg[1] = 0xd8;
  fakeJpg[2] = 0xff;
  const jpgCheck = sec.validatePhotoBytes(fakeJpg, 'image/jpeg');
  assert.equal(jpgCheck.ok, true);

  const fakePng = new Uint8Array(256);
  fakePng.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const pngCheck = sec.validatePhotoBytes(fakePng, 'image/png');
  assert.equal(pngCheck.ok, true);

  const spoofed = new TextEncoder().encode('<html><script>alert(1)</script></html>'.repeat(10));
  assert.equal(sec.validatePhotoBytes(spoofed, 'image/jpeg').ok, false);
});

test('HKDF derives separate AES-GCM and HMAC subkeys and verifies Club Microsoft 365 admin sessions', async () => {
  const sec = await loadSecurityModule();
  const aesKey = await sec.deriveAesGcmKey('mail-storage');
  const hmacKey = await sec.deriveHmacKey('submission-token');
  assert.equal(aesKey.algorithm.name, 'AES-GCM');
  assert.equal(hmacKey.algorithm.name, 'HMAC');

  const token = await sec.signAdminSession('jmacek@foxchapelgolfclub.com', 'Janet Macek');
  const verified = await sec.verifyAdminSession(token);
  assert.ok(verified);
  assert.equal(verified.email, 'jmacek@foxchapelgolfclub.com');
  assert.equal(verified.provider, 'microsoft');

  // Tampering with signature must fail
  const tampered = token.slice(0, -1) + (token.endsWith('a') ? 'b' : 'a');
  assert.equal(await sec.verifyAdminSession(tampered), null);

  // Expired session must fail
  const expired = await sec.signAdminSession('jmacek@foxchapelgolfclub.com', 'Janet Macek', -5000);
  assert.equal(await sec.verifyAdminSession(expired), null);
});

test('Fetch Metadata guard blocks cross-site admin APIs while allowing OAuth & Club-framed student submissions', async () => {
  const sec = await loadSecurityModule();

  // Cross-site PUT to admin /api/content MUST be blocked
  const crossPut = new Request('https://example.test/api/content', {
    method: 'PUT',
    headers: { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' },
  });
  const blocked = sec.checkFetchMetadata(crossPut);
  assert.ok(blocked && blocked.status === 403);

  // Same-origin PUT allowed
  const sameOriginPut = new Request('https://example.test/api/content', {
    method: 'PUT',
    headers: { 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' },
  });
  assert.equal(sec.checkFetchMetadata(sameOriginPut), null);

  // Microsoft Entra OAuth callback allowed
  const oauthCallback = new Request('https://example.test/api/mail/microsoft/callback?code=abc&state=123', {
    method: 'GET',
    headers: { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' },
  });
  assert.equal(sec.checkFetchMetadata(oauthCallback), null);

  // Club-framed student GET /api/application & POST /api/applications with matching Origin allowed
  const framedGet = new Request('https://example.test/api/application', {
    method: 'GET',
    headers: { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' },
  });
  assert.equal(sec.checkFetchMetadata(framedGet), null);

  const framedPost = new Request('https://example.test/api/applications', {
    method: 'POST',
    headers: {
      Origin: 'https://example.test',
      'Sec-Fetch-Site': 'cross-site',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Dest': 'empty',
    },
  });
  assert.equal(sec.checkFetchMetadata(framedPost), null);

  // Cross-site POST to /api/applications from an attacker origin MUST STILL BE BLOCKED
  const attackerPost = new Request('https://example.test/api/applications', {
    method: 'POST',
    headers: {
      Origin: 'https://evil.example',
      'Sec-Fetch-Site': 'cross-site',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Dest': 'empty',
    },
  });
  assert.ok(sec.checkFetchMetadata(attackerPost)?.status === 403);

  // Review feedback endpoint: allow same-origin framed POST, strictly block cross-site attacker POST and cross-site GET
  const framedReviewPost = new Request('https://example.test/api/review-feedback', {
    method: 'POST',
    headers: {
      Origin: 'https://example.test',
      'Sec-Fetch-Site': 'cross-site',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Dest': 'empty',
    },
  });
  assert.equal(sec.checkFetchMetadata(framedReviewPost), null);

  const attackerReviewPost = new Request('https://example.test/api/review-feedback', {
    method: 'POST',
    headers: {
      Origin: 'https://evil.example',
      'Sec-Fetch-Site': 'cross-site',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Dest': 'empty',
    },
  });
  assert.ok(sec.checkFetchMetadata(attackerReviewPost)?.status === 403);

  const crossReviewGet = new Request('https://example.test/api/review-feedback', {
    method: 'GET',
    headers: { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' },
  });
  assert.ok(sec.checkFetchMetadata(crossReviewGet)?.status === 403);
});

test('Security headers allow foxchapelgolfclub.org framing on public pages and strictly DENY framing on /manage', async () => {
  const sec = await loadSecurityModule();
  const applyResp = sec.applySecurityHeaders(
    new Request('https://fcgc.example/apply/index.html'),
    new Response('<!doctype html><html></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
  );
  assert.equal(applyResp.headers.get('x-frame-options'), null);
  const applyCsp = applyResp.headers.get('content-security-policy') || '';
  assert.match(applyCsp, /frame-ancestors 'self' https:\/\/foxchapelgolfclub\.org https:\/\/www\.foxchapelgolfclub\.org/);
  assert.match(applyCsp, /frame-src 'self' blob:/);

  const manageResp = sec.applySecurityHeaders(
    new Request('https://fcgc.example/manage'),
    new Response('<!doctype html><html></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
  );
  assert.equal(manageResp.headers.get('x-frame-options'), 'DENY');
  const manageCsp = manageResp.headers.get('content-security-policy') || '';
  assert.match(manageCsp, /frame-ancestors 'none'/);
  assert.match(manageCsp, /object-src 'none'/);
});

test('Content validation strips blank lines, removes wparks photoEmail requirement, and builds change summaries', async () => {
  const contentMod = await loadContentModule();
  assert.equal(contentMod.defaults.photoEmail, '');
  const dirtyDraft = {
    ...contentMod.defaults,
    year: '2028',
    deadline: 'Friday, June 16, 2028 · 4:30 p.m. EDT',
    deadlineIso: '2028-06-16T16:30',
    eligibility: ['Rule 1', '', '   ', 'Rule 2'],
    requirements: ['Doc 1', ''],
  };
  const cleaned = contentMod.validate(dirtyDraft);
  assert.deepEqual(cleaned.eligibility, ['Rule 1', 'Rule 2']);
  assert.deepEqual(cleaned.requirements, ['Doc 1']);
  assert.equal(cleaned.photoEmail, '');

  const diff = contentMod.describeContentChanges(contentMod.defaults, cleaned);
  assert.ok(diff.some((d) => d.includes('2027 -> 2028')));
  assert.ok(diff.some((d) => d.includes('Automatic close set to 2028-06-16 16:30 ET')));

  const pub = contentMod.publicContentView(cleaned);
  assert.equal('revision' in pub, false);
  assert.equal('submissionRecipients' in pub, false);
  assert.equal('photoEmail' in pub, false);
  assert.equal(pub.primaryRecipient, 'scholarshipfoundation@foxchapelgolfclub.com');
});

test('ChatGPT identity headers are believed only on a ChatGPT Sites host, or on the local dev server', async () => {
  const out = path.join(TMP, 'chatgpt-host.mts');
  writeFileSync(out, readFileSync(path.join(ROOT, 'lib/chatgpt-host.ts'), 'utf8'), 'utf8');
  const { chatGptIdentityAllowed } = await import(pathToFileURL(out).href);

  for (const host of ['scholarships.example.chatgpt.site', 'Scholarships.Example.ChatGPT.Site', 'a.chatgpt.site:443', 'a.chatgpt.site.']) {
    assert.equal(chatGptIdentityAllowed(host, false), true, host);
  }
  const refused = [
    'scholarships.example.workers.dev',
    'www.foxchapelgolfclub.org',
    'chatgpt.site',
    'evilchatgpt.site',
    'a.chatgpt.site.evil.example',
    'a.chatgpt.site@evil.example',
    'evil.example/a.chatgpt.site',
    'a b.chatgpt.site',
    '.chatgpt.site',
    'localhost:5173',
    '127.0.0.1',
    '',
    null,
    undefined,
  ];
  for (const host of refused) assert.equal(chatGptIdentityAllowed(host, false), false, String(host));
  assert.equal(chatGptIdentityAllowed('localhost:5173', true), true);
});

test('editorUser ignores forged ChatGPT identity headers on the Worker host and accepts them only behind ChatGPT Sites', async () => {
  const sec = await loadSecurityModule();
  writeFileSync(path.join(TMP, 'chatgpt-host.mts'), readFileSync(path.join(ROOT, 'lib/chatgpt-host.ts'), 'utf8'), 'utf8');
  const headersStub = 'const headers = async () => new Headers(globalThis.__fcgcTestHeaders || {});';
  const cookiesStub =
    'const cookies = async () => ({ get: (name) => { const value = (globalThis.__fcgcTestCookies || {})[name]; return value === undefined ? undefined : { name, value }; } });';
  const chatSrc = readFileSync(path.join(ROOT, 'app/chatgpt-auth.ts'), 'utf8')
    .replace('import { headers } from "next/headers";', headersStub)
    .replace('import { redirect } from "next/navigation";', "const redirect = () => { throw new Error('redirect'); };");
  assert.ok(!/from ["']/.test(chatSrc), 'app/chatgpt-auth.ts imports changed; update this test');
  writeFileSync(path.join(TMP, 'chatgpt-auth.mts'), chatSrc, 'utf8');
  const authOriginal = readFileSync(path.join(ROOT, 'lib/auth.ts'), 'utf8');
  const cookieName = /ADMIN_COOKIE_SECURE = '([^']+)'/.exec(authOriginal)?.[1];
  assert.ok(cookieName, 'the session cookie name in lib/auth.ts changed; update this test');
  const authSrc = authOriginal
    .replace("import { env } from 'cloudflare:workers';", "const env = { ADMIN_EMAILS: 'editor@example.test' };")
    .replace("import { cookies, headers } from 'next/headers';", `${headersStub}\n${cookiesStub}`)
    .replace("from '../app/chatgpt-auth';", "from './chatgpt-auth.mts';")
    .replace("from './chatgpt-host';", "from './chatgpt-host.mts';")
    .replace("from './security';", "from './security.mts';")
    .replaceAll('import.meta.env.DEV', 'globalThis.__fcgcTestDev');
  assert.ok(!/from '(?!\.\/[a-z-]+\.mts')/.test(authSrc) && !authSrc.includes('import.meta.env'), 'lib/auth.ts imports changed; update this test');
  writeFileSync(path.join(TMP, 'auth.mts'), authSrc, 'utf8');
  const { editorUser } = await import(pathToFileURL(path.join(TMP, 'auth.mts')).href);

  const WORKER = 'scholarships.example.workers.dev';
  const SITES = 'scholarships.example.chatgpt.site';
  const identity = (email, id = 'user_test') => ({ 'oai-authenticated-user-id': id, 'oai-authenticated-user-email': email });
  const editor = identity('editor@example.test');
  const request = (headerSet, cookieSet = {}) => {
    globalThis.__fcgcTestHeaders = headerSet;
    globalThis.__fcgcTestCookies = cookieSet;
  };
  try {
    globalThis.__fcgcTestDev = false;

    request({ host: WORKER, ...editor });
    assert.equal(await editorUser(), null, 'a visitor who names an editor on the Worker host must not become an editor');
    request({ host: 'www.foxchapelgolfclub.org', ...editor });
    assert.equal(await editorUser(), null);
    request({ host: 'a.chatgpt.site.evil.example', ...editor });
    assert.equal(await editorUser(), null);
    request({ ...editor });
    assert.equal(await editorUser(), null, 'no host means no trust');
    request({ host: WORKER, 'x-forwarded-host': SITES, forwarded: `host=${SITES}`, 'x-original-host': SITES, ...editor });
    assert.equal(await editorUser(), null, 'only the Host header counts; forwarded-host headers a visitor can send are ignored');

    request({ host: SITES, ...editor });
    const behindProxy = await editorUser();
    assert.equal(behindProxy?.provider, 'chatgpt');
    assert.equal(behindProxy?.email, 'editor@example.test');
    request({ host: SITES, ...identity('stranger@example.test') });
    assert.equal(await editorUser(), null, 'a signed-in ChatGPT user who is not an editor stays out');
    request({ host: SITES, ...identity('stranger@example.test', 'local_seedy') });
    assert.equal(await editorUser(), null, 'the local dev identity means nothing in a production build');
    request({ host: SITES });
    assert.equal(await editorUser(), null, 'no identity, no editor');

    // The Club Microsoft 365 sign-in is checked first and does not depend on the host.
    const editorSession = { [cookieName]: await sec.signAdminSession('editor@example.test', 'Test Editor') };
    request({ host: WORKER }, editorSession);
    const microsoft = await editorUser();
    assert.equal(microsoft?.provider, 'microsoft', 'a Microsoft 365 editor session still works on the Worker host');
    assert.equal(microsoft?.email, 'editor@example.test');
    request({ host: WORKER, ...identity('stranger@example.test') }, editorSession);
    assert.equal((await editorUser())?.provider, 'microsoft', 'stray identity headers do not disturb a Microsoft 365 session');
    const strangerSession = { [cookieName]: await sec.signAdminSession('stranger@example.test', 'Stranger') };
    request({ host: WORKER, ...editor }, strangerSession);
    assert.equal(await editorUser(), null, 'a valid session for a non-editor plus forged editor headers is still refused on the Worker host');
    request({ host: WORKER, ...editor }, { [cookieName]: 'not-a-real-session' });
    assert.equal(await editorUser(), null, 'a garbage session cookie does not open the header path on the Worker host');

    globalThis.__fcgcTestDev = true;
    request({ host: 'localhost:5173', ...identity('dev@example.test', 'local_seedy') });
    assert.equal((await editorUser())?.provider, 'chatgpt', 'the local dev sign-in keeps working');
  } finally {
    delete globalThis.__fcgcTestHeaders;
    delete globalThis.__fcgcTestCookies;
    delete globalThis.__fcgcTestDev;
  }
});

test('Score portal session cookies are HMAC-signed, expire cleanly, and stay domain-separated from /manage admin sessions', async () => {
  const sec = await loadSecurityModule();
  const scoreToken = await sec.signScoreSession({
    seatId: 'seat-kenny',
    name: 'Kenny Macek',
    email: 'kmacek715@gmail.com',
    role: 'chair',
  });
  const verified = await sec.verifyScoreSession(scoreToken);
  assert.ok(verified);
  assert.equal(verified.seatId, 'seat-kenny');
  assert.equal(verified.role, 'chair');

  assert.equal(await sec.verifyAdminSession(scoreToken), null);
  const adminToken = await sec.signAdminSession('jmacek@foxchapelgolfclub.com', 'Janet Macek');
  assert.equal(await sec.verifyScoreSession(adminToken), null);

  const tampered = scoreToken.slice(0, -1) + (scoreToken.endsWith('a') ? 'b' : 'a');
  assert.equal(await sec.verifyScoreSession(tampered), null);
  const expired = await sec.signScoreSession(
    { seatId: 'seat-kenny', name: 'Kenny Macek', email: 'kmacek715@gmail.com', role: 'chair' },
    -5000,
  );
  assert.equal(await sec.verifyScoreSession(expired), null);
});

test('PBKDF2-SHA256 committee passcode hashing verifies matching codes and rejects wrong codes or salts', async () => {
  const sec = await loadSecurityModule();
  const salt1 = sec.randomHex(16);
  const salt2 = sec.randomHex(16);
  const hash = await sec.hashPasscode('FCGC-SCORE27', salt1);
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(await sec.verifyPasscode('FCGC-SCORE27', salt1, hash), true);
  assert.equal(await sec.verifyPasscode('WRONG-CODE', salt1, hash), false);
  assert.equal(await sec.verifyPasscode('FCGC-SCORE27', salt2, hash), false);
});

test('Fetch Metadata strictly blocks cross-site GET/POST requests to /api/score and /api/score/auth', async () => {
  const sec = await loadSecurityModule();
  for (const [method, pathUrl] of [
    ['GET', 'https://example.test/api/score'],
    ['POST', 'https://example.test/api/score'],
    ['GET', 'https://example.test/api/score/auth'],
    ['POST', 'https://example.test/api/score/auth'],
  ]) {
    const req = new Request(pathUrl, {
      method,
      headers: {
        Origin: 'https://evil.example',
        'Sec-Fetch-Site': 'cross-site',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Dest': 'empty',
      },
    });
    assert.equal(sec.checkFetchMetadata(req)?.status, 403, `${method} ${pathUrl} must be blocked cross-site`);
  }
});
