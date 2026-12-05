import { Redirect, Tabs } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTabsState } from '../../components/tabBadges';
import { colors, isLight, themed } from '../../components/theme';
import { haptics } from '../../lib/haptics';
import { track, type EventName } from '../../lib/analytics';
import { useTourTarget } from '../../components/tour/targets';
import { TourHost } from '../../components/tour/TourHost';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const TABS: Record<string, { label: string; icon: IconName; iconOn: IconName }> = {
  home: { label: 'Home', icon: 'home-outline', iconOn: 'home' },
  checks: { label: 'Checks', icon: 'camera-outline', iconOn: 'camera' },
  leaderboard: { label: 'Ranks', icon: 'trophy-outline', iconOn: 'trophy' },
  pay: { label: 'Pay', icon: 'wallet-outline', iconOn: 'wallet' },
  house: { label: 'House', icon: 'people-outline', iconOn: 'people' },
};

/** One tab. Its own component so each tab registers as a tour target (a hook per tab). */
function TabItem({ name, t, focused, n, onPress }: { name: string; t: (typeof TABS)[string]; focused: boolean; n: number; onPress: () => void }) {
  const { ref, onLayout } = useTourTarget('tab-' + name);
  const tint = focused ? colors.text : colors.muted;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={n > 0 ? `${t.label}, ${n} waiting` : t.label}
      onPress={onPress}
      style={styles.tab}
    >
      <View ref={ref} onLayout={onLayout} collapsable={false} style={[styles.pill, focused && styles.pillOn]}>
        <View>
          <Ionicons name={focused ? t.iconOn : t.icon} size={23} color={tint} />
          {n > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{n > 9 ? '9+' : n}</Text>
            </View>
          )}
        </View>
        <Text style={[styles.label, { color: tint, fontWeight: focused ? '700' : '500' }]} numberOfLines={1}>{t.label}</Text>
      </View>
    </Pressable>
  );
}

/**
 * The tab bar (iPhone, Android and website): a floating rounded bar with a
 * solid background and a soft pill behind the tab you're on. It sits in its
 * own space under the page, so nothing ever shows through it.
 */
function TabBar({ state, emitter, navigateToTab, badges }: TabBarProps & { badges: Record<string, number> }) {
  const insets = useSafeAreaInsets();
  // Home-screen web apps sometimes report no home-bar space, so keep a little.
  const bottom = Math.max(insets.bottom, Platform.OS === 'web' ? 12 : 8);
  const { ref: stripRef, onLayout: stripLayout } = useTourTarget('tab-bar');
  return (
    <View ref={stripRef} onLayout={stripLayout} collapsable={false} style={[styles.strip, { paddingBottom: bottom }]}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const t = TABS[route.name];
          if (!t) return null;
          return (
            <TabItem
              key={route.key}
              name={route.name}
              t={t}
              focused={state.index === index}
              n={badges[route.name] ?? 0}
              onPress={() => {
                const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (state.index !== index && !e.defaultPrevented) navigateToTab(route.key);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { redirect, toCheck, payToDo } = useTabsState();
  if (redirect) return <Redirect href={redirect} />;
  const badges = { checks: toCheck, pay: payToDo };
  return (
    <View style={{ flex: 1 }}>
    <Tabs
      tabBar={(props) => <TabBar {...props} badges={badges} />}
      screenOptions={{ headerShown: false, animation: 'fade', sceneStyle: { backgroundColor: colors.bg } }}
      screenListeners={({ route }) => ({
        tabPress: () => {
          haptics.select();
          track(`tab_${route.name}` as EventName);
        },
      })}
    >
      <Tabs.Screen name="home" options={{ title: 'Home' }} />
      <Tabs.Screen name="checks" options={{ title: 'Checks' }} />
      <Tabs.Screen name="leaderboard" options={{ title: 'Ranks' }} />
      <Tabs.Screen name="pay" options={{ title: 'Pay' }} />
      <Tabs.Screen name="house" options={{ title: 'House' }} />
    </Tabs>
    <TourHost />
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  strip: { backgroundColor: colors.bg, paddingHorizontal: 16, paddingTop: 6 },
  bar: {
    flexDirection: 'row', backgroundColor: isLight ? '#FFFFFF' : colors.cardRaised, borderRadius: 32, borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth, borderColor: isLight ? 'rgba(30,20,50,0.10)' : 'rgba(255,255,255,0.10)',
    padding: 5, boxShadow: isLight ? '0 6px 20px rgba(40,25,80,0.10)' : '0 6px 20px rgba(0,0,0,0.5)',
  },
  tab: { flex: 1 },
  pill: { alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 7, borderRadius: 26, borderCurve: 'continuous' },
  pillOn: { backgroundColor: isLight ? '#EFEBF7' : 'rgba(255,255,255,0.10)' },
  label: { fontSize: 11, lineHeight: 14 },
  badge: {
    position: 'absolute', top: -5, right: -10, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
    backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: isLight ? '#FFFFFF' : colors.cardRaised,
  },
  badgeText: { fontSize: 10, fontWeight: '700', color: colors.primaryText },
}));
