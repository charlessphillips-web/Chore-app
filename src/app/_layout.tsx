import { Stack } from 'expo-router';
import '../lib/homeAway';
import '../lib/binsDoneTask';
import { useEffect } from 'react';
import { Appearance, Platform, Pressable, Text } from 'react-native';
import { reloadAppAsync } from 'expo';
import { Ionicons } from '@expo/vector-icons';
import { goBackOrHome } from '../lib/nav';
import { useFonts } from 'expo-font';
import { SpaceMono_400Regular, SpaceMono_700Bold } from '@expo-google-fonts/space-mono';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from '../context/AppContext';
import { appearance, colors, darkHeader, isLight } from '../components/theme';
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
const modal = { presentation: 'modal' as const, headerShown: true, headerLeft: () => <BackButton /> };

/** "Match my phone": if the phone switches light/dark while the app is open, repaint to match. */
function useFollowPhoneTheme() {
  useEffect(() => {
    if (appearance !== 'system' || Platform.OS === 'web') return;
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      if ((colorScheme === 'light') !== isLight) reloadAppAsync('Phone switched light/dark').catch(() => {});
    });
    return () => sub.remove();
  }, []);
}

export default function RootLayout() {
  useFollowPhoneTheme();
  // Fonts load in a moment; until then the system font is used.
  useFonts({ SpaceMono_400Regular, SpaceMono_700Bold, BarlowCondensed_700Bold });
  return (
    <SafeAreaProvider style={{ backgroundColor: colors.bg }}>
      <AppProvider>
        <StatusBar style={isLight ? 'dark' : 'light'} />
        <Stack screenOptions={{ headerShown: false, ...darkHeader }}>
          <Stack.Screen name="chore/[key]" options={{ ...modal, title: '' }} />
          <Stack.Screen name="area/[group]" options={{ ...modal, title: '' }} />
          <Stack.Screen name="how-it-works" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="wrapped" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="away-quick" options={{ ...modal, title: '' }} />
          <Stack.Screen name="photo/[logId]" options={{ ...modal, title: 'Photo' }} />
          <Stack.Screen name="offer/[id]" options={{ ...modal, title: 'Chore offer' }} />
          <Stack.Screen name="add-chore" options={{ ...modal, title: '' }} />
          <Stack.Screen name="stakes" options={{ ...modal, title: '' }} />
          <Stack.Screen name="privacy" options={{ ...modal, title: 'Privacy' }} />
          <Stack.Screen name="terms" options={{ ...modal, title: 'Terms' }} />
          <Stack.Screen name="sign-in" options={{ ...modal, title: 'Sign in' }} />
          <Stack.Screen name="settle-up" options={{ ...modal, title: '' }} />
          <Stack.Screen name="notifications" options={{ ...modal, title: '' }} />
          <Stack.Screen name="party/new" options={{ ...modal, title: '' }} />
          <Stack.Screen name="party/[id]" options={{ ...modal, title: '' }} />
          {/* Settings slides in from the right (swipe back to Home). */}
          <Stack.Screen name="settings" options={{ headerShown: false }} />
        </Stack>
        <CelebrationHost />
        <NotificationCentre />
        <IntroSplash />
      </AppProvider>
    </SafeAreaProvider>
  );
}
