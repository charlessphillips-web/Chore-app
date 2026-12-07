import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../../context/AppContext';
import { watchMemberLogs } from '../../lib/db';
import { periodKey } from '../../lib/period';
import { agoShort, displayName } from '../../lib/rooms';
import { jpegUri } from '../../lib/photos';
import { hideForMe } from '../../lib/block';
import { pointsLabel } from '../../lib/together';
import { haptics } from '../../lib/haptics';
import type { ChoreLog } from '../../lib/types';
import { Avatar } from '../../components/Avatar';
import { StatusBadge } from '../../components/StatusBadge';
import { ReportBlock } from '../../components/ReportBlock';
import { Loading, Screen, Section, Title } from '../../components/ui';
import { Tap } from '../../components/Tap';
import { colors, themed } from '../../components/theme';

/** A housemate's page (tap their name on House): everything they've done. */
export default function MemberScreen() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const { user, house, members, logs: recent, blocked } = useApp();
  const [logs, setLogs] = useState<ChoreLog[] | null>(null);
  const houseId = house?.id;
  useEffect(() => {
    if (!houseId || !uid) return;
    // If the full history can't load (e.g. while the database is still building its index), show the recent ones.
    return watchMemberLogs(houseId, uid, setLogs, () => setLogs(null));
  }, [houseId, uid]);
  const m = members.find((x) => x.uid === uid);
  if (!user || !house || !m) return <Loading />;

  const mine = (l: ChoreLog) => l.userId === uid || l.with.includes(uid);
  // The full history comes straight from the database, so hide blocked/reported photos here too (lib/block).
  const list = hideForMe(logs ?? recent.filter(mine), blocked, recent.filter((l) => l.hidden).map((l) => l.id))
    .filter((l) => l.status !== 'rejected');
  const now = new Date().getTime();
  const period = periodKey(new Date(), house.reset);
  const thisPeriod = list.filter((l) => l.period === period);
  // Most-done chores this period: "Bins ×3".
  const counts = new Map<string, { name: string; n: number }>();
  for (const l of thisPeriod) {
    const c = counts.get(l.choreKey) ?? { name: displayName(l.choreName), n: 0 };
    c.n += 1;
    counts.set(l.choreKey, c);
  }
  const top = [...counts.values()].sort((a, b) => b.n - a.n);
  const me = uid === user.uid;
  const pts = m.points ?? m.totalCompleted;

  return (
    <Screen edges={['left', 'right']}>
      <View style={styles.head}>
        <Avatar avatar={m.avatar} name={m.username} size={64} />
        <View style={{ flex: 1 }}>
          <Title>{me ? 'You' : m.username}</Title>
          <Text style={styles.sub}>{pointsLabel(pts)} · {thisPeriod.length} chore{thisPeriod.length === 1 ? '' : 's'} this period</Text>
        </View>
      </View>

      {top.length > 0 && (
        <View style={styles.chips}>
          {top.map((c) => (
            <View key={c.name} style={styles.chip}>
              <Text style={styles.chipText}>{c.name}</Text>
              <Text style={styles.chipN}>×{c.n}</Text>
            </View>
          ))}
        </View>
      )}

      <Section>Chores done</Section>
      {list.length === 0 ? (
        <Text style={styles.sub}>{logs === null && recent.length === 0 ? 'Loading…' : 'Nothing yet.'}</Text>
      ) : (
        <View style={styles.group}>
          {list.map((l, i) => {
            const together = l.userId !== uid
              ? `with ${l.userId === user.uid ? 'you' : l.username}`
              : l.with.length ? `with ${l.withNames.join(', ')}` : null;
            return (
              <Tap key={l.id} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${l.choreName}, ${agoShort(l.at, now)}`}
                onPress={() => { haptics.tap(); router.push({ pathname: '/photo/[logId]', params: { logId: l.id } }); }}
                style={[styles.row, i > 0 && styles.divider]}>
                {l.photoThumb ? <Image source={{ uri: jpegUri(l.photoThumb) }} style={styles.thumb} /> : <View style={styles.thumb} />}
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.name} numberOfLines={1}>{displayName(l.choreName)}</Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {agoShort(l.at, now)} · {pointsLabel(l.points)}{together ? ` · ${together}` : ''}
                  </Text>
                </View>
                <StatusBadge log={l} compact />
              </Tap>
            );
          })}
        </View>
      )}
      <ReportBlock uid={uid} />
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  sub: { fontSize: 14, color: colors.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.card, borderRadius: 999, borderCurve: 'continuous', paddingVertical: 7, paddingHorizontal: 12 },
  chipText: { fontSize: 14, fontWeight: '500', color: colors.text },
  chipN: { fontSize: 14, fontWeight: '700', color: colors.muted },
  group: { backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  thumb: { width: 44, height: 44, borderRadius: 10, borderCurve: 'continuous', backgroundColor: colors.cardRaised },
  name: { fontSize: 16, fontWeight: '500', color: colors.text },
}));
