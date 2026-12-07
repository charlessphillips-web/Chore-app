import { Stack } from 'expo-router';
import { darkHeader } from '../../components/theme';
import { backHeader } from '../../components/ui';

export default function SettingsLayout() {
  // Our own Back on every page: pages opened straight from Home (e.g. Bin days) have nothing
  // under them in this stack, so the iPhone's own back arrow wouldn't appear.
  return (
    <Stack screenOptions={{ ...darkHeader, headerBackVisible: false, ...backHeader() }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="personal" options={{ title: 'Personal details' }} />
      <Stack.Screen name="chores" options={{ title: 'Chores' }} />
      <Stack.Screen name="my-bathrooms" options={{ title: 'Your bathrooms' }} />
      <Stack.Screen name="housemates" options={{ title: 'Housemates' }} />
      <Stack.Screen name="house-details" options={{ title: 'House details' }} />
      <Stack.Screen name="feedback" />
      <Stack.Screen name="inbox" options={{ title: 'Feedback inbox' }} />
      <Stack.Screen name="avatar" options={{ title: 'Profile picture' }} />
      <Stack.Screen name="dashboard" options={{ title: 'Dashboard' }} />
      <Stack.Screen name="account" options={{ title: 'Your login' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Stack.Screen name="bins" options={{ title: 'Bin days' }} />
      <Stack.Screen name="away" options={{ title: "I'm away" }} />
      <Stack.Screen name="colour" options={{ title: 'Your colour' }} />
      <Stack.Screen name="appearance" options={{ title: 'Appearance' }} />
      <Stack.Screen name="app-icon" options={{ title: 'App icon' }} />
      <Stack.Screen name="bathrooms" options={{ title: 'Bathrooms' }} />
      <Stack.Screen name="delete-account" options={{ title: 'Delete account' }} />
    </Stack>
  );
}
