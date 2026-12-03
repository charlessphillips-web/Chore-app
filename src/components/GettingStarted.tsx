import { useEffect, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '../context/AppContext';
import { WEB_URL } from '../lib/legal';
import { haptics } from '../lib/haptics';
import { Icon, Section } from './ui';
import { colors, themed } from './theme';

type Step = { key: string; title: string; desc: string; done: boolean; action?: () => void; actionLabel?: string };

/**
 * A step-by-step tutorial on Home for new users: each step teaches part of
 * the app and ticks itself off when you actually do it. Hides when finished
 * (or when you tap Hide).
 */
export function GettingStarted() {
  const { user, house, members, logs, isAdmin, notifStatus } = useApp();
  const key = `rotawise.gettingStarted.${house?.id}`;
  const [hidden, setHidden] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(key).then((v) => live && setHidden(v === 'hidden')).catch(() => live && setHidden(false));
    return () => { live = false; };
  }, [key]);
  if (!user || !house || hidden !== false) return null;

  const me = members.find((m) => m.uid === user.uid);
  // After two weeks in the house it's not "getting started" any more.
  if (me && new Date().getTime() - me.joinedAt > 14 * 24 * 3_600_000) return null;
  const firstChore = house.chores.find((c) => c.active)?.key;
  const share = () => Share.share({ message: `Join our house "${house.name}" on Rotawise with code: ${house.code}\n${WEB_URL}` });
  const steps: Step[] = [
    { key: 'pic', title: 'Add a profile picture', desc: 'A photo or a character, so housemates know who did what.', done: !!me?.avatar,
      action: () => router.push('/settings/avatar'), actionLabel: 'Add' },
    { key: 'invite', title: 'Invite your housemates', desc: `Share your house code (${house.code}). Everyone joins with it.`, done: members.length > 1,
      action: share, actionLabel: 'Share' },
    ...(isAdmin ? [{ key: 'bins', title: 'Set your bin days', desc: 'Bin night reminders until someone takes them out.', done: house.bins.length > 0,
      action: () => router.push('/settings/bins'), actionLabel: 'Set' }] : []),
    { key: 'log', title: 'Log your first chore', desc: 'Tap a chore → "I’ve done it" → take a photo.',
      action: firstChore ? () => router.push({ pathname: '/chore/[key]', params: { key: firstChore } }) : undefined, actionLabel: 'Log',
      done: !!me?.lastCompletedAt || logs.some((l) => l.userId === user.uid) },
    { key: 'check', title: 'Check a housemate’s photo', desc: 'When someone logs a chore, verify it (or send it back) in Checks.',
      done: logs.some((l) => l.reviewedBy === user.uid || l.checks.includes(user.uid)), action: () => router.push('/checks'), actionLabel: 'Checks' },
    ...(Platform.OS !== 'web' ? [{ key: 'notif', title: 'Turn on notifications', desc: 'So you know when it’s your turn and when bins go out.',
      done: notifStatus === 'granted', action: () => router.push('/settings/notifications'), actionLabel: 'Open' }] : []),
  ];
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;

  const hide = () => {
    haptics.tap();
    setHidden(true);
    AsyncStorage.setItem(key, 'hidden').catch(() => {});
  };

  // Only what's left, next one first. Done steps just count towards the bar.
  const left = steps.filter((s) => !s.done);
  return (
    <View accessibilityLabel="Getting started">
      <Section right={
        <Pressable accessibilityRole="button" accessibilityLabel="Hide getting started" onPress={hide} hitSlop={8}>
          <Text style={styles.hide}>Hide</Text>
        </Pressable>
      }>Getting started</Section>
      <View style={styles.group}>
        <View style={styles.progress}>
          <View style={styles.bar}><View style={[styles.fill, { width: `${(done / steps.length) * 100}%` }]} /></View>
          <Text style={styles.count}>{done} of {steps.length}</Text>
        </View>
        {left.map((s) => (
          <Pressable
            key={s.key}
            accessibilityRole={s.action ? 'button' : undefined}
            accessibilityLabel={s.title}
            disabled={!s.action}
            onPress={() => { haptics.tap(); s.action!(); }}
            style={({ pressed }) => [styles.row, styles.divider, pressed && { backgroundColor: colors.cardRaised }]}
          >
            <View style={styles.circle} />
            <Text style={[styles.title, { flex: 1 }]}>{s.title}</Text>
            {s.action && <Icon name="chevron-forward" size={16} color={colors.faint} />}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  group: { backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous' as const, overflow: 'hidden', marginTop: 8 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  bar: { flex: 1, height: 4, backgroundColor: colors.line, borderRadius: 2, borderCurve: 'continuous' as const, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.brand },
  count: { fontSize: 13, color: colors.muted },
  hide: { fontSize: 15, color: colors.brand },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  circle: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: colors.faint },
  title: { fontSize: 16, fontWeight: '500', color: colors.text },
}));
