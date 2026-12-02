import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ACCOUNT_KINDS } from '../../../components/accountKinds';
import { Screen } from '../../../components/Screen';
import { Label, Pill, Surface, Tag, Tile } from '../../../components/ui';
import { listAccounts, unarchiveAccount } from '../../../db/accounts';
import { currentBalance } from '../../../rules/balance';
import { formatAmount } from '../../../rules/money';
import { colors, fonts, heroBackground, radii, space, type as text } from '../../../theme';

type Row = Awaited<ReturnType<typeof listAccounts>>[number];

export default function AccountsScreen() {
  const db = useSQLiteContext();
  const [rows, setRows] = useState<Row[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const load = useCallback(() => listAccounts(db).then(setRows), [db]);

  // Reload every time the screen comes back into view, e.g. after saving the form.
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const accounts = rows.filter((a) => !a.archived);
  const archived = rows.filter((a) => a.archived);
  const total = accounts.reduce((sum, a) => sum + currentBalance(a), 0);

  return (
    <Screen header={{ crumb: 'KEPLER / ACCOUNTS', back: true }}>
        <Surface style={styles.hero}>
          <Label index={1}>Net worth</Label>
          <Text style={[text.heroAmount, styles.heroAmount, total < 0 && styles.danger]} numberOfLines={1} adjustsFontSizeToFit>
            {formatAmount(total)}
          </Text>
        </Surface>

      {accounts.map((a, i) => {
        const balance = currentBalance(a);
        return (
          <Tile
            key={a.id}
            style={styles.tile}
            onPress={() => router.push({ pathname: '/accounts/edit', params: { id: a.id } })}
            accessibilityLabel={`${a.name}, ${ACCOUNT_KINDS[a.kind].label}, ${formatAmount(balance)}${a.inDaily === 0 ? ', not in today’s number' : ''}`}
            accessibilityHint="Edits this Account"
          >
            <View style={styles.tileText}>
              <Label index={i + 2}>{ACCOUNT_KINDS[a.kind].label}</Label>
              <Text style={styles.name} numberOfLines={1}>{a.name}</Text>
              {a.inDaily === 0 && <View style={styles.tag}><Tag tone="muted">NOT IN TODAY&apos;S NUMBER</Tag></View>}
            </View>
            <Text style={[styles.amount, balance < 0 && styles.danger]}>{formatAmount(balance)}</Text>
          </Tile>
        );
      })}

      <Pill label="Add an Account" variant="outline" onPress={() => router.push('/accounts/edit')} />

      {archived.length > 0 && (
        <Pressable style={styles.archivedToggle} onPress={() => setShowArchived((s) => !s)} accessibilityRole="button" accessibilityState={{ expanded: showArchived }}>
          {showArchived ? <ChevronUp size={18} color={colors.muted} /> : <ChevronDown size={18} color={colors.muted} />}
          <Text style={text.label}>Archived ({archived.length})</Text>
        </Pressable>
      )}
      {showArchived && (
        <Surface style={styles.list}>
          {archived.map((a, i) => (
            <View key={a.id} style={[styles.row, i > 0 && styles.divider]}>
              {/* Muted rather than faded, so the text keeps 4.5:1 contrast. */}
              <View style={styles.tileText}>
                <Label>{ACCOUNT_KINDS[a.kind].label}</Label>
                <Text style={text.bodySmall} numberOfLines={1}>{a.name}</Text>
              </View>
              <Pressable onPress={() => unarchiveAccount(db, a.id).then(load)} accessibilityRole="button" accessibilityLabel={`Unarchive ${a.name}`} hitSlop={8}>
                <Text style={styles.link}>Unarchive</Text>
              </Pressable>
            </View>
          ))}
        </Surface>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: 18, padding: space.heroPad, borderRadius: radii.hero, backgroundImage: heroBackground },
  heroAmount: { lineHeight: 64 },
  danger: { color: colors.danger },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tileText: { flex: 1, gap: 6 },
  tag: { alignSelf: 'flex-start' },
  name: { fontFamily: fonts.semibold, fontSize: 18, letterSpacing: -0.5, color: colors.text },
  amount: { ...text.mono, fontSize: 16 },
  archivedToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  list: { paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  link: { fontFamily: fonts.medium, fontSize: 15, color: colors.text, paddingLeft: 12 },
});
