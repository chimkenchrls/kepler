import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { ChartPie, House, List, Plus, Wallet } from 'lucide-react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { TabBar, TabBarContext, useTabBarRoom } from '../../components/TabBar';
import { Tour } from '../../components/Tour';
import { needsSetup } from '../../db/setup';
import { useNotifications } from '../../notifications/useNotifications';

export default function TabLayout() {
  const space = useTabBarRoom();
  // Here, not the root layout: the root renders null until fonts load, and a tap must push onto a navigator with Home under it.
  useNotifications();
  // First open on a fresh install: the setup goes over Home, so finishing it lands there.
  const db = useSQLiteContext();
  useEffect(() => {
    needsSetup(db).then((yes) => yes && router.push('/setup')).catch(() => {}); // a failed check just skips the setup
  }, [db]);
  const [touring, setTouring] = useState(false);
  const endTour = useCallback(() => setTouring(false), []);
  const shared = useMemo(() => ({ space, touring, setTouring }), [space, touring]);

  return (
    <TabBarContext.Provider value={shared}>
      {/* Hidden from TalkBack while Orbi's tour lies over it. collapsable: without it Android could drop and re-add this View, moving every screen. */}
      <View style={styles.tabs} collapsable={false} importantForAccessibility={touring ? 'no-hide-descendants' : 'auto'}>
        {/* firstRoute: Android back from any tab goes to Home, and from Home leaves the app */}
        <Tabs backBehavior="firstRoute" tabBar={(props) => <TabBar {...props} />}>
          <Tabs.Screen name="index" options={{ title: 'Home', headerShown: false, tabBarIcon: ({ color, size }) => <House color={color} size={size} /> }} />
          <Tabs.Screen name="entries" options={{ title: 'Entries', headerShown: false, tabBarIcon: ({ color, size }) => <List color={color} size={size} /> }} />
          <Tabs.Screen
            name="add"
            options={{ title: 'Add entry', tabBarIcon: ({ color, size }) => <Plus color={color} size={size} /> }}
            // + is not a real tab: it opens the full-screen add form on top of the tabs
            listeners={{
              tabPress: (e) => {
                e.preventDefault();
                router.push('/entry');
              },
            }}
          />
          <Tabs.Screen name="budget" options={{ title: 'Budget', headerShown: false, tabBarIcon: ({ color, size }) => <ChartPie color={color} size={size} /> }} />
          <Tabs.Screen name="accounts" options={{ title: 'Accounts', headerShown: false, tabBarIcon: ({ color, size }) => <Wallet color={color} size={size} /> }} />
        </Tabs>
      </View>
      {touring && <Tour onEnd={endTour} />}
    </TabBarContext.Provider>
  );
}

const styles = StyleSheet.create({
  tabs: { flex: 1 },
});
