export type LatestVersion = { day: string; version: string | null };

const PLAIN = /^v?\d+(\.\d+)*$/;

function parts(v: string) {
  return PLAIN.test(v) ? v.replace(/^v/, '').split('.').map(Number) : null;
}

/** True when `latest` is a higher dotted number than `current`; anything not plain dotted numbers is not newer. */
export function isNewer(latest: string, current: string): boolean {
  const a = parts(latest);
  const b = parts(current);
  if (!a || !b) return false;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d) return d > 0;
  }
  return false;
}

/** A release's `tag_name` (`v1.2.0` or `1.2.0`) as `1.2.0`, or null if it isn't one. */
export function tagVersion(tag: unknown): string | null {
  return typeof tag === 'string' && PLAIN.test(tag) ? tag.replace(/^v/, '') : null;
}

/** The saved `latest_version` setting; a restored Backup can hold anything, so junk gives null. */
export function parseLatest(raw: string | null): LatestVersion | null {
  try {
    const o = JSON.parse(raw ?? '');
    if (typeof o?.day === 'string' && (o.version === null || typeof o.version === 'string')) return { day: o.day, version: o.version };
  } catch {}
  return null;
}
