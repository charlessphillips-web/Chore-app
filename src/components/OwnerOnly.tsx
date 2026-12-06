import { Platform } from 'react-native';
import { Redirect } from 'expo-router';
import { useIsOwner } from '../lib/useIsOwner';
import { Loading } from './ui';

/** On the website, owner pages send anyone else to /owner. Phones are unchanged (Settings only shows these to owners). */
export function OwnerOnly({ children }: { children: React.ReactNode }) {
  const owner = useIsOwner();
  if (Platform.OS !== 'web') return <>{children}</>;
  if (owner === false) return <Redirect href="/owner" />;
  if (owner === null) return <Loading message="Checking…" />;
  return <>{children}</>;
}
