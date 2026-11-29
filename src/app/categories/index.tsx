import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { type Category, type CategoryType, listCategories, swapCategories } from '../../db/categories';

const LISTS: [CategoryType, string][] = [['expense', 'Expense'], ['income', 'Income']];

export default function CategoriesScreen() {
  const db = useSQLiteContext();
  const [lists, setLists] = useState<Record<CategoryType, Category[]>>({ expense: [], income: [] });

  const load = useCallback(async () => {
    const [expense, income] = await Promise.all([listCategories(db, 'expense'), listCategories(db, 'income')]);
    setLists({ expense, income });
  }, [db]);

  // Reload every time the screen comes back into view, e.g. after saving the form.
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function move(list: Category[], from: number, to: number) {
    await swapCategories(db, list[from], list[to]);
    await load();
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {LISTS.map(([type, title]) => (
        <View key={type}>
          <Text style={styles.heading}>{title}</Text>
          {lists[type].map((c, i, list) => (
            <View key={c.id} style={styles.row}>
              <Pressable
                style={styles.rowText}
                onPress={() => router.push({ pathname: '/categories/edit', params: { id: c.id } })}
                accessibilityRole="button"
              >
                <Text style={styles.name}>{c.name}</Text>
                {c.builtIn === 1 && <Text style={styles.builtIn}>Built-in</Text>}
              </Pressable>
              <Pressable
                onPress={() => move(list, i, i - 1)}
                disabled={i === 0}
                style={[styles.arrow, i === 0 && styles.disabled]}
                accessibilityRole="button"
                accessibilityLabel={`Move ${c.name} up`}
              >
                <MaterialIcons name="arrow-upward" size={22} />
              </Pressable>
              <Pressable
                onPress={() => move(list, i, i + 1)}
                disabled={i === list.length - 1}
                style={[styles.arrow, i === list.length - 1 && styles.disabled]}
                accessibilityRole="button"
                accessibilityLabel={`Move ${c.name} down`}
              >
                <MaterialIcons name="arrow-downward" size={22} />
              </Pressable>
            </View>
          ))}
          <Pressable
            style={styles.addButton}
            onPress={() => router.push({ pathname: '/categories/edit', params: { type } })}
            accessibilityRole="button"
          >
            <Text style={styles.addText}>+ Add an {title} Category</Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16 },
  heading: { fontSize: 14, fontWeight: '600', opacity: 0.6, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
  name: { fontSize: 16 },
  builtIn: { fontSize: 12, opacity: 0.6, borderWidth: 1, borderColor: '#999', borderRadius: 4, paddingHorizontal: 6 },
  arrow: { padding: 10 },
  disabled: { opacity: 0.2 },
  addButton: { paddingVertical: 12 },
  addText: { fontSize: 16, color: '#1565c0' },
});
