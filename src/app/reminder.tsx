import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Chip, Chips } from '../components/Chip';
import { Screen } from '../components/Screen';
import { Label, Surface } from '../components/ui';
import { isQuickLogOn, turnQuickLogOff, turnQuickLogOn } from '../notifications/quickLog';
import { isReminderOn, turnReminderOff, turnReminderOn } from '../notifications/reminder';
import { type } from '../theme';

const BLOCKED = 'Notifications are off for Kepler. Turn them on in Android Settings → Apps → Kepler → Notifications.';

/** More → Reminders: the 9 PM nudge (On schedules it on the phone, Off cancels it) and the pinned quick log notification. */
export default function ReminderSettings() {
  const db = useSQLiteContext();
  const [on, setOn] = useState<boolean | null>(null); // null until the phone answers
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [quickOn, setQuickOn] = useState<boolean | null>(null); // null until the setting is read
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickBlocked, setQuickBlocked] = useState(false);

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
        setBlocked(result === 'blocked');
        setOn(result === 'on');
      } else {
        await turnReminderOff();
        setOn(false);
      }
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
        setQuickBlocked(result === 'blocked');
        setQuickOn(result === 'on');
      } else {
        await turnQuickLogOff(db);
        setQuickOn(false);
      }
    } finally {
      setQuickBusy(false);
    }
  }

  return (
    <Screen header={{ crumb: 'KEPLER / MORE', title: 'Reminders', back: true }}>
      <Surface style={styles.section}>
        <Label>9 PM every night</Label>
        <Text style={type.body}>“Did you log all your cash today?” Tap it to open Kepler.</Text>
        {on !== null && (
          <Chips>
            <Chip label="On" selected={on} onPress={() => choose(true)} disabled={busy} />
            <Chip label="Off" selected={!on} onPress={() => choose(false)} disabled={busy} />
          </Chips>
        )}
        {blocked && <Text style={type.body}>{BLOCKED}</Text>}
        <Text style={type.bodySmall}>It can come a few minutes late: Android sometimes delays it to save battery.</Text>
      </Surface>
      <Surface style={styles.section}>
        <Label>Quick log</Label>
        <Text style={type.body}>A silent notification that stays in your notification bar. Tap it to open Add.</Text>
        {quickOn !== null && (
          <Chips>
            <Chip label="On" selected={quickOn} onPress={() => chooseQuick(true)} disabled={quickBusy} />
            <Chip label="Off" selected={!quickOn} onPress={() => chooseQuick(false)} disabled={quickBusy} />
          </Chips>
        )}
        {quickBlocked && <Text style={type.body}>{BLOCKED}</Text>}
      </Surface>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
});
