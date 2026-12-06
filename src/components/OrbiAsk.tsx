import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { usePrefs, useStyles, useTheme } from '../prefs';
import { space, type Theme } from '../theme';
import { Orbi } from './Orbi';
import { Screen } from './Screen';
import { Pill } from './ui';

const SENT = ['your name, balances, budget and spending totals', 'any entries I look up', 'what you type, say or photograph for me'];

/** What Orbi is shown instead of the chat while it's off: asks first, because Orbi sends money details to Google Gemini. */
export function OrbiAsk() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { setOrbi } = usePrefs();
  return (
    <Screen header={{ title: 'Orbi', back: 'BACK' }}>
      <View style={styles.face}><Orbi size={96} mood="happy" /></View>
      <Text style={t.type.body}>Hi! I&apos;m Orbi.</Text>
      <Text style={t.type.body}>To help you, I send these to Google Gemini:</Text>
      <View style={styles.list}>
        {SENT.map((s) => (
          <View key={s} style={styles.item}>
            <Text style={t.type.body}>•</Text>
            <Text style={[t.type.body, styles.itemText]}>{s}</Text>
          </View>
        ))}
      </View>
      <Text style={t.type.body}>I also do this once a day to write my line on Home.</Text>
      <Text style={t.type.body}>Kepler&apos;s server doesn&apos;t keep any of it.</Text>
      <Text style={t.type.body}>Orbi is for people 18 and over.</Text>
      <View style={styles.actions}>
        <Pill label="I'm 18+, turn on Orbi" onPress={() => void setOrbi(true)} large />
        <Pill label="Not now" onPress={() => router.back()} variant="outline" large />
      </View>
    </Screen>
  );
}

const makeStyles = (_t: Theme) => StyleSheet.create({
  face: { alignItems: 'center' },
  list: { gap: 4, paddingLeft: space.gap },
  item: { flexDirection: 'row', gap: 8 },
  itemText: { flex: 1 },
  actions: { gap: space.gap, alignItems: 'flex-start' },
});
