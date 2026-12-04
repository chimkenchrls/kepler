import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CategoryIcon } from '../../../components/CategoryIcon';
import { Screen } from '../../../components/Screen';
import { Label, Pill, Surface } from '../../../components/ui';
import { categoryLimits } from '../../../db/budget';
import { type Category, type CategoryType, listCategories, swapCategories, unarchiveCategory } from '../../../db/categories';
import { monthOf, today } from '../../../rules/dates';
import { formatAmount } from '../../../rules/money';
import { fonts, radii, type Theme } from '../../../theme';
import { useStyles, useTheme } from '../../../prefs';

const LISTS: [CategoryType, string][] = [['expense', 'Expense'], ['income', 'Income']];

export default function CategoriesScreen() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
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
    <Screen header={{ title: 'Categories', back: 'MORE' }}>
      {LISTS.map(([type, title], n) => {
        const active = lists[type].filter((c) => !c.archived);
        const archived = lists[type].filter((c) => c.archived);
        return (
          <View key={type} style={styles.section}>
            <Label index={n + 1}>{title}</Label>
            <Surface style={styles.list}>
              {active.map((c, i, list) => (
                <View key={c.id} style={[styles.row, i > 0 && styles.divider]}>
                  <Pressable
                    style={styles.rowMain}
                    onPress={() => router.push({ pathname: '/categories/edit', params: { id: c.id, type } })}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${c.name}`}
                  >
                    <View style={styles.iconDisc}>
                      <CategoryIcon icon={c.icon} size={18} />
                    </View>
                    <Text style={[t.type.body, styles.name]} numberOfLines={1}>{c.name}</Text>
                    {c.builtIn === 1 && <Text style={styles.tag}>BUILT-IN</Text>}
                    {limits.has(c.id) && <Text style={styles.limit}>{formatAmount(limits.get(c.id)!)}</Text>}
                  </Pressable>
                  <Pressable
                    onPress={() => move(list, i, i - 1)}
                    disabled={i === 0}
                    style={[styles.arrow, i === 0 && styles.off]}
                    accessibilityRole="button"
                    accessibilityLabel={`Move ${c.name} up`}
                  >
                    <ChevronUp size={20} color={t.colors.muted} />
                  </Pressable>
                  <Pressable
                    onPress={() => move(list, i, i + 1)}
                    disabled={i === list.length - 1}
                    style={[styles.arrow, i === list.length - 1 && styles.off]}
                    accessibilityRole="button"
                    accessibilityLabel={`Move ${c.name} down`}
                  >
                    <ChevronDown size={20} color={t.colors.muted} />
                  </Pressable>
                </View>
              ))}
            </Surface>
            <Pill label={`Add an ${title} Category`} variant="outline" onPress={() => router.push({ pathname: '/categories/edit', params: { type } })} />

            {archived.length > 0 && (
              <Pressable
                style={styles.archivedToggle}
                onPress={() => setShowArchived((s) => ({ ...s, [type]: !s[type] }))}
                accessibilityRole="button"
                accessibilityState={{ expanded: showArchived[type] }}
              >
                {showArchived[type] ? <ChevronUp size={18} color={t.colors.muted} /> : <ChevronDown size={18} color={t.colors.muted} />}
                <Text style={t.type.label}>Archived ({archived.length})</Text>
              </Pressable>
            )}
            {showArchived[type] && (
              <Surface style={styles.list}>
                {archived.map((c, i) => (
                  <View key={c.id} style={[styles.row, i > 0 && styles.divider]}>
                    <View style={[styles.rowMain, styles.off]}>
                      <View style={styles.iconDisc}>
                        <CategoryIcon icon={c.icon} size={18} />
                      </View>
                      <Text style={[t.type.body, styles.name]} numberOfLines={1}>{c.name}</Text>
                    </View>
                    <Pressable onPress={() => unarchiveCategory(db, c.id).then(load)} accessibilityRole="button" accessibilityLabel={`Unarchive ${c.name}`} hitSlop={8}>
                      <Text style={styles.link}>Unarchive</Text>
                    </Pressable>
                  </View>
                ))}
              </Surface>
            )}
          </View>
        );
      })}
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  section: { gap: 10, marginBottom: 12 },
  list: { paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center' },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.line },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  iconDisc: { width: 36, height: 36, borderRadius: radii.pill, backgroundColor: t.colors.raised, alignItems: 'center', justifyContent: 'center' },
  name: { flexShrink: 1 },
  tag: { ...t.type.label, fontSize: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.lineStrong, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  limit: { ...t.type.mono, marginLeft: 'auto', color: t.colors.muted },
  arrow: { padding: 8 },
  off: { opacity: 0.3 },
  archivedToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  link: { fontFamily: fonts.medium, fontSize: 15, color: t.colors.text, paddingLeft: 12 },
});
