import DateTimePicker from '@react-native-community/datetimepicker';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Chip, Chips } from '../../components/Chip';
import { Screen } from '../../components/Screen';
import { Label, Surface, PRESSED } from '../../components/ui';
import { type Category, listCategories } from '../../db/categories';
import { type CycleKind, lastCycleIncome } from '../../db/daily';
import { getSetting, type SettingKey, setSetting } from '../../db/settings';
import { ordinal, parsePaydays, type PayEvery, TWICE_PAYDAYS } from '../../rules/daily';
import { shortDate, toLocalDate, today } from '../../rules/dates';
import { fonts, radii, space, type Theme } from '../../theme';
import { useStyles, useTheme } from '../../prefs';

const KINDS: [CycleKind, string][] = [['allowance', 'Allowance'], ['salary', 'Salary']];

const EVERY: [PayEvery, string][] = [['weekly', 'Weekly'], ['twice', 'Twice a month'], ['monthly', 'Monthly']];

const MONTH_DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

/** Settings → Safe to spend: what kind of money starts a cycle, which Income Category it is, and when it last came. */
export default function DailySettings() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const db = useSQLiteContext();
  const [categories, setCategories] = useState<Category[]>([]);
  const [kind, setKind] = useState<CycleKind>('allowance');
  const [every, setEvery] = useState<PayEvery>('monthly');
  const [paydays, setPaydays] = useState<string | null>(null); // as saved; '' or null is Same as last time
  const [pickingDay, setPickingDay] = useState(false);
  const [cycle, setCycle] = useState<string | null>(null);
  const [since, setSince] = useState<string | null>(null);
  const [logged, setLogged] = useState<{ cycle: string; date: string | null } | null>(null);
  const [picking, setPicking] = useState(false);
  const [noMatch, setNoMatch] = useState(false); // the chosen kind has no Income Category of that name
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([listCategories(db, 'income'), getSetting(db, 'cycle_kind'), getSetting(db, 'cycle_category'), getSetting(db, 'allowance_since'), getSetting(db, 'cycle_every'), getSetting(db, 'paydays')]).then(
      ([income, k, c, s, e, p]) => {
        setCategories(income.filter((i) => !i.archived));
        setKind(k === 'salary' ? 'salary' : 'allowance');
        setCycle(c);
        setSince(s);
        setEvery(e === 'weekly' || e === 'twice' ? e : 'monthly');
        setPaydays(p);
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

  function choosePaydays(value: string) {
    setPaydays(value);
    setPickingDay(false);
    save({ paydays: value });
  }
  const chosen = parsePaydays(paydays, every);

  const word = kind; // lower case: "allowance" / "salary"
  const kindName = KINDS.find(([k]) => k === kind)![1];
  const cycleName = categories.find((c) => c.id === cycle)?.name;

  return (
    <Screen header={{ title: 'Safe to spend', back: 'SETTINGS' }}>
      <Surface style={styles.section}>
        <Label>Money comes in as</Label>
        <Chips>
          {KINDS.map(([k, name]) => (
            <Chip key={k} label={name} selected={kind === k} onPress={() => chooseKind(k, name)} />
          ))}
        </Chips>
      </Surface>

      <Surface style={styles.section}>
        <Label>How often it comes</Label>
        <Chips>
          {EVERY.map(([e, name]) => (
            <Chip key={e} label={name} selected={every === e} onPress={() => { setEvery(e); setPickingDay(false); save({ cycle_every: e }); }} />
          ))}
        </Chips>
      </Surface>

      {every !== 'weekly' && (
        <Surface style={styles.section}>
          <Label>Paydays</Label>
          <Chips>
            <Chip label="Same as last time" selected={chosen === null} onPress={() => choosePaydays('')} />
            {every === 'twice' && TWICE_PAYDAYS.map((pair) => (
              <Chip key={pair.join()} label={pair.join(' & ')} selected={chosen === pair} onPress={() => choosePaydays(pair.join(','))} />
            ))}
            {every === 'monthly' && (
              <Chip label={chosen ? `Every ${ordinal(chosen[0])}` : 'Pick a day'} selected={chosen !== null} onPress={() => setPickingDay(!pickingDay)} />
            )}
          </Chips>
          {every === 'monthly' && pickingDay && (
            <Chips>
              {MONTH_DAYS.map((day) => (
                <Chip key={day} label={String(day)} selected={chosen?.[0] === day} onPress={() => choosePaydays(String(day))} />
              ))}
            </Chips>
          )}
          {chosen && <Text style={t.type.bodySmall}>Paid a few days early or late? Safe to spend still counts to the next payday. In a short month, a day it doesn&apos;t have means the last day.</Text>}
        </Surface>
      )}

      <Surface style={styles.section}>
        <Label>Which Income starts a new cycle</Label>
        <Chips>
          {categories.map((c) => (
            <Chip key={c.id} label={c.name} selected={cycle === c.id} onPress={() => { setCycle(c.id); setNoMatch(false); save({ cycle_category: c.id }); }} />
          ))}
        </Chips>
        {(noMatch || !cycleName) && <Text style={t.type.bodySmall}>Pick the Income Category your {word} is logged in.</Text>}
      </Surface>

      <Surface style={styles.section}>
        <Label>{`Last ${word} came on`}</Label>
        {last ? (
          <View style={styles.field}>
            <Text style={t.type.body}>{shortDate(last)}</Text>
            <Text style={t.type.bodySmall}>From your logged {cycleName ?? kindName}</Text>
          </View>
        ) : (
          <View style={styles.dateRow}>
            <Pressable style={({ pressed }) => [styles.datePill, pressed && PRESSED]} onPress={() => setPicking(true)} accessibilityRole="button" accessibilityHint="Opens a calendar">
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

      {error && <Text style={[t.type.body, styles.error]}>{error}</Text>}

      <Text style={t.type.bodySmall}>
        Safe to spend is the money in your Spending Accounts, divided by the days until your next {word}. It&apos;s set each morning; spending counts down from it.
      </Text>
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  section: { gap: space.gap },
  field: { gap: 6 },
  dateRow: { flexDirection: 'row' },
  datePill: { minHeight: 32, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radii.pill, backgroundColor: t.colors.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line },
  dateText: { fontFamily: fonts.medium, fontSize: 13, color: t.colors.text },
  error: { color: t.colors.danger },
});
