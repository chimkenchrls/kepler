import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, ToastAndroid, View } from 'react-native';

import { ACCOUNT_KINDS } from '../../components/accountKinds';
import { Chip, Chips } from '../../components/Chip';
import { type AccountKind, addAccount, archiveAccount, deleteAccount, listAccounts, updateAccount } from '../../db/accounts';
import { currentBalance } from '../../rules/balance';
import { removal } from '../../rules/lifecycle';
import { formatAmount, parseAmount } from '../../rules/money';

/** Adds an Account, or edits one when opened with ?id=… */
export default function AccountForm() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<AccountKind>('cash');
  const [balanceText, setBalanceText] = useState('0');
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
    const account = { name: name.trim(), kind, startingBalance: balance.centavos };
    try {
      await (id ? updateAccount(db, { id, ...account }) : addAccount(db, account));
      router.back();
    } catch (e) {
      setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: id ? 'Edit Account' : 'New Account' }} />

      <Text style={styles.label}>Name</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. BPI Savings" autoFocus={!id} />

      <Text style={styles.label}>Kind</Text>
      <Chips>
        {(Object.keys(ACCOUNT_KINDS) as AccountKind[]).map((k) => (
          <Chip key={k} label={ACCOUNT_KINDS[k].label} selected={kind === k} onPress={() => setKind(k)} />
        ))}
      </Chips>

      <Text style={styles.label}>Starting balance (₱)</Text>
      <TextInput style={styles.input} value={balanceText} onChangeText={setBalanceText} keyboardType="decimal-pad" selectTextOnFocus />
      <Text style={styles.hint}>What the Account holds today. It doesn&apos;t count as Income.</Text>

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable style={styles.save} onPress={save} accessibilityRole="button">
        <Text style={styles.saveText}>Save</Text>
      </Pressable>

      {removable && (
        <Pressable style={styles.remove} onPress={confirmRemove} accessibilityRole="button">
          <Text style={styles.removeText}>{removable.action === 'archive' ? 'Archive' : 'Delete'}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 8 },
  label: { fontSize: 14, marginTop: 8 },
  input: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 12, fontSize: 16 },
  hint: { fontSize: 13, opacity: 0.6 },
  error: { color: '#c62828', marginTop: 8 },
  save: { marginTop: 16, backgroundColor: '#1565c0', borderRadius: 8, padding: 14, alignItems: 'center' },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  remove: { borderWidth: 1, borderColor: '#c62828', borderRadius: 8, padding: 14, alignItems: 'center' },
  removeText: { color: '#c62828', fontSize: 16, fontWeight: '600' },
});
