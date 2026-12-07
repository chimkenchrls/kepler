import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { usePrefs, useStyles, useTheme } from '../prefs';
import { fonts, radii, type Theme } from '../theme';
import { Orbi } from './Orbi';
import { Screen } from './Screen';
import { Pill, Surface } from './ui';

const SENT = ['your name, balances, budget and spending totals', 'any entries I look up', 'what you type, say or photograph for me'];

/** Shown instead of the chat while Orbi is off: asks first, because Orbi sends money details to an outside AI service. */
export function OrbiAsk() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { setOrbi } = usePrefs();
  return (
    <Screen header={{ title: 'Orbi', back: 'BACK' }}>
      <View style={styles.hello}>
        <Orbi size={120} mood="happy" />
        <Text style={styles.hi} accessibilityRole="header">Hi! I&apos;m Orbi.</Text>
      </View>
      <Surface style={styles.card}>
        <Text style={t.type.body}>To help you, I send these to an outside AI service:</Text>
        <View style={styles.list}>
          {SENT.map((s) => (
            <View key={s} style={styles.item}>
              <View style={styles.dot} />
              <Text style={[t.type.body, styles.itemText]}>{s}</Text>
            </View>
          ))}
        </View>
        <Text style={t.type.bodySmall}>I also do this once a day to write my line on Home. Kepler&apos;s server doesn&apos;t keep any of it.</Text>
      </Surface>
      <Text style={[t.type.bodySmall, styles.age]}>Orbi is for people 18 and over.</Text>
      <Pill label="I'm 18+, turn on Orbi" onPress={() => void setOrbi(true)} />
      <Pill label="Not now" onPress={() => router.back()} variant="outline" />
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  hello: { alignItems: 'center', gap: 8, paddingBottom: 8 },
  hi: { fontFamily: fonts.semibold, fontSize: 22, letterSpacing: -0.4, color: t.colors.text },
  card: { gap: 14 },
  list: { gap: 10 },
  item: { flexDirection: 'row', gap: 10 },
  dot: { width: 5, height: 5, borderRadius: radii.pill, marginTop: 8, backgroundColor: t.colors.muted },
  itemText: { flex: 1 },
  age: { textAlign: 'center', paddingTop: 8 },
});
