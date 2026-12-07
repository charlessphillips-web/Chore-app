// First: remembers any error that crashes the app (Settings → tap the version).
import '../lib/crashLog';
import { Stack, usePathname } from 'expo-router';
import '../lib/homeAway';
import '../lib/binsDoneTask';
import { useEffect, useState } from 'react';
import { Animated, Appearance, AppState, Easing } from 'react-native';
import { backHeader } from '../components/ui';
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
import { isWebPathAllowed } from '../lib/webGate';
import { isLockedWebsite } from '../lib/website';

/** Pop-up screens: a Back button top left (you can still swipe down to close). */
const modal = () => ({ presentation: 'modal' as const, headerShown: true, ...backHeader() });

/**
 * Light/dark switches live: when the phone changes mode (and Rotawise is on
 * "Match my phone"), or you pick one in Settings → Appearance, the colours
 * update and the screens below repaint in place (you stay where you are).
 */
function useThemeVersion() {
  const [v, setV] = useState(themeVersion);
  useEffect(() => {
    const off = onThemeChange(setV);
    // Switch straight away, even with Control Centre open (like YouTube). Only ignore it in the
    // background, where iOS briefly reports the other mode while taking the app-switcher snapshot.
    const sub = Appearance.addChangeListener(() => { if (AppState.currentState !== 'background') syncTheme(); });
    // The phone can switch while Rotawise is in the background (e.g. at sunset).
    const app = AppState.addEventListener('change', (st) => { if (st === 'active') syncTheme(); });
    syncTheme();
    return () => { off(); sub.remove(); app.remove(); };
  }, []);
  return v;
}

export default function RootLayout() {
  const v = useThemeVersion();
  // Fonts load in a moment; until then the system font is used. The intro waits
  // for them, so "ROTAWISE" never shows in the wrong font first and then jumps.
  const [fontsLoaded, fontError] = useFonts({ SpaceMono_400Regular, SpaceMono_700Bold, BarlowCondensed_700Bold });
  return (
    <SafeAreaProvider style={{ backgroundColor: colors.bg }}>
      <AppProvider>
        {/* Remounted (key) when the colours change, so every screen repaints. Navigation is kept. */}
        <SignUpDark />
        <WebGate />
        <Screens key={v} fade={v > 0} />
        <IntroSplash ready={fontsLoaded || !!fontError} />
      </AppProvider>
    </SafeAreaProvider>
  );
}

/**
 * The website is only the landing page, the legal pages and the owner's area
 * (lib/webGate.ts). Any other app page sends the browser to the landing page,
 * e.g. a Back button that would have gone to Home.
 */
function WebGate() {
  const path = usePathname();
  useEffect(() => {
    if (isLockedWebsite && !isWebPathAllowed(path)) window.location.replace('/');
  }, [path]);
  return null;
}

/** Everything before you're in a house (intro, account, joining) is dark, like the intro. */
const SIGN_UP_SCREENS = ['/', '/welcome', '/create-account', '/sign-in', '/consent', '/onboarding', '/house-setup', '/house-start', '/verify'];
function SignUpDark() {
  const { ready, user, profile } = useApp();
  const path = usePathname();
  // Stays dark through the last sign-up screen ("your house is ready"), and only switches on Home,
  // so the switch never happens in the middle of signing up.
  const signingUp = ready && (!user || !profile?.houseId || SIGN_UP_SCREENS.includes(path));
  useEffect(() => { setSignUpDark(signingUp); }, [signingUp]);
  return null;
}

function Screens({ fade }: { fade: boolean }) {
  // After a light/dark switch the screens fade in, instead of snapping.
  const [o] = useState(() => new Animated.Value(fade ? 0 : 1));
  useEffect(() => {
    if (fade) Animated.timing(o, { toValue: 1, duration: 280, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [fade, o]);
  return (
    <Animated.View style={{ flex: 1, backgroundColor: colors.bg, opacity: o }}>
      <StatusBar style={isLight ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false, ...darkHeader }}>
        <Stack.Screen name="chore/[key]" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="area/[group]" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="room/[room]" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="how-it-works" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="wrapped" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="away-quick" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="photo/[logId]" options={{ ...modal(), title: 'Photo' }} />
        <Stack.Screen name="report" options={{ ...modal(), title: 'Report' }} />
        <Stack.Screen name="offer/[id]" options={{ ...modal(), title: 'Chore offer' }} />
        <Stack.Screen name="add-chore" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="stakes" options={{ ...modal(), title: '' }} />
        <Stack.Screen name="privacy" options={{ ...modal(), title: 'Privacy' }} />
        <Stack.Screen name="terms" options={{ ...modal(), title: 'Terms' }} />
        <Stack.Screen name="sign-in" options={{ ...modal(), title: 'Sign in' }} />
        <Stack.Screen name="verify" options={{ headerShown: false }} />
        <Stack.Screen name="owner" options={{ title: 'Rotawise owner' }} />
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
    </Animated.View>
  );
}
