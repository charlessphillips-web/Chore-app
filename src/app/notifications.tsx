import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useApp } from '../context/AppContext';
import { markInboxSeen, useInbox } from '../components/useInbox';
import type { InboxKind } from '../lib/inbox';
import { haptics } from '../lib/haptics';
import { Empty, Icon, Loading, Screen, timeAgo, Title } from '../components/ui';
import { Tap } from '../components/Tap';
import { colors, themed } from '../components/theme';

// One colour for every icon, like the chore tiles on Home. Things that need
// you are in bold with a small dot; everything else is plain.
const ICON: Record<InboxKind, React.ComponentProps<typeof Icon>['name']> = {
  turn: 'hand-left-outline',
  nudge: 'notifications-outline',
  redo: 'arrow-undo-outline',
  check: 'camera-outline',
  checked: 'checkmark-circle-outline',
  reaction: 'heart-outline',
  money: 'cash-outline',
  bonus: 'star-outline',
  buy: 'cart-outline',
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
            return (
              <Tap
                key={i.id}
                scaleTo={0.98}
                accessibilityRole="button"
                onPress={() => { haptics.tap(); router.push(i.url as Href); }}
                style={[styles.row, n > 0 && styles.divider]}
              >
                <View style={styles.icon}>
                  <Icon name={ICON[i.kind]} size={17} color={colors.iconFg} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, i.action && { fontWeight: '700' }]}>{i.title}</Text>
                  {!!i.body && <Text style={styles.sub} numberOfLines={2}>{i.body}</Text>}
                </View>
                <View style={styles.right}>
                  <Text style={styles.when}>{timeAgo(i.at)}</Text>
                  {i.action && <View style={styles.dot} />}
                </View>
              </Tap>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  group: { backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden', marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  icon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.iconBg, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '500', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  right: { alignSelf: 'stretch', alignItems: 'flex-end', justifyContent: 'space-between', paddingVertical: 2 },
  when: { fontSize: 12, color: colors.faint },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
}));
