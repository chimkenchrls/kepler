import { getDocumentAsync } from 'expo-document-picker';
import { Directory } from 'expo-file-system';
import { useFocusEffect } from 'expo-router';
import { shareAsync } from 'expo-sharing';
import { type SQLiteDatabase, useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Screen } from '../../components/Screen';
import { Label, Pill, Surface } from '../../components/ui';
import { getBackupStatus, openBackup, restoreBackup, summarize, writeBackup } from '../../db/backup';
import { writeExport } from '../../db/export';
import { SCHEMA_VERSION } from '../../db/migrations';
import { usePrefs , useStyles, useTheme } from '../../prefs';
import { checkRestore, lastBackupLabel } from '../../rules/backup';
import { type Theme } from '../../theme';

export default function BackupScreen() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const db = useSQLiteContext();
  const { reload } = usePrefs();
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState<string | null>(null); // the button whose work is running

  const load = useCallback(() => {
    getBackupStatus(db).then((s) => setLastBackup(s?.lastBackup ?? null));
  }, [db]);
  useFocusEffect(load);

  // Runs one button's work, keeping every button off (its own spinning) until it ends and showing any failure.
  async function run(button: string, work: () => Promise<void>) {
    setBusy(button);
    setMessage(null);
    try {
      await work();
    } catch (e) {
      setMessage({ text: `Something went wrong: ${e instanceof Error ? e.message : String(e)}`, error: true });
    } finally {
      setBusy(null);
      load();
    }
  }

  // Android's share sheet only lists apps, so saving onto the phone goes through its folder picker.
  const saveToPhone = () =>
    run('save', async () => {
      let folder: Directory;
      try {
        folder = await Directory.pickDirectoryAsync();
      } catch {
        return; // no folder chosen
      }
      const { file, done } = await writeBackup(db);
      await folder.createFile(file.name, 'application/octet-stream').write(await file.bytes());
      await done();
      setMessage({ text: `Saved ${file.name}. Keep a copy off this phone too, like on Google Drive.` });
    });

  const share = () =>
    run('share', async () => {
      const { file, done } = await writeBackup(db);
      await shareAsync(file.uri, { mimeType: 'application/octet-stream', dialogTitle: 'Send your Kepler Backup' });
      if (await confirmSent()) await done();
    });

  const exportToPhone = () =>
    run('export', async () => {
      let folder: Directory;
      try {
        folder = await Directory.pickDirectoryAsync();
      } catch {
        return; // no folder chosen
      }
      const file = await writeExport(db);
      await folder.createFile(file.name, 'text/csv').write(await file.text());
      setMessage({ text: `Saved ${file.name}.` });
    });

  const shareExport = () =>
    run('shareExport', async () => {
      const file = await writeExport(db);
      await shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Send your Kepler export' });
    });

  const restore = () =>
    run('restore', async () => {
      // No cache copy: Expo Go can't read the picker's cache folder, but it can read the content:// link.
      const picked = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: false });
      if (picked.canceled) return;
      const opened = await openBackup(picked.assets[0].uri);
      const check = checkRestore(opened, SCHEMA_VERSION);
      if (check.verdict === 'reject') {
        await opened.db?.closeAsync();
        return setMessage({ text: check.reason, error: true });
      }
      const backup = opened.db!; // a file that didn't open has no tables, so it was rejected above
      if (await confirmReplace(db, backup)) {
        await restoreBackup(db, backup);
        await reload(); // the look, lock and hidden amounts come from the Backup's settings now
        setMessage({ text: 'Restored. Your data is now the Backup’s.' });
      } else {
        await backup.closeAsync();
      }
    });

  return (
    <Screen header={{ title: 'Backup & export', back: 'SETTINGS' }}>
      <Surface style={styles.card}>
        <Label>Last backup</Label>
        <Text style={styles.value}>{lastBackupLabel(lastBackup, new Date())}</Text>
      </Surface>

      <Surface style={styles.card}>
        <Label>Back up now</Label>
        <Text style={t.type.bodySmall}>Makes a file with a copy of all your data.</Text>
        <View style={styles.pills}>
          <Pill label="Save to phone" onPress={saveToPhone} disabled={!!busy} busy={busy === 'save'} arrow />
          <Pill label="Share to Drive, Messenger…" onPress={share} disabled={!!busy} busy={busy === 'share'} variant="outline" />
        </View>
      </Surface>

      <Surface style={styles.card}>
        <Label>Export to CSV</Label>
        <Text style={t.type.bodySmall}>All your Entries in a spreadsheet file. Open it in Google Sheets to see where your money went.</Text>
        <View style={styles.pills}>
          <Pill label="Save to phone" onPress={exportToPhone} disabled={!!busy} busy={busy === 'export'} arrow />
          <Pill label="Share to Drive, Messenger…" onPress={shareExport} disabled={!!busy} busy={busy === 'shareExport'} variant="outline" />
        </View>
      </Surface>

      <Surface style={styles.card}>
        <Label>Restore</Label>
        <Text style={t.type.bodySmall}>Replaces all your data with a Backup file. Nothing is merged.</Text>
        <View style={styles.pills}>
          <Pill label="Restore from backup" onPress={restore} disabled={!!busy} busy={busy === 'restore'} variant="outline" />
        </View>
      </Surface>

      {message && <Text style={[t.type.body, styles.message, message.error && styles.error]}>{message.text}</Text>}
    </Screen>
  );
}

/** Shows the Backup's date and counts next to the current data, and resolves true on "Replace my data". */
async function confirmReplace(db: SQLiteDatabase, backup: SQLiteDatabase) {
  const [theirs, ours] = await Promise.all([summarize(backup), summarize(db)]);
  const date = theirs.lastBackup ? new Date(theirs.lastBackup).toLocaleString() : 'an unknown date';
  return new Promise<boolean>((resolve) =>
    Alert.alert(
      'Replace all your data?',
      `This Backup is from ${date} and has ${entries(theirs.entries)}.\n` +
        `Your data now has ${entries(ours.entries)}, and it will be gone.\n\n` +
        'To keep a copy of it, Cancel and Back up now first.',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Replace my data', style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

/** Android doesn't say whether a share went through, so ask. Anything but Yes is no. */
function confirmSent() {
  return new Promise<boolean>((resolve) =>
    Alert.alert(
      'Did your Backup send?',
      'Kepler counts it as backed up only if it did.',
      [
        { text: 'No', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Yes, it sent', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

const entries = (n: number) => `${n} ${n === 1 ? 'Entry' : 'Entries'}`;

const makeStyles = (t: Theme) => StyleSheet.create({
  card: { gap: 10 },
  value: { ...t.type.title, fontSize: 24, letterSpacing: -1.2 },
  pills: { gap: 10, marginTop: 6 },
  message: { paddingHorizontal: 4 },
  error: { color: t.colors.danger },
});
