import { randomUUID } from 'expo-crypto';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { listAccounts } from '../db/accounts';
import { listCategories } from '../db/categories';
import { addEntry, getEntry } from '../db/entries';
import type { ProposedEntry } from '../orbi/protocol';
import { useAmounts, useStyles, useTheme } from '../prefs';
import { shortDate, today } from '../rules/dates';
import { proposalCards, singleFlight } from '../rules/orbi';
import { space, type Theme } from '../theme';
import { CategoryIcon } from './CategoryIcon';
import { Pill, Surface } from './ui';

type Status = 'new' | 'saved' | 'opened' | 'edited'; // opened: in the Add form now; edited: saved from there
type Active = { id: string; name: string; icon?: string | null; archived: number }[];

/** What Orbi proposes, one row each. Nothing is saved until Save all, and a row that can't be saved shows why. */
export function ProposalCards({ entries, onSaved }: { entries: ProposedEntry[]; onSaved: (count: number) => void }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { amount } = useAmounts();
  const db = useSQLiteContext();
  const [lists, setLists] = useState<{ expense: Active; income: Active; accounts: Active } | null>(null);
  const [status, setStatus] = useState<Status[]>(() => entries.map(() => 'new'));
  const [ids] = useState(() => entries.map(() => randomUUID())); // each row's Entry id, so it can only ever be saved once
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const done = useRef(new Map<number, Exclude<Status, 'new'>>()); // rows handled, readable mid-loop
  const guard = useRef<(() => Promise<void>) | null>(null); // a ref, not state: a same-frame double tap is blocked too

  useEffect(() => {
    void Promise.all([listCategories(db, 'expense'), listCategories(db, 'income'), listAccounts(db)]).then(([expense, income, accounts]) =>
      setLists({ expense, income, accounts }),
    );
  }, [db]);

  function mark(i: number, next: Status) {
    if (next === 'new') done.current.delete(i);
    else done.current.set(i, next);
    setStatus((s) => s.map((x, j) => (j === i ? next : x)));
  }

  // Back from the Add form: a row saved there is done; one backed out of can be saved or edited again.
  useFocusEffect(
    useCallback(() => {
      for (const [i, s] of done.current) {
        if (s === 'opened') getEntry(db, ids[i]).then((e) => mark(i, e ? 'edited' : 'new'), () => mark(i, 'new'));
      }
    }, [db, ids]),
  );

  const cards = useMemo(() => {
    if (!lists) return [];
    const active = (a: Active) => a.filter((x) => !x.archived);
    return proposalCards(entries, { expense: active(lists.expense), income: active(lists.income), accounts: active(lists.accounts) }, today());
  }, [entries, lists]);
  if (!lists) return null;

  const icon = (p: ProposedEntry | null) => (!p ? null : p.kind === 'transfer' ? 'transfer' : (lists[p.kind].find((c) => c.name.toLowerCase() === p.category?.toLowerCase())?.icon ?? null));
  const savable = cards.some((c, i) => status[i] === 'new' && c.result.ok);
  const open = status.some((s) => s === 'new');

  async function saveAll() {
    setSaving(true);
    let count = 0;
    try {
      for (const [i, c] of cards.entries()) {
        if (done.current.has(i) || !c.result.ok) continue;
        try {
          await addEntry(db, c.result.entry, ids[i]);
        } catch (e) {
          const saved = cards.filter((_, j) => done.current.get(j) === 'saved').map((c) => amount(c.centavos ?? 0));
          return setProblem(`Couldn't save one${e instanceof Error ? ` (${e.message})` : ''}. ${saved.length ? `Saved: ${saved.join(', ')}.` : 'Nothing was saved.'}`);
        }
        mark(i, 'saved');
        count++;
      }
      setProblem(null);
      onSaved(count);
    } finally {
      setSaving(false);
    }
  }

  function edit(i: number) {
    mark(i, 'opened');
    router.push({ pathname: '/entry', params: { draft: JSON.stringify(cards[i].form), newId: ids[i] } });
  }

  return (
    <Surface style={styles.card}>
      {entries.map((_, i) => {
        const c = cards[i];
        const done = status[i] !== 'new';
        const q = c.p;
        const detail = q ? [q.kind === 'transfer' ? null : q.account, q.date === today() ? null : shortDate(q.date), q.note].filter(Boolean).join(' · ') : '';
        return (
          <View key={i} style={[styles.row, i > 0 && styles.divider]}>
            <CategoryIcon icon={icon(q)} size={17} />
            <View style={styles.text}>
              <Text style={t.type.body} numberOfLines={1}>{!q ? 'Orbi\'s entry' : q.kind === 'transfer' ? `${q.account} → ${q.toAccount ?? '?'}` : q.category}</Text>
              {detail !== '' && <Text style={t.type.bodySmall} numberOfLines={1}>{detail}</Text>}
              {status[i] === 'new' && !c.result.ok && <Text style={[t.type.bodySmall, styles.danger]}>{c.result.error}</Text>}
              {status[i] === 'saved' && <Text style={t.type.bodySmall}>Saved</Text>}
              {status[i] === 'opened' && <Text style={t.type.bodySmall}>Opened in the form</Text>}
              {status[i] === 'edited' && <Text style={t.type.bodySmall}>Saved from the form</Text>}
            </View>
            {c.centavos !== null && <Text style={[t.type.mono, done && styles.done]}>{amount(c.centavos)}</Text>}
            {!done && <Pill label="Edit" variant="outline" onPress={() => edit(i)} />}
          </View>
        );
      })}
      {problem && <Text style={[t.type.bodySmall, styles.danger]}>{problem}</Text>}
      {open && savable && <Pill label="Save all" onPress={() => void (guard.current ??= singleFlight(saveAll))()} busy={saving} />}
    </Surface>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  card: { gap: space.gap, padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.line, paddingTop: 8 },
  text: { flex: 1 },
  danger: { color: t.colors.danger },
  done: { opacity: 0.5 },
});
