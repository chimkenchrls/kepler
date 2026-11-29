import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { ChartPie, Ellipsis, House, List, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';

import { TabBar, TabBarContext, type Target, useTabBarRoom } from '../../components/TabBar';

export default function TabLayout() {
  const space = useTabBarRoom();
  // The focused tab's Screen hands over its BlurTargetView, so the bar blurs whatever is behind it.
  const [target, setBlurTarget] = useState<Target | null>(null);
  const shared = useMemo(() => ({ space, setBlurTarget }), [space]);

  return (
    <TabBarContext.Provider value={shared}>
      {/* firstRoute: Android back from any tab goes to Home, and from Home leaves the app */}
      <Tabs backBehavior="firstRoute" tabBar={(props) => <TabBar {...props} target={target} />}>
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
        <Tabs.Screen
          name="more"
          options={{
            title: 'More',
            headerShown: false, // Screen draws its own glass header
            tabBarIcon: ({ color, size }) => <Ellipsis color={color} size={size} />,
          }}
        />
      </Tabs>
    </TabBarContext.Provider>
  );
}
