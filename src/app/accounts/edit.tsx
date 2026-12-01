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
import { formatAmount, parseAmount } from '../../rules/money';
import { colors, type as text } from '../../theme';

/** Adds an Account, or edits one when opened with ?id=… */
export default function AccountForm() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<AccountKind>('cash');
  const [balanceText, setBalanceText] = useState('0');
  const [inDaily, setInDaily] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [removable, setRemovable] = useState<ReturnType<typeof removal> | null>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!id) return;
    listAccounts(db).then((rows) => {
      const a = rows.find((r) => r.id === id);
      if (!a) return;
      setName(a.name);
      setKind(a.kind);
      setBalanceText(formatAmount(a.startingBalance).slice(1)); // drop the ₱; the rest parses back
      setInDaily(a.inDaily);
      setActive(!a.archived);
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

  async function save() {
    if (name.trim() === '') return setError('Enter a name.');
    const balance = parseAmount(balanceText, { allowZero: true });
    if (!balance.ok) return setError(balance.error);
    const account = { name: name.trim(), kind, startingBalance: balance.centavos, inDaily };
    try {
      await (id ? updateAccount(db, { id, ...account }) : addAccount(db, account));
      router.back();
    } catch (e) {
      setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return (
    <Screen header={{ crumb: 'KEPLER / ACCOUNTS', title: id ? 'Edit Account' : 'New Account', back: true }}>
      <Surface style={styles.form}>
        <View style={styles.field}>
          <Label index={1}>Name</Label>
          <Input value={name} onChangeText={setName} placeholder="e.g. BPI Savings" autoFocus={!id} accessibilityLabel="Name" />
        </View>

        <View style={styles.field}>
          <Label index={2}>Kind</Label>
          <Chips>
            {(Object.keys(ACCOUNT_KINDS) as AccountKind[]).map((k) => (
              <Chip key={k} label={ACCOUNT_KINDS[k].label} selected={kind === k} onPress={() => setKind(k)} />
            ))}
          </Chips>
        </View>

        <View style={styles.field}>
          <Label index={3}>Starting balance (₱)</Label>
          <Input value={balanceText} onChangeText={setBalanceText} keyboardType="decimal-pad" selectTextOnFocus accessibilityLabel="Starting balance in pesos" />
          <Text style={text.bodySmall}>What the Account holds today. It doesn&apos;t count as Income.</Text>
        </View>

        <View style={styles.field}>
          <Label index={4}>Counts toward today&apos;s number</Label>
          <Chips>
            <Chip label="Yes" selected={inDaily === 1} onPress={() => setInDaily(1)} />
            <Chip label="No" selected={inDaily === 0} onPress={() => setInDaily(0)} />
          </Chips>
          <Text style={text.bodySmall}>Say No for money you don&apos;t spend day to day, like savings.</Text>
        </View>

        {error && <Text style={[text.body, styles.error]}>{error}</Text>}
      </Surface>

      <Pill label="Save" onPress={save} arrow />
      {id && active && <Pill label="Count this Account" onPress={() => router.push({ pathname: '/count', params: { accountId: id } })} variant="outline" />}
      {removable && <Pill label={removable.action === 'archive' ? 'Archive' : 'Delete'} onPress={confirmRemove} variant="outline" />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 14 },
  field: { gap: 8 },
  error: { color: colors.danger },
});
