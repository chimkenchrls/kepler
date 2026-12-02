import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '../../components/Screen';
import { Tile } from '../../components/ui';
import { loadAlerts } from '../../db/alerts';
import type { Alert } from '../../rules/alerts';
import { colors, type } from '../../theme';

/** Live alerts: each opens the screen that fixes it, and goes away once it's fixed. */
export default function AlertsScreen() {
  const db = useSQLiteContext();
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  useFocusEffect(useCallback(() => void loadAlerts(db).then(setAlerts), [db]));

  if (!alerts) return null;
  return (
    <Screen header={{ title: 'Alerts', back: 'BACK' }}>
      {alerts.length === 0 && <Text style={type.body}>Nothing needs you right now.</Text>}
      {alerts.map((a) => (
        <Tile
          key={a.key}
          // More's screens need the More list under them, so Back lands there.
          onPress={() => (typeof a.href === 'string' && a.href.startsWith('/more/') ? router.navigate(a.href, { withAnchor: true }) : router.navigate(a.href))}
          accessibilityLabel={a.text}
        >
          <View style={styles.row}>
            <Text style={[type.body, styles.text]}>{a.text}</Text>
            <MaterialIcons name="chevron-right" size={22} color={colors.muted} />
          </View>
        </Tile>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1 },
});
