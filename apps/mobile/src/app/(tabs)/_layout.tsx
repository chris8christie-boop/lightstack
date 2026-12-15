import { Tabs } from 'expo-router/js-tabs';

import { AppTabBar } from '@/components/chrome';
import { ZoomLayer } from '@/features/feed/ZoomLayer';
import { KeepOffer } from '@/features/join/KeepAccountSheet';
import { SheetHost } from '@/features/sheets/SheetHost';
import { useLayout, useTheme } from '@/theme/theme';

export default function TabsLayout() {
  const { wide } = useLayout();
  const { c } = useTheme();
  return (
    <SheetHost>
      <KeepOffer />
      <ZoomLayer>
    <Tabs
      backBehavior="history"
      tabBar={props => <AppTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarPosition: wide ? 'left' : 'bottom',
        sceneStyle: { backgroundColor: c.bg },
        animation: 'none',
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="search" options={{ title: 'Search' }} />
      <Tabs.Screen name="photographers" options={{ title: 'Photographers' }} />
      <Tabs.Screen name="monographs" options={{ title: 'Monographs' }} />
      <Tabs.Screen name="activity" options={{ title: 'Activity' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      <Tabs.Screen name="u/[handle]" options={{ title: 'Profile' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
      </ZoomLayer>
    </SheetHost>
  );
}
