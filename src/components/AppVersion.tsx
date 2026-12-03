/**
 * "Rotawise 0.1.0 · build 27 · update 3 Dec 12:50" at the bottom of Settings,
 * plus "Restart to update" when a new instant update has downloaded.
 * Tap it for the update report: what's running, and why the last update
 * didn't start if it failed (for fixing instant updates).
 */
import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';
import { Button } from './ui';
import { colors, fonts } from './theme';
import { lastCrash } from '../lib/crashLog';

const when = (ms: number) => new Date(ms).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function AppVersion({ accountId }: { accountId?: string }) {
  const u = Updates.useUpdates();
  const [report, setReport] = useState<string | null>(null);
  const version = Constants.expoConfig?.version ?? '';
  const build = Constants.expoConfig?.ios?.buildNumber ?? (Constants as unknown as { nativeBuildVersion?: string }).nativeBuildVersion ?? '';
  const running = Updates.createdAt && !Updates.isEmbeddedLaunch
    ? `update ${Updates.createdAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${Updates.createdAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
    : 'no updates yet';

  async function toggle() {
    if (report !== null) return setReport(null);
    const lines: string[] = [
      `Running: ${Updates.isEmbeddedLaunch ? 'built-in version' : `update ${Updates.updateId}`}`,
      `Channel: ${Updates.channel ?? '?'} · runtime ${Updates.runtimeVersion ?? '?'}`,
    ];
    if (Updates.isEmergencyLaunch) lines.push(`Emergency launch: ${Updates.emergencyLaunchReason ?? 'yes'}`);
    if (u.downloadError) lines.push(`Download error: ${u.downloadError.message}`);
    if (u.checkError) lines.push(`Check error: ${u.checkError.message}`);
    const c = lastCrash();
    if (c) lines.push('', `Last error (${when(c.at)}, ${c.fatal ? 'crash' : 'not a crash'}, on ${c.update ?? '?'}):`, c.message);
    try {
      const logs = (await Updates.readLogEntriesAsync(3 * 24 * 3_600_000)).filter((l) => l.level === 'error' || l.level === 'fatal' || l.level === 'warn').slice(-8);
      if (logs.length) lines.push('', 'Update log:', ...logs.map((l) => `${when(l.timestamp)} ${l.code}: ${l.message}`.slice(0, 400)));
    } catch { /* not available (website) */ }
    if (accountId) lines.push('', `Account ID: ${accountId}`);
    setReport(lines.join('\n'));
  }

  return (
    <View style={{ alignItems: 'center', gap: 8, marginTop: 16 }}>
      {Platform.OS !== 'web' && u.isUpdatePending && (
        <Button title="Restart to update" icon="refresh" onPress={() => Updates.reloadAsync().catch(() => {})} />
      )}
      <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel="Version. Tap for the update report" hitSlop={10}>
        <Text style={{ fontSize: 12, color: colors.faint, textAlign: 'center' }}>
          Rotawise {version}{build ? ` · build ${build}` : ''}{Platform.OS !== 'web' ? ` · ${running}` : ''}
        </Text>
      </Pressable>
      {report !== null && (
        <Text selectable style={{ fontFamily: fonts.mono, fontSize: 10.5, lineHeight: 15, color: colors.muted, alignSelf: 'stretch' }}>{report}</Text>
      )}
    </View>
  );
}
