import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useApp } from '../context/AppContext';
import { markInboxSeen, useInbox } from '../components/useInbox';
import type { InboxKind } from '../lib/inbox';
import { haptics } from '../lib/haptics';
import { Empty, Icon, Loading, Screen, timeAgo, Title } from '../components/ui';
import { Tap } from '../components/Tap';
import { colors, soft } from '../components/theme';

const LOOK: Record<InboxKind, { icon: React.ComponentProps<typeof Icon>['name']; color: () => string }> = {
  turn: { icon: 'hand-left-outline', color: () => colors.you },
  nudge: { icon: 'notifications-outline', color: () => '#E5B800' },
  redo: { icon: 'arrow-undo-outline', color: () => colors.warning },
  check: { icon: 'camera-outline', color: () => colors.brand },
  checked: { icon: 'checkmark-circle-outline', color: () => colors.success },
  reaction: { icon: 'heart-outline', color: () => colors.danger },
  money: { icon: 'cash-outline', color: () => colors.warning },
  bonus: { icon: 'star-outline', color: () => colors.brand },
};

/** The bell on Home: what's happened to you in the last 2 weeks. */
export default function Notifications() {
  const { user } = useApp();
  const { items } = useInbox();
  useEffect(() => { if (user) markInboxSeen(user.uid, new Date().getTime()); }, [user, items.length]);
  if (!user) return <Loading />;

  return (
    <Screen edges={['left', 'right']}>
      <Title>Notifications</Title>
      {items.length === 0 ? (
        <Empty icon="notifications-outline">Nothing yet. Your turns, checks, reactions and payments show up here.</Empty>
      ) : (
        <View style={styles.group}>
          {items.map((i, n) => {
            const look = LOOK[i.kind];
            const c = look.color();
            return (
              <Tap
                key={i.id}
                scaleTo={0.98}
                accessibilityRole="button"
                onPress={() => { haptics.tap(); router.push(i.url as Href); }}
                style={[styles.row, n > 0 && styles.divider]}
              >
                <View style={[styles.icon, { backgroundColor: soft(c) }]}>
                  <Icon name={look.icon} size={17} color={c} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, i.action && { fontWeight: '700' }]}>{i.title}</Text>
                  {!!i.body && <Text style={styles.sub} numberOfLines={2}>{i.body}</Text>}
                </View>
                <Text style={styles.when}>{timeAgo(i.at)}</Text>
              </Tap>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden', marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '500', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  when: { fontSize: 12, color: colors.faint, alignSelf: 'flex-start', marginTop: 2 },
});
