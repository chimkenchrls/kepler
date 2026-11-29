import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { addCategory, type CategoryType, getCategory, renameCategory } from '../../db/categories';

/** Adds a Category to the ?type=… list, or renames one when opened with ?id=… */
export default function CategoryForm() {
  const db = useSQLiteContext();
  const { id, type } = useLocalSearchParams<{ id?: string; type?: CategoryType }>();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    getCategory(db, id).then((c) => c && setName(c.name));
  }, [db, id]);

  async function save() {
    if (name.trim() === '') return setError('Enter a name.');
    try {
      await (id ? renameCategory(db, id, name.trim()) : addCategory(db, type === 'income' ? 'income' : 'expense', name.trim()));
      router.back();
    } catch (e) {
      setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  const title = id ? 'Rename Category' : type === 'income' ? 'New Income Category' : 'New Expense Category';

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title }} />

      <Text style={styles.label}>Name</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Ulam" autoFocus />

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable style={styles.save} onPress={save} accessibilityRole="button">
        <Text style={styles.saveText}>Save</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 8 },
  label: { fontSize: 14, marginTop: 8 },
  input: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 12, fontSize: 16 },
  error: { color: '#c62828', marginTop: 8 },
  save: { marginTop: 16, backgroundColor: '#1565c0', borderRadius: 8, padding: 14, alignItems: 'center' },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
