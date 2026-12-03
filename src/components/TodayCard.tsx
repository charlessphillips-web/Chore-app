/**
 * "Today" on the House tab: the top 3 things for you right now (see
 * lib/today.ts for what's picked and why), as a grouped list with an icon,
 * a line of detail and a button on the ones you can act on.
 */
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { allClear, partOfDay, type TodayItem, type TodayKind } from '../lib/today';
import { haptics } from '../lib/haptics';
import { Icon, Section } from './ui';
import { colors, isLight, soft, themed } from './theme';
import { Tap } from './Tap';
import { Item } from './Motion';

type IconName = React.ComponentProps<typeof Icon>['name'];

/** Icon and colour for each kind: green = bins/done, orange = needs you, purple = everything else. */
const LOOK: Record<TodayKind, { icon: IconName; tone: 'green' | 'orange' | 'purple' | 'grey' }> = {
  bins: { icon: 'trash-outline', tone: 'green' },
  turn: { icon: 'hand-left-outline', tone: 'orange' },
  redo: { icon: 'arrow-undo-outline', tone: 'orange' },
  owe: { icon: 'cash-outline', tone: 'orange' },
  check: { icon: 'camera-outline', tone: 'purple' },
  offer: { icon: 'cash-outline', tone: 'purple' },
  streak: { icon: 'flame-outline', tone: 'orange' },
  fair: { icon: 'scale-outline', tone: 'purple' },
  table: { icon: 'trophy-outline', tone: 'purple' },
  news: { icon: 'checkmark-circle-outline', tone: 'green' },
  away: { icon: 'airplane-outline', tone: 'grey' },
};
const toneColor = (t: 'green' | 'orange' | 'purple' | 'grey') =>
  t === 'green' ? colors.success : t === 'orange' ? colors.warning : t === 'purple' ? colors.brand : colors.muted;

export function TodayCard({ items, now }: { items: TodayItem[]; now: Date }) {
  const [open, setOpen] = useState(false);
  const clear = allClear(items, now);
  const shown = open ? items : items.slice(0, 3);
  const more = items.length - shown.length;
  // The single most urgent action gets the solid button; the rest are soft.
  const firstAction = items.find((i) => i.action)?.id;
  const go = (url: string) => { haptics.tap(); router.push(url as never); };

  return (
    <View accessibilityLabel="Today">
      <Section right={<Text style={styles.when}>{partOfDay(now)}</Text>}>Today</Section>
      <View style={styles.group}>
        {clear && (
          <View style={styles.row}>
            <View style={[styles.icon, { backgroundColor: soft(colors.success) }]}>
              <Icon name="checkmark" size={18} color={colors.success} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{clear}</Text>
              <Text style={styles.sub}>Nothing needs you right now</Text>
            </View>
          </View>
        )}
        {shown.map((it, n) => {
          const look = LOOK[it.kind];
          const c = toneColor(look.tone);
          const main = it.id === firstAction;
          return (
            <Item key={it.id} index={n}>
              <Tap scaleTo={0.98} onPress={() => go(it.url)} accessibilityRole="button" accessibilityLabel={`${it.title}. ${it.sub ?? ''}`}
                style={[styles.row, (n > 0 || !!clear) && styles.divider]}>
                <View style={[styles.icon, { backgroundColor: soft(c) }]}>
                  <Icon name={look.icon} size={18} color={c} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title} numberOfLines={2}>{it.title}</Text>
                  {!!it.sub && <Text style={styles.sub} numberOfLines={2}>{it.sub}</Text>}
                </View>
                {it.action ? (
                  <View style={[styles.pill, { backgroundColor: main ? colors.brand : soft(colors.brand) }]}>
                    <Text style={[styles.pillText, { color: main ? (isLight ? '#FFFFFF' : '#0B0B0F') : colors.brand }]}>{it.action}</Text>
                  </View>
                ) : (
                  <Icon name="chevron-forward" size={16} color={colors.faint} />
                )}
              </Tap>
            </Item>
          );
        })}
        {more > 0 && (
          <Tap scaleTo={0.98} onPress={() => { haptics.select(); setOpen(true); }} accessibilityRole="button" style={[styles.row, styles.divider]}>
            <Text style={styles.more}>{more} more</Text>
          </Tap>
        )}
        {open && items.length > 3 && (
          <Tap scaleTo={0.98} onPress={() => { haptics.select(); setOpen(false); }} accessibilityRole="button" style={[styles.row, styles.divider]}>
            <Text style={styles.more}>Show less</Text>
          </Tap>
        )}
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  when: { color: colors.brand, fontSize: 15 },
  group: { backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden', marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  icon: { width: 32, height: 32, borderRadius: 9, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 16, fontWeight: '500' },
  sub: { color: colors.muted, fontSize: 13, marginTop: 1 },
  pill: { borderRadius: 999, borderCurve: 'continuous', paddingVertical: 7, paddingHorizontal: 14 },
  pillText: { fontSize: 14, fontWeight: '600' },
  more: { color: colors.brand, fontSize: 15, marginLeft: 44 },
}));
