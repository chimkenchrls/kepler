import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { categoryLimits } from '../../db/budget';
import { type Category, type CategoryType, listCategories, swapCategories, unarchiveCategory } from '../../db/categories';
import { monthOf, today } from '../../rules/dates';
import { formatAmount } from '../../rules/money';

const LISTS: [CategoryType, string][] = [['expense', 'Expense'], ['income', 'Income']];

export default function CategoriesScreen() {
  const db = useSQLiteContext();
  const [lists, setLists] = useState<Record<CategoryType, Category[]>>({ expense: [], income: [] });
  const [limits, setLimits] = useState<Map<string, number>>(new Map());
  const [showArchived, setShowArchived] = useState<Record<CategoryType, boolean>>({ expense: false, income: false });

  const load = useCallback(async () => {
    const [expense, income, limits] = await Promise.all([listCategories(db, 'expense'), listCategories(db, 'income'), categoryLimits(db, monthOf(today()))]);
    setLists({ expense, income });
    setLimits(new Map(limits.map((l) => [l.categoryId, l.limit])));
  }, [db]);

  // Reload every time the screen comes back into view, e.g. after saving the form.
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function move(list: Category[], from: number, to: number) {
    await swapCategories(db, list[from], list[to]);
    await load();
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {LISTS.map(([type, title]) => {
        const archived = lists[type].filter((c) => c.archived);
        return (
        <View key={type}>
          <Text style={styles.heading}>{title}</Text>
          {lists[type].filter((c) => !c.archived).map((c, i, list) => (
            <View key={c.id} style={styles.row}>
              <Pressable
                style={styles.rowText}
                onPress={() => router.push({ pathname: '/categories/edit', params: { id: c.id, type } })}
                accessibilityRole="button"
              >
                <Text style={styles.name}>{c.name}</Text>
                {c.builtIn === 1 && <Text style={styles.builtIn}>Built-in</Text>}
                {limits.has(c.id) && <Text style={styles.limit}>{formatAmount(limits.get(c.id)!)}</Text>}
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

          {archived.length > 0 && (
            <Pressable
              style={styles.archivedToggle}
              onPress={() => setShowArchived((s) => ({ ...s, [type]: !s[type] }))}
              accessibilityRole="button"
              accessibilityState={{ expanded: showArchived[type] }}
            >
              <MaterialIcons name={showArchived[type] ? 'expand-less' : 'expand-more'} size={22} />
              <Text style={styles.archivedTitle}>Archived ({archived.length})</Text>
            </Pressable>
          )}
          {showArchived[type] &&
            archived.map((c) => (
              <View key={c.id} style={styles.row}>
                <Text style={[styles.name, styles.rowText, styles.disabled]}>{c.name}</Text>
                <Pressable onPress={() => unarchiveCategory(db, c.id).then(load)} accessibilityRole="button" accessibilityLabel={`Unarchive ${c.name}`} hitSlop={8}>
                  <Text style={styles.addText}>Unarchive</Text>
                </Pressable>
              </View>
            ))}
        </View>
        );
      })}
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
  limit: { marginLeft: 'auto', fontSize: 14, opacity: 0.6 },
  arrow: { padding: 10 },
  disabled: { opacity: 0.2 },
  addButton: { paddingVertical: 12 },
  addText: { fontSize: 16, color: '#1565c0' },
  archivedToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 12 },
  archivedTitle: { fontSize: 14, fontWeight: '600', opacity: 0.6 },
});
