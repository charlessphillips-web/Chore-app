import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from './ui';
import { Tap } from './Tap';
import { ChoreTiles } from './ChoreTiles';
import { haptics } from '../lib/haptics';
import { roomCard, roomStatus, type HomeRoom } from '../lib/roomCards';
import { colors, themed } from './theme';
import type { HomeTile } from './useHomeTiles';

/** The small picture at the start of each room row. */
const ROOM_ICON: Record<HomeRoom, React.ComponentProps<typeof Icon>['name']> = {
  Kitchen: 'restaurant-outline',
  'Kitchen supplies': 'basket-outline',
  'Living room': 'tv-outline',
  Bathrooms: 'water-outline',
  Outside: 'leaf-outline',
  Other: 'ellipsis-horizontal-circle-outline',
};

/** How long the slide takes (about a third of a second). */
export const SLIDE_MS = 280;
/** Shared with whatever sits under the rooms, so it glides down with them. */
export const slide = LinearTransition.duration(SLIDE_MS);

/**
 * One room on Home: a thin row (icon, name, a few words, chevron).
 * Tap it and the room's chore tiles slide open underneath; tap again to close.
 */
export function RoomRow({ room, tiles, open, onToggle, first }: {
  room: HomeRoom;
  tiles: HomeTile[];
  open: boolean;
  onToggle: () => void;
  first?: boolean;
}) {
  const status = roomStatus(room, tiles);
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => { turn.value = withTiming(open ? 1 : 0, { duration: SLIDE_MS }); }, [open, turn]);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));
  const tone = status.tone === 'you' ? styles.you : status.tone === 'warn' ? styles.warn : styles.ok;

  return (
    <Animated.View layout={slide} style={[styles.room, first && styles.first]}>
      <Tap
        scaleTo={0.98}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${room}, ${roomCard(room, tiles).line.split(' · ')[0]}, ${status.text}`}
        accessibilityHint={open ? 'Closes this room' : 'Opens this room'}
        onPress={() => { haptics.tap(); onToggle(); }}
        style={styles.head}
      >
        <View style={styles.icon}><Icon name={ROOM_ICON[room]} size={16} color={colors.iconFg} /></View>
        <Text style={styles.title} numberOfLines={1}>{room}</Text>
        <Text style={[styles.status, tone]} numberOfLines={1}>{status.text}</Text>
        <Animated.View style={chevron}><Icon name="chevron-down" size={18} color={colors.muted} /></Animated.View>
      </Tap>
      {open && (
        <Animated.View entering={FadeIn.duration(SLIDE_MS)} exiting={FadeOut.duration(SLIDE_MS / 2)} style={styles.tiles}>
          <ChoreTiles tiles={tiles} />
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = themed(() => StyleSheet.create({
  room: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line, overflow: 'hidden' },
  first: { borderTopWidth: StyleSheet.hairlineWidth },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 10 },
  icon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.iconBg, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.text, letterSpacing: -0.3 },
  status: { fontSize: 13, flexShrink: 1 },
  you: { color: colors.you, fontWeight: '600' },
  warn: { color: colors.warning, fontWeight: '600' },
  ok: { color: colors.success },
  tiles: { paddingBottom: 14, marginTop: -6 },
}));
