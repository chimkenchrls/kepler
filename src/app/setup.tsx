import DateTimePicker from '@react-native-community/datetimepicker';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ACCOUNT_KINDS } from '../components/accountKinds';
import { Screen } from '../components/Screen';
import { Input, Label, Pill, Tile, PRESSED } from '../components/ui';
import type { AccountKind } from '../db/accounts';
import { listCategories } from '../db/categories';
import type { CycleKind } from '../db/daily';
import { setSetting } from '../db/settings';
import { saveMoney } from '../db/setup';
import type { PayEvery } from '../rules/daily';
import { parseAmount } from '../rules/money';
import { toLocalDate, today } from '../rules/dates';
import { space, type Theme } from '../theme';
import { usePrefs, useStyles, useTheme } from '../prefs';
import { useSingleFlight } from '../useSingleFlight';

const MONEY_ROWS: AccountKind[][] = [['cash', 'gcash'], ['maya', 'bank']]; // two by two, so the keyboard doesn't cover any

/** First open on a fresh install: five skippable questions that set up today's number, then Home. */
export default function Setup() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const db = useSQLiteContext();
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<CycleKind>('allowance');
  const [picking, setPicking] = useState(false);
  const [money, setMoney] = useState<Record<AccountKind, string>>({ cash: '', gcash: '', maya: '', bank: '' });
  const [name, setName] = useState('');
  const { setName: saveName } = usePrefs();
  const run = useSingleFlight();
  const [error, setError] = useState<string | null>(null);

  // Runs one step's saving; on success moves on, on failure stays and says why.
  // `leaves`: next closes the screen, so it stays blocked after success.
  const save = (work: () => Promise<void>, next = () => setStep((s) => s + 1), leaves = false) =>
    run(async () => {
      try {
        await work();
        setError(null);
        next();
      } catch (e) {
        setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
        return false;
      }
    }, leaves);

  const done = () => setSetting(db, 'setup_done', 'yes');
  // Home is underneath, and plays Orbi's tour. Restoring a Backup skips it.
  const doneWithTour = async () => {
    await setSetting(db, 'tour', 'due');
    await done();
  };
  const finish = () => save(doneWithTour, () => router.back(), true);

  // The same choice as Settings → Today's number: the kind, plus the Income Category of that name.
  const choose = (k: CycleKind, name: string) =>
    save(async () => {
      const named = (await listCategories(db, 'income')).find((c) => c.name === name && !c.archived);
      await setSetting(db, 'cycle_kind', k);
      if (named) await setSetting(db, 'cycle_category', named.id);
      setKind(k);
    });

  const every = (e: PayEvery) => save(() => setSetting(db, 'cycle_every', e));

  const restore = () =>
    save(done, () => {
      router.back();
      router.navigate('/settings/backup', { withAnchor: true });
    }, true);

  // A blank box is a kind of Account they don't use; all blank is the same as Skip.
  function finishWithMoney() {
    const filled: Parameters<typeof saveMoney>[1] = [];
    for (const kind of MONEY_ROWS.flat()) {
      if (money[kind].trim() === '') continue;
      const name = ACCOUNT_KINDS[kind].label;
      const amount = parseAmount(money[kind], { allowZero: true });
      if (!amount.ok) return setError(`${name}: ${amount.error}`);
      filled.push({ name, kind, startingBalance: amount.centavos });
    }
    save(async () => {
      await saveMoney(db, filled);
      await doneWithTour();
    }, () => router.back(), true);
  }

  const skip = step < 4 ? () => setStep(step + 1) : finish;

  return (
    <Screen header={{ crumb: 'KEPLER / SETUP' }}>
      <Label>{`Step ${step + 1} of 5`}</Label>

      {step === 0 && (
        <>
          <Text style={t.type.title}>What should we call you?</Text>
          <Input value={name} onChangeText={setName} placeholder="Your name" maxLength={30} autoCapitalize="words" autoFocus accessibilityLabel="Your name" />
          <Pill label="Next" onPress={() => save(() => saveName(name))} arrow />
        </>
      )}

      {step === 1 && (
        <>
          <Text style={t.type.title}>Allowance or salary?</Text>
          <Tile onPress={() => choose('allowance', 'Allowance')} accessibilityLabel="Allowance, I get an allowance">
            <Text style={t.type.body}>Allowance</Text>
            <Text style={t.type.bodySmall}>I get an allowance</Text>
          </Tile>
          <Tile onPress={() => choose('salary', 'Salary')} accessibilityLabel="Salary, I get a salary">
            <Text style={t.type.body}>Salary</Text>
            <Text style={t.type.bodySmall}>I get a salary</Text>
          </Tile>
          <Text style={t.type.bodySmall}>You can change this later in Settings → Safe to spend.</Text>
        </>
      )}

      {step === 2 && (
        <>
          <Text style={t.type.title}>{`How often does your ${kind} come?`}</Text>
          <Tile onPress={() => every('weekly')} accessibilityLabel="Every week">
            <Text style={t.type.body}>Every week</Text>
          </Tile>
          <Tile onPress={() => every('twice')} accessibilityLabel="Twice a month, like the 15th and 30th">
            <Text style={t.type.body}>Twice a month</Text>
            <Text style={t.type.bodySmall}>Like the 15th and 30th</Text>
          </Tile>
          <Tile onPress={() => every('monthly')} accessibilityLabel="Once a month">
            <Text style={t.type.body}>Once a month</Text>
          </Tile>
        </>
      )}

      {step === 3 && (
        <>
          <Text style={t.type.title}>{`When did your last ${kind} come?`}</Text>
          <Pill label="Pick a date" onPress={() => setPicking(true)} arrow />
          {picking && (
            <DateTimePicker
              value={toLocalDate(today())}
              mode="date"
              maximumDate={new Date()}
              onChange={(event, picked) => {
                setPicking(false);
                if (event.type === 'set' && picked) save(() => setSetting(db, 'allowance_since', today(picked)));
              }}
            />
          )}
          <Text style={t.type.bodySmall}>Safe to spend is your money divided by the days until the next one.</Text>
        </>
      )}

      {step === 4 && (
        <>
          <Text style={t.type.title}>How much money do you have right now?</Text>
          {MONEY_ROWS.map((row) => (
            <View key={row[0]} style={styles.moneyRow}>
              {row.map((k) => (
                <View key={k} style={styles.money}>
                  <Label>{ACCOUNT_KINDS[k].label}</Label>
                  <Input value={money[k]} onChangeText={(text) => setMoney((m) => ({ ...m, [k]: text }))} placeholder="₱0" keyboardType="decimal-pad" autoFocus={k === 'cash'} accessibilityLabel={`${ACCOUNT_KINDS[k].label} in pesos`} />
                </View>
              ))}
            </View>
          ))}
          <Pill label="Done" onPress={finishWithMoney} arrow />
          <Text style={t.type.bodySmall}>Only money you can spend: leave savings out, and leave blank what you don&apos;t use. You can add more later in the Accounts tab.</Text>
        </>
      )}

      {error && <Text style={[t.type.body, styles.error]}>{error}</Text>}

      <View style={styles.links}>
        <Pressable onPress={skip} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && PRESSED]}>
          <Text style={t.type.label}>Skip</Text>
        </Pressable>
        {step === 0 && (
          <Pressable onPress={restore} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && PRESSED]}>
            <Text style={t.type.label}>Already use Kepler? Restore a Backup</Text>
          </Pressable>
        )}
      </View>
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  links: { alignItems: 'flex-start', marginTop: space.gap },
  link: { minHeight: 48, justifyContent: 'center' }, // Android's 48 dp tap size
  moneyRow: { flexDirection: 'row', gap: space.gap },
  money: { flex: 1, gap: 8 },
  error: { color: t.colors.danger },
});
