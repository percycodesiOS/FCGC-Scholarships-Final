declare const __FCGC_BUILD_TIME__: string | undefined;

/**
 * ISO timestamp stamped automatically at Vite/Cloudflare build time on every GitHub push.
 * Falls back cleanly in standalone Node test runs where Vite define is absent.
 */
export function getBuildTimestamp(): string | null {
  try {
    return typeof __FCGC_BUILD_TIME__ === 'string' && __FCGC_BUILD_TIME__.length > 0
      ? __FCGC_BUILD_TIME__
      : null;
  } catch {
    return null;
  }
}

export function latestUpdatedIso(savedIso?: string | null, defaultIso?: string | null): string | null {
  const candidates = [savedIso, getBuildTimestamp(), defaultIso]
    .map((v) => (v ? Date.parse(v) : NaN))
    .filter((ms) => Number.isFinite(ms));
  if (!candidates.length) return null;
  return new Date(Math.max(...candidates)).toISOString();
}
