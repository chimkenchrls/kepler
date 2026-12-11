import { Pressable, StyleSheet, Text, View } from 'react-native';

import { usePrefs, useStyles } from '../prefs';
import { OUTFITS } from '../rules/streak';
import { fonts, radii, type Theme } from '../theme';
import { Orbi } from './Orbi';
import { Label, PRESSED, Surface } from './ui';

/** Orbi's outfits, three to a row: the ones the best streak has won can be worn, the rest show their days. */
export function Wardrobe({ best }: { best: number }) {
  const styles = useStyles(makeStyles);
  const { outfit, setOutfit } = usePrefs();
  return (
    <Surface style={styles.card}>
      <Label>{"Orbi's outfits"}</Label>
      <View style={styles.grid}>
        {OUTFITS.map(({ key, name, days }) => {
          const locked = days > best;
          const worn = key === outfit;
          const status = locked ? `${days} DAYS` : worn ? 'WEARING' : 'YOURS';
          return (
            <Pressable
              key={key}
              onPress={() => setOutfit(worn ? null : key)}
              disabled={locked}
              accessibilityRole="button"
              accessibilityLabel={`${name}, ${locked ? `locked, ${days} days to win it` : worn ? 'wearing' : 'yours'}`}
              accessibilityState={{ selected: worn, disabled: locked }}
              style={({ pressed }) => [styles.tile, worn && styles.worn, pressed && PRESSED]}
            >
              {/* The tile's own label is what TalkBack reads, not "Orbi, image". */}
              <View style={[styles.orbi, locked && styles.locked]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Orbi size={60} still outfit={key} />
              </View>
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.status}>{status}</Text>
            </Pressable>
          );
        })}
        <View style={styles.spacer} />
      </View>
    </Surface>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  card: { gap: 14 },
  // A third of the row each; a name that wraps stretches its row, so every tile in it is as tall.
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, flexBasis: '30%', alignItems: 'center', gap: 8, paddingTop: 22, paddingBottom: 10, paddingHorizontal: 4, borderRadius: radii.small, backgroundColor: t.colors.raised, borderWidth: 1, borderColor: 'transparent' },
  spacer: { flexGrow: 1, flexBasis: '30%' }, // five outfits: keeps the last two at a third each
  worn: { borderColor: t.colors.text },
  orbi: { height: 60, justifyContent: 'center' },
  locked: { opacity: 0.28 },
  name: { fontFamily: fonts.regular, fontSize: 12, color: t.colors.text, textAlign: 'center' },
  status: { fontFamily: fonts.mono, fontSize: 10, color: t.colors.muted, marginTop: 'auto' },
});
