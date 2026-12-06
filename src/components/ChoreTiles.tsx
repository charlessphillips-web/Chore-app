import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChoreIcon } from './ChoreIcon';
import { Tap } from './Tap';
import { haptics } from '../lib/haptics';
import { isToiletOnly } from '../lib/chores';
import { supplyIcon } from '../lib/supplies';
import { colors, isLight, PURPLE, themed } from './theme';
import type { HomeTile } from './useHomeTiles';

/** A room's chore tiles, two to a row. Tap → the chore (a bathroom → its page, a supply → its page). */
export function ChoreTiles({ tiles }: { tiles: HomeTile[] }) {
  return (
    <View style={styles.grid}>
      {tiles.map((t) => (
        <Tap
          key={t.key}
          scaleTo={0.96}
          accessibilityRole="button"
          accessibilityLabel={`${t.name}${t.sub ? `, ${t.sub}` : ''}`}
          onPress={() => {
            haptics.tap();
            if (t.supplyId) router.push({ pathname: '/supply/[id]', params: { id: t.supplyId } });
            else if (t.group) router.push({ pathname: '/area/[group]', params: { group: t.group } });
            else router.push({ pathname: '/chore/[key]', params: { key: t.key } });
          }}
          style={[styles.tile, t.mine && { backgroundColor: colors.you }, t.faded && { opacity: 0.55 }]}
        >
          <View style={[styles.tileIcon, t.mine && { backgroundColor: isLight ? 'rgba(255,255,255,0.16)' : PURPLE }]}>
            <ChoreIcon choreKey={t.supplyId ? supplyIcon(t.supplyId) : t.group ? (isToiletOnly(t.group) ? 'loo' : 'bathroom') : t.key} size={27} centered color={t.mine ? '#FFFFFF' : undefined} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.tileText, t.mine && { color: colors.inverse }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t.label}</Text>
            {!!t.sub && (
              <Text
                style={[styles.tileSub, t.warn && styles.tileWarn, t.mine && { color: colors.inverse, opacity: 0.75 }]}
                numberOfLines={1}
              >
                {t.sub}
              </Text>
            )}
          </View>
        </Tap>
      ))}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, marginTop: 8 },
  tile: {
    width: '48.8%', height: 58, borderRadius: 16, borderCurve: 'continuous' as const, paddingHorizontal: 10,
    flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: colors.card,
  },
  tileIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.iconBg, alignItems: 'center', justifyContent: 'center' },
  tileText: { fontSize: 15, fontWeight: '600', color: colors.text, letterSpacing: -0.2 },
  tileSub: { fontSize: 12, color: colors.muted, marginTop: 1 },
  tileWarn: { color: colors.warning, fontWeight: '600' },
}));
