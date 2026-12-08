import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ACCOUNT_KINDS, kindAbove } from '../../components/accountKinds';
import { Screen } from '../../components/Screen';
import { Loading, useLoaded } from '../../components/Spinner';
import { Label, Pill, ProgressTrack, Surface, Tag, Tile, PRESSED } from '../../components/ui';
import { listAccounts, unarchiveAccount } from '../../db/accounts';
import { type Goal, listGoals } from '../../db/goals';
import { currentBalance } from '../../rules/balance';
import { monthLabel, today } from '../../rules/dates';
import { goalBalances, goalStatus } from '../../rules/goals';
import { fonts, radii, space, type Theme } from '../../theme';
import { useAmounts, useStyles, useTheme } from '../../prefs';

type Row = Awaited<ReturnType<typeof listAccounts>>[number];

export default function AccountsScreen() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { amount, label } = useAmounts();
  const db = useSQLiteContext();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const load = useCallback(() => Promise.all([listAccounts(db), listGoals(db)]).then(([r, g]) => { setRows(r); setGoals(g); }), [db]);

  // Reload every time the screen comes back into view, e.g. after saving the form.
  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Nothing but the header until the data is in, so the total never flashes ₱0.
  const shown = useLoaded(rows !== null);
  if (!rows || !shown) return <Screen header={{ title: 'Accounts' }}><Loading /></Screen>;

  const accounts = rows.filter((a) => !a.archived);
  const archived = rows.filter((a) => a.archived);
  const total = accounts.reduce((sum, a) => sum + currentBalance(a), 0);
  const todayDate = today();
  const balances = new Map(rows.map((a) => [a.id, currentBalance(a)]));

  return (
    <Screen header={{ title: 'Accounts' }}>
        <Surface style={styles.hero}>
          <Label>Total</Label>
          <Text style={[t.type.heroAmount, styles.heroAmount, total < 0 && styles.danger]} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={label(total)}>
            {amount(total)}
          </Text>
        </Surface>

      <Label>Goals</Label>
      {goals.map((g) => {
        const s = goalStatus(g, goalBalances(g, balances), todayDate);
        // Shown with amount(), read aloud with label(), so Hide balances covers both.
        const lineWith = (money: (centavos: number) => string) => s.noAccounts ? 'Pick an Account for this goal'
          : s.reached ? `Reached! ${money(s.saved)} saved`
          : s.perMonth !== null ? `${money(s.perMonth)} a month to reach it by ${monthLabel(s.byMonth!)}`
          : s.passed ? 'Target date passed' : null;
        const line = lineWith(amount);
        const spoken = lineWith(label);
        const sentence = s.noAccounts ? `${g.name}. ${spoken}.`
          : `${g.name}, ${label(s.saved)} of ${label(g.target)}, ${s.percent}.${spoken ? ` ${spoken}.` : ''}`;
        return (
          <Tile key={g.id} style={styles.goal} onPress={() => router.push({ pathname: '/goals/edit', params: { id: g.id } })} accessibilityLabel={sentence} accessibilityHint="Edit goal">
            <Text style={styles.name} numberOfLines={1}>{g.name}</Text>
            {!s.noAccounts && (
              <>
                <Text style={styles.amount}>{amount(s.saved)} of {amount(g.target)} · {s.percent}</Text>
                <ProgressTrack fraction={s.fraction} height={4} />
              </>
            )}
            {line && <Text style={t.type.bodySmall}>{line}</Text>}
          </Tile>
        );
      })}
      {goals.length === 0 && <Text style={t.type.bodySmall}>Save toward something: pick the Account its money sits in.</Text>}
      <Pill label="Add goal" variant="outline" onPress={() => router.push('/goals/edit')} />

      <Label>Accounts</Label>
      {accounts.map((a) => {
        const balance = currentBalance(a);
        const kind = kindAbove(a);
        return (
          <Tile
            key={a.id}
            style={styles.tile}
            onPress={() => router.push({ pathname: '/accounts/edit', params: { id: a.id } })}
            accessibilityLabel={`${a.name}, ${ACCOUNT_KINDS[a.kind].label}, ${label(balance)}${a.inDaily === 0 ? ', savings' : ''}`}
            accessibilityHint="Edits this Account"
          >
            <View style={styles.tileText}>
              {kind && <Label>{kind}</Label>}
              <Text style={styles.name} numberOfLines={1}>{a.name}</Text>
              {a.inDaily === 0 && <View style={styles.tag}><Tag tone="muted">SAVINGS</Tag></View>}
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
                {kindAbove(a) && <Label>{ACCOUNT_KINDS[a.kind].label}</Label>}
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
  goal: { gap: 8 },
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
