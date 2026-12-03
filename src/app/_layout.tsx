// First: remembers any error that crashes the app (Settings → tap the version).
import '../lib/crashLog';
import { Stack, usePathname } from 'expo-router';
import '../lib/homeAway';
import '../lib/binsDoneTask';
import { useEffect, useState } from 'react';
import { Appearance, AppState, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { goBackOrHome } from '../lib/nav';
import { useFonts } from 'expo-font';
import { SpaceMono_400Regular, SpaceMono_700Bold } from '@expo-google-fonts/space-mono';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from '../context/AppContext';
import { colors, darkHeader, isLight, onThemeChange, setSignUpDark, syncTheme, themeVersion } from '../components/theme';
import { NotificationCentre } from '../components/NotificationCentre';
import { IntroSplash } from '../components/IntroSplash';
import { CelebrationHost } from '../components/Celebration';

/** Pop-up screens: a Back button top left (you can still swipe down to close). */
function BackButton() {
  return (
    <Pressable onPress={goBackOrHome} accessibilityRole="button" accessibilityLabel="Back" hitSlop={12}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingRight: 8 }}>
      <Ionicons name="chevron-back" size={24} color={colors.text} />
      <Text style={{ color: colors.text, fontSize: 16 }}>Back</Text>
    </Pressable>
  );
}
const modal = () => ({ presentation: 'modal' as const, headerShown: true, headerLeft: () => <BackButton /> });

/**
 * Light/dark switches live: when the phone changes mode (and Rotawise is on
 * "Match my phone"), or you pick one in Settings → Appearance, the colours
 * update and the screens below repaint in place (you stay where you are).
 */
function useThemeVersion() {
  const [v, setV] = useState(themeVersion);
  useEffect(() => {
    const off = onThemeChange(setV);
    // iOS briefly reports the other mode while taking the app-switcher snapshot: only repaint when open.
    const sub = Appearance.addChangeListener(() => { if (AppState.currentState === 'active') syncTheme(); });
    // The phone can switch while Rotawise is in the background (e.g. at sunset).
    const app = AppState.addEventListener('change', (st) => { if (st === 'active') syncTheme(); });
    syncTheme();
    return () => { off(); sub.remove(); app.remove(); };
  }, []);
  return v;
}

export default function RootLayout() {
  const v = useThemeVersion();
  // Fonts load in a moment; until then the system font is used.
  useFonts({ SpaceMono_400Regular, SpaceMono_700Bold, BarlowCondensed_700Bold });
  return (
    <SafeAreaProvider>
      <AppProvider>
        {/* Remounted (key) when the colours change, so every screen repaints. Navigation is kept. */}
        <SignUpDark />
        <Screens key={v} />
        <IntroSplash />
      </AppProvider>
    </SafeAreaProvider>
  );
}

/** Everything before you're in a house (intro, account, joining) is dark, like the intro. */
const SIGN_UP_SCREENS = ['/', '/welcome', '/create-account', '/sign-in', '/consent', '/onboarding', '/house-setup', '/house-start'];
function SignUpDark() {
  const { ready, user, profile } = useApp();
  const path = usePathname();
  // Stays dark through the last sign-up screen ("your house is ready"), and only switches on Home,
  // so the switch never happens in the middle of signing up.
  const signingUp = ready && (!user || !profile?.houseId || SIGN_UP_SCREENS.includes(path));
  useEffect(() => { setSignUpDark(signingUp); }, [signingUp]);
  return null;
}

function Screens() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={isLight ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false, ...darkHeader }}>
        <Stack.Screen name="chore/[key]" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="area/[group]" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="how-it-works" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="wrapped" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="away-quick" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="photo/[logId]" options={{ ...modal(), title: 'Photo' }} />
        <Stack.Screen name="offer/[id]" options={{ ...modal(), title: 'Chore offer' }} />
        <Stack.Screen name="add-chore" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="stakes" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="privacy" options={{ ...modal(), title: 'Privacy' }} />
        <Stack.Screen name="terms" options={{ ...modal(), title: 'Terms' }} />
        <Stack.Screen name="sign-in" options={{ ...modal(), title: 'Sign in' }} />
        <Stack.Screen name="settle-up" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="notifications" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="party/new" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="party/[id]" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="member/[uid]" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="supply/[id]" options={{ ...modal(), title: '' }} />
        {/* Settings slides in from the right (swipe back to Home). */}
        <Stack.Screen name="settings" options={{ headerShown: false }} />
      </Stack>
      <CelebrationHost />
      <NotificationCentre />
    </View>
  );
}
