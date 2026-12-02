import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Chip, Chips } from '../components/Chip';
import { Screen } from '../components/Screen';
import { Label, Surface } from '../components/ui';
import { isReminderOn, turnReminderOff, turnReminderOn } from '../notifications/reminder';
import { type } from '../theme';

/** More → Evening reminder: On schedules the 9 PM nudge on the phone, Off cancels it. */
export default function ReminderSettings() {
  const [on, setOn] = useState<boolean | null>(null); // null until the phone answers
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    isReminderOn().then(setOn);
  }, []);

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

  return (
    <Screen header={{ crumb: 'KEPLER / MORE', title: 'Evening reminder', back: true }}>
      <Surface style={styles.section}>
        <Label>9 PM every night</Label>
        <Text style={type.body}>“Did you log all your cash today?” Tap it to open Kepler.</Text>
        {on !== null && (
          <Chips>
            <Chip label="On" selected={on} onPress={() => choose(true)} disabled={busy} />
            <Chip label="Off" selected={!on} onPress={() => choose(false)} disabled={busy} />
          </Chips>
        )}
        {blocked && <Text style={type.body}>Notifications are off for Kepler. Turn them on in Android Settings → Apps → Kepler → Notifications.</Text>}
        <Text style={type.bodySmall}>It can come a few minutes late: Android sometimes delays it to save battery.</Text>
      </Surface>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
});
