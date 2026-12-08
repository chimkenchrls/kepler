import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, ToastAndroid, View } from 'react-native';

import { CategoryIcon } from '../../components/CategoryIcon';
import { Screen } from '../../components/Screen';
import { Input, Label, Pill, Surface, PRESSED } from '../../components/ui';
import { addCategory, archiveCategory, type CategoryType, deleteCategory, listCategories, updateCategory } from '../../db/categories';
import { ICON_KEYS, iconKey } from '../../rules/icons';
import { removal } from '../../rules/lifecycle';
import { tidyName } from '../../rules/names';
import { radii, type Theme } from '../../theme';
import { useAmounts, useStyles, useTheme } from '../../prefs';
import { useSingleFlight } from '../../useSingleFlight';

/** Adds a Category to the ?type=… list, or renames, re-icons, archives or deletes the ?id=… one in it. */
export default function CategoryForm() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { text } = useAmounts();
  const db = useSQLiteContext();
  const { id, type } = useLocalSearchParams<{ id?: string; type?: CategoryType }>();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string | null>(null); // a new Category starts with the dot
  const [error, setError] = useState<string | null>(null);
  const [removable, setRemovable] = useState<ReturnType<typeof removal> | null>(null);

  useEffect(() => {
    if (!id) return;
    listCategories(db, type === 'income' ? 'income' : 'expense').then((list) => {
      const c = list.find((r) => r.id === id);
      if (!c) return;
      setName(c.name);
      setIcon(c.icon);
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

  const run = useSingleFlight();

  async function save() {
    if (name.trim() === '') return setError('Enter a name.');
    await run(async () => {
      try {
        await (id ? updateCategory(db, id, tidyName(name), icon) : addCategory(db, type === 'income' ? 'income' : 'expense', tidyName(name), icon));
        router.back();
      } catch (e) {
        setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
        return false;
      }
    }, true);
  }

  const crumb = `KEPLER / ${id ? 'EDIT CATEGORY' : type === 'income' ? 'NEW INCOME CATEGORY' : 'NEW EXPENSE CATEGORY'}`;

  return (
    <Screen header={{ crumb, back: true }}>
      <Surface style={styles.preview}>
        <View style={styles.previewIcon}>
          <CategoryIcon icon={icon} size={26} color={t.colors.bg} />
        </View>
        <Input style={styles.name} value={name} onChangeText={setName} placeholder="e.g. Ulam" autoCapitalize="words" autoFocus accessibilityLabel="Name" />
      </Surface>
      {!id && <Text style={[t.type.bodySmall, styles.note]}>New Categories start with the dot. Pick an icon if you like.</Text>}

      <Surface style={styles.card}>
        <Label>Icon</Label>
        <View style={styles.grid} accessibilityRole="radiogroup">
          {ICON_KEYS.map((key) => {
            const selected = iconKey(icon) === key;
            return (
              <View key={key} style={styles.cell}>
                <Pressable
                  // Tapping the picked icon again goes back to the dot.
                  onPress={() => setIcon(selected ? null : key)}
                  style={({ pressed }) => [styles.iconTile, selected && styles.iconTileOn, pressed && PRESSED]}
                  accessibilityRole="radio"
                  accessibilityLabel={key}
                  accessibilityState={{ selected }}
                >
                  <CategoryIcon icon={key} size={22} color={selected ? t.colors.bg : t.colors.muted} />
                </Pressable>
              </View>
            );
          })}
        </View>
      </Surface>

      {error && <Text style={[t.type.body, styles.error]}>{text(error)}</Text>}

      <Pill label="Save" onPress={save} arrow />
      {removable && <Pill label={removable.action === 'archive' ? 'Archive' : 'Delete'} onPress={confirmRemove} variant="outline" />}
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  preview: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  previewIcon: { width: 56, height: 56, borderRadius: radii.small, backgroundColor: t.colors.text, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1 },
  note: { paddingHorizontal: 4 },
  card: { gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  cell: { width: `${100 / 6}%`, padding: 3 },
  iconTile: { aspectRatio: 1, borderRadius: radii.small, backgroundColor: t.colors.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line, alignItems: 'center', justifyContent: 'center' },
  iconTileOn: { backgroundColor: t.colors.text, borderColor: t.colors.text },
  error: { color: t.colors.danger, paddingHorizontal: 4 },
});
