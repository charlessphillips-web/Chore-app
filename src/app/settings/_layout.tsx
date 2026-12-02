import { Stack } from 'expo-router';
import { darkHeader } from '../../components/theme';

export default function SettingsLayout() {
  return (
    <Stack screenOptions={{ ...darkHeader, headerBackTitle: 'Settings' }}>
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
    </Stack>
  );
}
