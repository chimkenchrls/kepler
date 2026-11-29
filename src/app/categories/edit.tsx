import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, ToastAndroid, View } from 'react-native';

import { addCategory, archiveCategory, type CategoryType, deleteCategory, listCategories, renameCategory } from '../../db/categories';
import { removal } from '../../rules/lifecycle';

/** Adds a Category to the ?type=… list, or renames, archives or deletes the ?id=… one in it. */
export default function CategoryForm() {
  const db = useSQLiteContext();
  const { id, type } = useLocalSearchParams<{ id?: string; type?: CategoryType }>();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [removable, setRemovable] = useState<ReturnType<typeof removal> | null>(null);

  useEffect(() => {
    if (!id) return;
    listCategories(db, type === 'income' ? 'income' : 'expense').then((list) => {
      const c = list.find((r) => r.id === id);
      if (!c) return;
      setName(c.name);
      const activeInList = list.filter((r) => !r.archived).length;
      setRemovable(removal({ name: c.name, entries: c.entries, builtIn: c.builtIn === 1, activeInList }));
    });
  }, [db, id, type]);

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
              await (archive ? archiveCategory(db, id) : deleteCategory(db, id));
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
    try {
      await (id ? renameCategory(db, id, name.trim()) : addCategory(db, type === 'income' ? 'income' : 'expense', name.trim()));
      router.back();
    } catch (e) {
      setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  const title = id ? 'Edit Category' : type === 'income' ? 'New Income Category' : 'New Expense Category';

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title }} />

      <Text style={styles.label}>Name</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Ulam" autoFocus />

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
  error: { color: '#c62828', marginTop: 8 },
  save: { marginTop: 16, backgroundColor: '#1565c0', borderRadius: 8, padding: 14, alignItems: 'center' },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  remove: { borderWidth: 1, borderColor: '#c62828', borderRadius: 8, padding: 14, alignItems: 'center' },
  removeText: { color: '#c62828', fontSize: 16, fontWeight: '600' },
});
