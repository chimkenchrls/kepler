import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Alert } from 'react-native';

import { spendNothing } from './db/streak';
import { today } from './rules/dates';

/** What "I spent nothing today" does, on Home and the Streak screen: saves the day, then runs `onSaved`. */
export async function spentNothing(db: SQLiteDatabase, onSaved: () => void) {
  try {
    await spendNothing(db, today());
  } catch (e) {
    return Alert.alert("Couldn't save", e instanceof Error ? e.message : String(e));
  }
  performAndroidHapticsAsync(AndroidHaptics.Confirm).catch(() => {}); // the buzz a saved Entry gives
  onSaved();
}
