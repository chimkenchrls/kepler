import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Chip, Chips } from '../../../components/Chip';
import { Screen } from '../../../components/Screen';
import { Label, Surface } from '../../../components/ui';
import { isQuickLogOn, turnQuickLogOff, turnQuickLogOn } from '../../../notifications/quickLog';
import { isReminderOn, turnReminderOff, turnReminderOn } from '../../../notifications/reminder';
import { type Theme } from '../../../theme';
import { useStyles, useTheme } from '../../../prefs';

const BLOCKED = 'Notifications are off for Kepler. Turn them on in Android Settings → Apps → Kepler → Notifications.';
// Expo Go 58 on Android can't create notification channels (expo/expo#53907); a development build can.
const FAILED = "Couldn't change this. Notifications don't work in Expo Go right now because of an Expo bug. They will in Kepler's own app build.";

/** More → Reminders: the 9 PM nudge (On schedules it on the phone, Off cancels it) and the pinned quick log notification. */
export default function ReminderSettings() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const db = useSQLiteContext();
  const [on, setOn] = useState<boolean | null>(null); // null until the phone answers
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [quickOn, setQuickOn] = useState<boolean | null>(null); // null until the setting is read
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickNote, setQuickNote] = useState<string | null>(null);

  useEffect(() => {
    isReminderOn().then(setOn);
    isQuickLogOn(db).then(setQuickOn);
  }, [db]);

  async function choose(next: boolean) {
    if (busy || next === on) return;
    setBusy(true);
    try {
      if (next) {
        const result = await turnReminderOn();
        setNote(result === 'blocked' ? BLOCKED : null);
        setOn(result === 'on');
      } else {
        await turnReminderOff();
        setOn(false);
        setNote(null);
      }
    } catch {
      setNote(FAILED);
    } finally {
      setBusy(false);
    }
  }

  async function chooseQuick(next: boolean) {
    if (quickBusy || next === quickOn) return;
    setQuickBusy(true);
    try {
      if (next) {
        const result = await turnQuickLogOn(db);
        setQuickNote(result === 'blocked' ? BLOCKED : null);
        setQuickOn(result === 'on');
      } else {
        await turnQuickLogOff(db);
        setQuickOn(false);
        setQuickNote(null);
      }
    } catch {
      setQuickNote(FAILED);
    } finally {
      setQuickBusy(false);
    }
  }

  return (
    <Screen header={{ title: 'Reminders', back: 'MORE' }}>
      <Surface style={styles.section}>
        <Label>9 PM every night</Label>
        <Text style={t.type.body}>“Did you log all your cash today?” Tap it to open Kepler.</Text>
        {on !== null && (
          <Chips>
            <Chip label="On" selected={on} onPress={() => choose(true)} disabled={busy} />
            <Chip label="Off" selected={!on} onPress={() => choose(false)} disabled={busy} />
          </Chips>
        )}
        {note && <Text style={t.type.body}>{note}</Text>}
        <Text style={t.type.bodySmall}>It can come a few minutes late: Android sometimes delays it to save battery.</Text>
      </Surface>
      <Surface style={styles.section}>
        <Label>Quick log</Label>
        <Text style={t.type.body}>A silent notification that stays in your notification bar. Tap it to open Add.</Text>
        {quickOn !== null && (
          <Chips>
            <Chip label="On" selected={quickOn} onPress={() => chooseQuick(true)} disabled={quickBusy} />
            <Chip label="Off" selected={!quickOn} onPress={() => chooseQuick(false)} disabled={quickBusy} />
          </Chips>
        )}
        {quickNote && <Text style={t.type.body}>{quickNote}</Text>}
      </Surface>
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  section: { gap: 12 },
});
