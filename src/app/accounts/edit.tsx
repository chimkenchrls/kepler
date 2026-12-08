import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, ToastAndroid, View } from 'react-native';

import { ACCOUNT_KINDS } from '../../components/accountKinds';
import { Chip, Chips } from '../../components/Chip';
import { Screen } from '../../components/Screen';
import { Input, Label, Pill, Surface } from '../../components/ui';
import { type AccountKind, addAccount, archiveAccount, deleteAccount, listAccounts, updateAccount } from '../../db/accounts';
import { currentBalance } from '../../rules/balance';
import { removal } from '../../rules/lifecycle';
import { BANKS, kindOf, tidyName } from '../../rules/names';
import { formatAmount, parseAmount } from '../../rules/money';
import { type Theme } from '../../theme';
import { useAmounts, useStyles, useTheme } from '../../prefs';
import { useSingleFlight } from '../../useSingleFlight';

/** Adds an Account, or edits one when opened with ?id=… */
export default function AccountForm() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { text } = useAmounts();
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<AccountKind | null>(null); // none picked for you: a GCash Account left on Cash was the easy mistake
  const [balanceText, setBalanceText] = useState('0');
  const [inDaily, setInDaily] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [removable, setRemovable] = useState<ReturnType<typeof removal> | null>(null);

  useEffect(() => {
    if (!id) return;
    listAccounts(db).then((rows) => {
      const a = rows.find((r) => r.id === id);
      if (!a) return;
      setName(a.name);
      setKind(a.kind);
      setBalanceText(formatAmount(a.startingBalance).slice(1)); // drop the ₱; the rest parses back
      setInDaily(a.inDaily);
      setRemovable(removal({ name: a.name, entries: a.entries, balance: currentBalance(a) }));
    });
  }, [db, id]);

  function confirmRemove() {
    if (!id || !removable) return;
    if (removable.refusal) return setError(removable.refusal);
    const archive = removable.action === 'archive';
    Alert.alert(
      `${archive ? 'Archive' : 'Delete'} ${name}?`,
      archive ? 'It’s hidden when logging, and its past Entries keep it. You can unarchive it later.' : 'It has no Entries, so it disappears completely.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: archive ? 'Archive' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await (archive ? archiveAccount(db, id) : deleteAccount(db, id));
            } catch (e) {
              return setError(`Couldn't ${removable.action}: ${e instanceof Error ? e.message : String(e)}`);
            }
            ToastAndroid.show(`${archive ? 'Archived' : 'Deleted'} ${name}`, ToastAndroid.SHORT);
            router.back();
          },
        },
      ],
    );
  }

  function pickKind(k: AccountKind) {
    if (k === kind) return;
    setKind(k);
    // A new Account is named after its kind (a bank, after the one picked below it); a name you typed stays.
    const filledIn = BANKS.includes(name) || Object.values(ACCOUNT_KINDS).some((x) => x.label === name);
    if (!id && (name === '' || filledIn)) setName(k === 'bank' ? '' : ACCOUNT_KINDS[k].label);
  }

  // Typing "gcash" picks GCash; a chip tapped after that still wins.
  function rename(text: string) {
    setName(text);
    const known = kindOf(text);
    if (known) setKind(known);
  }

  const run = useSingleFlight();

  async function save() {
    if (!kind) return setError('Pick a kind.');
    if (name.trim() === '') return setError('Enter a name.');
    const balance = parseAmount(balanceText, { allowZero: true });
    if (!balance.ok) return setError(balance.error);
    const account = { name: tidyName(name), kind, startingBalance: balance.centavos, inDaily };
    await run(async () => {
      try {
        await (id ? updateAccount(db, { id, ...account }) : addAccount(db, account));
        router.back();
      } catch (e) {
        setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
        return false;
      }
    }, true);
  }

  return (
    <Screen header={{ crumb: id ? 'KEPLER / EDIT ACCOUNT' : 'KEPLER / NEW ACCOUNT', back: true }}>
      <Surface style={styles.form}>
        <View style={styles.field}>
          <Label>Kind</Label>
          <Chips>
            {(Object.keys(ACCOUNT_KINDS) as AccountKind[]).map((k) => (
              <Chip key={k} label={ACCOUNT_KINDS[k].label} selected={kind === k} onPress={() => pickKind(k)} />
            ))}
          </Chips>
        </View>

        {!id && kind === 'bank' && (
          <View style={styles.field}>
            <Label>Bank</Label>
            <Chips>
              {BANKS.map((b) => (
                <Chip key={b} label={b} selected={name === b} onPress={() => setName(b)} />
              ))}
            </Chips>
          </View>
        )}

        <View style={styles.field}>
          <Label>Name</Label>
          <Input value={name} onChangeText={rename} placeholder="e.g. BPI Savings" autoCapitalize="words" accessibilityLabel="Name" />
        </View>

        <View style={styles.field}>
          <Label>Starting balance (₱)</Label>
          <Input value={balanceText} onChangeText={setBalanceText} keyboardType="decimal-pad" selectTextOnFocus accessibilityLabel="Starting balance in pesos" />
          <Text style={t.type.bodySmall}>
            {id
              ? "What it held when you first added it. If today's balance is off, log the difference as Untracked instead."
              : "What the Account holds today. It doesn't count as Income."}
          </Text>
        </View>

        <View style={styles.field}>
          <Label>This Account is for</Label>
          <Chips>
            <Chip label="Spending" selected={inDaily === 1} onPress={() => setInDaily(1)} />
            <Chip label="Savings" selected={inDaily === 0} onPress={() => setInDaily(0)} />
          </Chips>
          <Text style={t.type.bodySmall}>Safe to spend counts only Spending Accounts. Savings can hold a goal.</Text>
        </View>

        {error && <Text style={[t.type.body, styles.error]}>{text(error)}</Text>}
      </Surface>

      <Pill label="Save" onPress={save} arrow />
      {removable && <Pill label={removable.action === 'archive' ? 'Archive' : 'Delete'} onPress={confirmRemove} variant="outline" />}
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  form: { gap: 14 },
  field: { gap: 8 },
  error: { color: t.colors.danger },
});
