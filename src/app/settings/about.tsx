import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { ExternalLink } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { Logo } from '../../components/Logo';
import { Screen } from '../../components/Screen';
import { Label, Surface, Tile } from '../../components/ui';
import { fonts, type Theme } from '../../theme';
import { useStyles, useTheme } from '../../prefs';

const REPO = 'https://github.com/chimkenchrls/kepler';
const LINKS = [
  { title: 'Privacy policy', hint: 'What stays on your phone and what Orbi sends', url: 'https://keplerph.vercel.app/privacy.html' },
  { title: 'Source code', hint: 'Kepler on GitHub', url: REPO },
  // GitHub's dependency graph lists every library with its licence, so this never goes stale.
  { title: 'Open-source licences', hint: 'The free libraries Kepler is built with', url: `${REPO}/network/dependencies` },
];

/** What Kepler is, why the name, and where your data lives. */
export default function AboutScreen() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <Screen header={{ title: 'About', back: 'SETTINGS' }}>
      <View style={styles.brand}>
        <Logo height={48} />
        <Text style={styles.word}>Kepler</Text>
        <Text style={t.type.bodySmall}>Keep your money in orbit.</Text>
      </View>

      <Surface style={styles.card}>
        <Label>Why Kepler</Label>
        <Text style={t.type.body}>
          Kepler&apos;s second law: planets race when they&apos;re near the sun and crawl when they&apos;re far from it. Money does the same:
          fast right after payday, slow by the end. Kepler shows what&apos;s safe to spend each day, so you keep a steady pace the whole way round.
        </Text>
      </Surface>

      <Surface style={styles.card}>
        <Label>Your data</Label>
        <Text style={t.type.body}>Everything stays on this phone unless you turn on Orbi. Then your name, balances, budget, spending totals and any entries it looks up go to an outside AI service to answer you, and so do the messages, voice notes and photos you send it. Kepler&apos;s server keeps none of them. No account. Backups go only where you send them.</Text>
      </Surface>

      {LINKS.map((l) => (
        <Tile key={l.title} onPress={() => Linking.openURL(l.url)} accessibilityLabel={l.title} accessibilityHint="Opens in your browser">
          <View style={styles.row}>
            <View style={styles.text}>
              <Label>{l.title}</Label>
              <Text style={t.type.body}>{l.hint}</Text>
            </View>
            <ExternalLink size={18} color={t.colors.muted} />
          </View>
        </Tile>
      ))}

      <Text style={[t.type.bodySmall, styles.independent]}>Kepler is independent and isn&apos;t affiliated with GCash, Maya or any bank.</Text>
      <Text style={[t.type.label, styles.version]}>{`Version ${Constants.expoConfig?.version ?? '?'}`}</Text>
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  brand: { alignItems: 'center', gap: 8, paddingVertical: 24 },
  word: { fontFamily: fonts.semibold, fontSize: 32, letterSpacing: -1.6, color: t.colors.text },
  card: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1, gap: 6 },
  independent: { textAlign: 'center', paddingTop: 16 },
  version: { textAlign: 'center', paddingVertical: 16 },
});
