import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ACCOUNT_KINDS } from '../../components/accountKinds';
import { Screen } from '../../components/Screen';
import { Label, Pill, Surface, Tag, Tile, PRESSED } from '../../components/ui';
import { listAccounts, unarchiveAccount } from '../../db/accounts';
import { currentBalance } from '../../rules/balance';
import { fonts, radii, space, type Theme } from '../../theme';
import { useAmounts, useStyles, useTheme } from '../../prefs';

type Row = Awaited<ReturnType<typeof listAccounts>>[number];

export default function AccountsScreen() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { amount, label } = useAmounts();
  const db = useSQLiteContext();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const load = useCallback(() => listAccounts(db).then(setRows), [db]);

  // Reload every time the screen comes back into view, e.g. after saving the form.
  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Nothing but the header until the data is in, so the total never flashes ₱0.
  if (!rows) return <Screen header={{ title: 'Accounts' }}>{null}</Screen>;

  const accounts = rows.filter((a) => !a.archived);
  const archived = rows.filter((a) => a.archived);
  const total = accounts.reduce((sum, a) => sum + currentBalance(a), 0);

  return (
    <Screen header={{ title: 'Accounts' }}>
        <Surface style={styles.hero}>
          <Label>Total</Label>
          <Text style={[t.type.heroAmount, styles.heroAmount, total < 0 && styles.danger]} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={label(total)}>
            {amount(total)}
          </Text>
        </Surface>

      {accounts.map((a) => {
        const balance = currentBalance(a);
        return (
          <Tile
            key={a.id}
            style={styles.tile}
            onPress={() => router.push({ pathname: '/accounts/edit', params: { id: a.id } })}
            accessibilityLabel={`${a.name}, ${ACCOUNT_KINDS[a.kind].label}, ${label(balance)}${a.inDaily === 0 ? ', not in today’s number' : ''}`}
            accessibilityHint="Edits this Account"
          >
            <View style={styles.tileText}>
              <Label>{ACCOUNT_KINDS[a.kind].label}</Label>
              <Text style={styles.name} numberOfLines={1}>{a.name}</Text>
              {a.inDaily === 0 && <View style={styles.tag}><Tag tone="muted">NOT IN TODAY&apos;S NUMBER</Tag></View>}
            </View>
            <Text style={[styles.amount, balance < 0 && styles.danger]}>{amount(balance)}</Text>
          </Tile>
        );
      })}

      <Pill label="Add an Account" variant="outline" onPress={() => router.push('/accounts/edit')} />

      {archived.length > 0 && (
        <Pressable style={({ pressed }) => [styles.archivedToggle, pressed && PRESSED]} onPress={() => setShowArchived((s) => !s)} accessibilityRole="button" accessibilityState={{ expanded: showArchived }}>
          {showArchived ? <ChevronUp size={18} color={t.colors.muted} /> : <ChevronDown size={18} color={t.colors.muted} />}
          <Text style={t.type.label}>Archived ({archived.length})</Text>
        </Pressable>
      )}
      {showArchived && (
        <Surface style={styles.list}>
          {archived.map((a, i) => (
            <View key={a.id} style={[styles.row, i > 0 && styles.divider]}>
              {/* Muted rather than faded, so the text keeps 4.5:1 contrast. */}
              <View style={styles.tileText}>
                <Label>{ACCOUNT_KINDS[a.kind].label}</Label>
                <Text style={t.type.bodySmall} numberOfLines={1}>{a.name}</Text>
              </View>
              <Pressable onPress={() => unarchiveAccount(db, a.id).then(load)} accessibilityRole="button" accessibilityLabel={`Unarchive ${a.name}`} hitSlop={8} style={({ pressed }) => pressed && PRESSED}>
                <Text style={styles.link}>Unarchive</Text>
              </Pressable>
            </View>
          ))}
        </Surface>
      )}
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  hero: { gap: 18, padding: space.heroPad, borderRadius: radii.hero, backgroundImage: t.heroBackground },
  heroAmount: { lineHeight: 64 },
  danger: { color: t.colors.danger },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tileText: { flex: 1, gap: 6 },
  tag: { alignSelf: 'flex-start' },
  name: { fontFamily: fonts.semibold, fontSize: 18, letterSpacing: -0.5, color: t.colors.text },
  amount: { ...t.type.mono, fontSize: 16 },
  archivedToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  list: { paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.line },
  link: { fontFamily: fonts.medium, fontSize: 15, color: t.colors.text, paddingLeft: 12 },
});
