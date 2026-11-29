import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ACCOUNT_KINDS } from '../../components/accountKinds';
import { listAccounts, unarchiveAccount } from '../../db/accounts';
import { currentBalance } from '../../rules/balance';
import { formatAmount } from '../../rules/money';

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
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.totalBox}>
        <Text style={styles.totalLabel}>Total</Text>
        <Text style={[styles.total, total < 0 && styles.negative]}>{formatAmount(total)}</Text>
      </View>

      {accounts.map((a) => (
        <Pressable
          key={a.id}
          style={styles.row}
          onPress={() => router.push({ pathname: '/accounts/edit', params: { id: a.id } })}
          accessibilityRole="button"
        >
          <MaterialIcons name={ACCOUNT_KINDS[a.kind].icon} size={24} />
          <View style={styles.rowText}>
            <Text style={styles.name}>{a.name}</Text>
            <Text style={styles.kind}>{ACCOUNT_KINDS[a.kind].label}</Text>
          </View>
          <Text style={[styles.amount, currentBalance(a) < 0 && styles.negative]}>{formatAmount(currentBalance(a))}</Text>
        </Pressable>
      ))}

      <Pressable style={styles.addButton} onPress={() => router.push('/accounts/edit')} accessibilityRole="button">
        <Text style={styles.addText}>+ Add an Account</Text>
      </Pressable>

      {archived.length > 0 && (
        <Pressable style={styles.archivedToggle} onPress={() => setShowArchived((s) => !s)} accessibilityRole="button" accessibilityState={{ expanded: showArchived }}>
          <MaterialIcons name={showArchived ? 'expand-less' : 'expand-more'} size={22} />
          <Text style={styles.archivedTitle}>Archived ({archived.length})</Text>
        </Pressable>
      )}
      {showArchived &&
        archived.map((a) => (
          <View key={a.id} style={styles.row}>
            <MaterialIcons name={ACCOUNT_KINDS[a.kind].icon} size={24} style={styles.faded} />
            <Text style={[styles.name, styles.rowText, styles.faded]}>{a.name}</Text>
            <Pressable onPress={() => unarchiveAccount(db, a.id).then(load)} accessibilityRole="button" accessibilityLabel={`Unarchive ${a.name}`} hitSlop={8}>
              <Text style={styles.addText}>Unarchive</Text>
            </Pressable>
          </View>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 8 },
  totalBox: { paddingVertical: 12 },
  totalLabel: { fontSize: 14 },
  total: { fontSize: 28, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowText: { flex: 1 },
  name: { fontSize: 16 },
  kind: { fontSize: 13, opacity: 0.6 },
  amount: { fontSize: 16 },
  negative: { color: '#c62828' },
  addButton: { paddingVertical: 16 },
  addText: { fontSize: 16, color: '#1565c0' },
  archivedToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 12 },
  archivedTitle: { fontSize: 14, fontWeight: '600', opacity: 0.6 },
  faded: { opacity: 0.5 },
});
