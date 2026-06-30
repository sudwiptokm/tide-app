import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { router } from 'expo-router';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@clerk/clerk-expo';
import { useMutation } from 'convex/react';
import { Activity, BarChart2, Home, Plus, User } from 'lucide-react-native';

import { api } from '@/lib/api';
import { AppText } from '@/components/ui/Text';
import { useColors, useTheme } from '@/theme/ThemeProvider';

const TABS = [
  { name: 'index', label: 'Home', icon: Home },
  { name: 'activity', label: 'Activity', icon: Activity },
  { name: 'insights', label: 'Insights', icon: BarChart2 },
  { name: 'profile', label: 'Profile', icon: User },
] as const;

export default function TabsLayout() {
  const { isLoaded, isSignedIn } = useAuth();
  const storeUser = useMutation(api.users.store);

  useEffect(() => {
    if (isSignedIn) storeUser().catch(() => {});
  }, [isSignedIn]);

  if (!isLoaded) return null;
  if (!isSignedIn) return <Redirect href="/(auth)/login" />;

  return (
    <Tabs tabBar={(props) => <TideTabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="activity" />
      <Tabs.Screen name="insights" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

function TideTabBar({ state, navigation }: any) {
  const colors = useColors();
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();

  // split tabs around the center FAB: Home, Activity | [+] | Insights, Profile
  const left = TABS.slice(0, 2);
  const right = TABS.slice(2);

  // Hug the bottom: clamp the home-indicator safe-area so the bar doesn't leave
  // a tall empty band below the labels on notched devices.
  const bottomPad = Math.min(insets.bottom, 12);
  const barContent = 56;

  const renderTab = (tab: (typeof TABS)[number]) => {
    const routeIndex = state.routes.findIndex((r: any) => r.name === tab.name);
    const focused = state.index === routeIndex;
    const Icon = tab.icon;
    return (
      <Pressable
        key={tab.name}
        onPress={() => navigation.navigate(tab.name)}
        style={{ flex: 1, alignItems: 'center', gap: 3 }}
      >
        <Icon size={19} color={focused ? colors.ink : colors.dim} strokeWidth={focused ? 2.2 : 1.8} />
        <AppText variant="nav" weight={focused ? 600 : 500} style={{ color: focused ? colors.ink : colors.dim }}>
          {tab.label}
        </AppText>
      </Pressable>
    );
  };

  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
      <View
        style={{
          position: 'absolute',
          bottom: barContent + bottomPad - 30,
          alignSelf: 'center',
          zIndex: 2,
        }}
      >
        <Pressable
          onPress={() => router.push('/add')}
          style={({ pressed }) => ({
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: colors.terracotta,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: colors.terracotta,
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.4,
            shadowRadius: 14,
            elevation: 8,
            opacity: pressed ? 0.9 : 1,
          })}
        >
          <Plus size={26} color="#FBF7F0" strokeWidth={2.4} />
        </Pressable>
      </View>

      <BlurView
        intensity={isDark ? 40 : 60}
        tint={isDark ? 'dark' : 'light'}
        style={{
          flexDirection: 'row',
          height: barContent + bottomPad,
          paddingBottom: bottomPad,
          backgroundColor: colors.tabBar,
          borderTopWidth: 1,
          borderTopColor: colors.hairline,
          alignItems: 'center',
        }}
      >
        {left.map(renderTab)}
        <View style={{ width: 64 }} />
        {right.map(renderTab)}
      </BlurView>
    </View>
  );
}
