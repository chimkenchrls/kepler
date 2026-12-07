import Constants from 'expo-constants';
import type { SQLiteDatabase } from 'expo-sqlite';

import { today } from '../rules/dates';
import { isNewer, parseLatest, tagVersion } from '../rules/version';
import { getSetting, setSetting } from './settings';

const RELEASE = 'https://api.github.com/repos/chimkenchrls/kepler/releases/latest';

// Only the website's APK (eas.json `public` profile) sets this. A Google Play version must never check: Play forbids apps updating themselves from elsewhere.
const on = () => process.env.EXPO_PUBLIC_UPDATE_CHECK === '1';

let inflight: Promise<void> | null = null;

/** Asks GitHub for the newest release at most once a day and saves the answer. Never throws; sends nothing about the user. */
export function checkForUpdate(db: SQLiteDatabase, now: Date = new Date()): Promise<void> {
  if (!on()) return Promise.resolve();
  inflight ??= run(db, now).finally(() => { inflight = null; });
  return inflight;
}

async function run(db: SQLiteDatabase, now: Date) {
  try {
    const day = today(now);
    const last = parseLatest(await getSetting(db, 'latest_version'));
    if (last?.day === day) return;
    let version = last?.version ?? null;
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 5000);
    try {
      const res = await fetch(RELEASE, { headers: { Accept: 'application/vnd.github+json' }, signal: stop.signal });
      if (res.ok) version = tagVersion((await res.json()).tag_name) ?? version;
    } catch {} finally {
      clearTimeout(timer);
    }
    await setSetting(db, 'latest_version', JSON.stringify({ day, version }));
  } catch {}
}

/** The saved newest version if it's newer than this app, else null. Reads the database only. */
export async function pendingUpdate(db: SQLiteDatabase): Promise<string | null> {
  if (!on()) return null;
  const version = parseLatest(await getSetting(db, 'latest_version'))?.version;
  return version && isNewer(version, Constants.expoConfig?.version ?? '') ? version : null;
}
