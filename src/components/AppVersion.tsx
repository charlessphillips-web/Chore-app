/**
 * "Rotawise 0.1.0 · build 12 · update 3 Dec" at the bottom of Settings, so
 * anyone can tell which version they're on, plus "Restart to update" when a
 * new instant update has downloaded.
 */
import { Platform, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';
import { Button } from './ui';
import { colors } from './theme';

export function AppVersion() {
  const u = Updates.useUpdates();
  const version = Constants.expoConfig?.version ?? '';
  const build = Constants.expoConfig?.ios?.buildNumber ?? (Constants as unknown as { nativeBuildVersion?: string }).nativeBuildVersion ?? '';
  const when = Updates.createdAt && !Updates.isEmbeddedLaunch
    ? `update ${Updates.createdAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${Updates.createdAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
    : 'no updates yet';
  return (
    <View style={{ alignItems: 'center', gap: 8, marginTop: 16 }}>
      {Platform.OS !== 'web' && u.isUpdatePending && (
        <Button title="Restart to update" icon="refresh" onPress={() => Updates.reloadAsync().catch(() => {})} />
      )}
      <Text selectable style={{ fontSize: 12, color: colors.faint, textAlign: 'center' }}>
        Rotawise {version}{build ? ` · build ${build}` : ''}{Platform.OS !== 'web' ? ` · ${when}` : ''}
      </Text>
    </View>
  );
}
