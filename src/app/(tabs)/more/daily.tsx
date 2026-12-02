import DateTimePicker from '@react-native-community/datetimepicker';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Chip, Chips } from '../../../components/Chip';
import { Screen } from '../../../components/Screen';
import { Label, Surface } from '../../../components/ui';
import { type Category, listCategories } from '../../../db/categories';
import { type CycleKind, lastCycleIncome } from '../../../db/daily';
import { getSetting, type SettingKey, setSetting } from '../../../db/settings';
import { shortDate, toLocalDate, today } from '../../../rules/dates';
import { colors, fonts, radii, space, type } from '../../../theme';

const KINDS: [CycleKind, string][] = [['allowance', 'Allowance'], ['salary', 'Salary']];

/** More → Today's number: what kind of money starts a cycle, which Income Category it is, and when it last came. */
export default function DailySettings() {
  const db = useSQLiteContext();
  const [categories, setCategories] = useState<Category[]>([]);
  const [kind, setKind] = useState<CycleKind>('allowance');
  const [cycle, setCycle] = useState<string | null>(null);
  const [since, setSince] = useState<string | null>(null);
  const [logged, setLogged] = useState<{ cycle: string; date: string | null } | null>(null);
  const [picking, setPicking] = useState(false);
  const [noMatch, setNoMatch] = useState(false); // the chosen kind has no Income Category of that name
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([listCategories(db, 'income'), getSetting(db, 'cycle_kind'), getSetting(db, 'cycle_category'), getSetting(db, 'allowance_since')]).then(
      ([income, k, c, s]) => {
        setCategories(income.filter((i) => !i.archived));
        setKind(k === 'salary' ? 'salary' : 'allowance');
        setCycle(c);
        setSince(s);
      },
    );
  }, [db]);

  // The logged cycle Income, re-read whenever the cycle Category changes.
  useEffect(() => {
    if (cycle !== null) lastCycleIncome(db, cycle, today()).then((date) => setLogged({ cycle, date }));
  }, [db, cycle]);
  const last = logged?.cycle === cycle ? logged.date : null; // never a date from the previous Category

  async function save(values: Partial<Record<SettingKey, string>>) {
    try {
      for (const [key, value] of Object.entries(values)) await setSetting(db, key as SettingKey, value);
      setError(null);
    } catch (e) {
      setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  function chooseKind(k: CycleKind, name: string) {
    setKind(k);
    const named = categories.find((c) => c.name === name);
    if (named) setCycle(named.id);
    setNoMatch(!named);
    save(named ? { cycle_kind: k, cycle_category: named.id } : { cycle_kind: k });
  }

  const word = kind; // lower case: "allowance" / "salary"
  const kindName = KINDS.find(([k]) => k === kind)![1];
  const cycleName = categories.find((c) => c.id === cycle)?.name;

  return (
    <Screen header={{ crumb: "KEPLER / TODAY'S NUMBER", back: true }}>
      <Surface style={styles.section}>
        <Label index={1}>Money comes in as</Label>
        <Chips>
          {KINDS.map(([k, name]) => (
            <Chip key={k} label={name} selected={kind === k} onPress={() => chooseKind(k, name)} />
          ))}
        </Chips>
      </Surface>

      <Surface style={styles.section}>
        <Label index={2}>Which Income starts a new cycle</Label>
        <Chips>
          {categories.map((c) => (
            <Chip key={c.id} label={c.name} selected={cycle === c.id} onPress={() => { setCycle(c.id); setNoMatch(false); save({ cycle_category: c.id }); }} />
          ))}
        </Chips>
        {(noMatch || !cycleName) && <Text style={type.bodySmall}>Pick the Income Category your {word} is logged in.</Text>}
      </Surface>

      <Surface style={styles.section}>
        <Label index={3}>{`Last ${word} came on`}</Label>
        {last ? (
          <View style={styles.field}>
            <Text style={type.body}>{shortDate(last)}</Text>
            <Text style={type.bodySmall}>From your logged {cycleName ?? kindName}</Text>
          </View>
        ) : (
          <View style={styles.dateRow}>
            <Pressable style={styles.datePill} onPress={() => setPicking(true)} accessibilityRole="button" accessibilityHint="Opens a calendar">
              <Text style={styles.dateText}>{since ? shortDate(since) : 'Pick a date'}</Text>
            </Pressable>
          </View>
        )}
        {picking && (
          <DateTimePicker
            value={toLocalDate(since ?? today())}
            mode="date"
            maximumDate={new Date()}
            onChange={(event, picked) => {
              setPicking(false);
              if (event.type !== 'set' || !picked) return;
              const date = today(picked);
              setSince(date);
              save({ allowance_since: date });
            }}
          />
        )}
      </Surface>

      {error && <Text style={[type.body, styles.error]}>{error}</Text>}

      <Text style={type.bodySmall}>
        Today&apos;s number is the money in your counted Accounts, divided by the days until your next {word}. It&apos;s set each morning; spending counts down from it.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.gap },
  field: { gap: 6 },
  dateRow: { flexDirection: 'row' },
  datePill: { minHeight: 32, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  dateText: { fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  error: { color: colors.danger },
});
