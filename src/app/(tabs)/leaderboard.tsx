import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useApp } from '../../context/AppContext';
import { openTaskCounts, pickAssignee } from '../../lib/assign';
import { fairShareOf, tillLabel } from '../../lib/away';
import { periodEnd, periodLabel, periodStart, previousPeriodKey } from '../../lib/period';
import { StakesCard } from '../../components/StakesCard';
import { Loading, RowButton, Screen, Section, PageTitle } from '../../components/ui';
import { router } from 'expo-router';
import { track } from '../../lib/analytics';
import { watchLogsSince } from '../../lib/db';
import { roundupLine, weekCounts, weekStart } from '../../lib/weekly';
import type { ChoreLog } from '../../lib/types';
import { Avatar } from '../../components/Avatar';
import { colors, radius, themed } from '../../components/theme';

const DAY = 24 * 60 * 60 * 1000;

/** A league table: position, name, chores this period. */
export default function Leaderboard() {
  const { user, house, members, membersIn, openRequests, isAdmin } = useApp();
  // This week's chores (Monday on), for the Sunday round-up card.
  const since = weekStart(new Date()).getTime();
  const [weekLogs, setWeekLogs] = useState<ChoreLog[]>([]);
  const houseId = house?.id;
  useEffect(() => (houseId ? watchLogsSince(houseId, since, setWeekLogs, () => {}) : undefined), [houseId, since]);
  if (!user || !house) return <Loading />;

  const rule = house.reset;
  const now = new Date();
  const end = periodEnd(now, rule);
  const start = periodStart(now, rule);
  const daysLeft = Math.max(1, Math.ceil((end.getTime() - now.getTime()) / DAY));
  const elapsed = (now.getTime() - start.getTime()) / (end.getTime() - start.getTime());
  // Wrapped only shows for two weeks after a period ends (it also opens once by itself on Home).
  const freshPeriod = now.getTime() - start.getTime() < 14 * DAY
    && membersIn(previousPeriodKey(now, rule)).some((m) => (m.points ?? m.totalCompleted) > 0);

  const pts = (m: (typeof members)[number]) => m.points ?? m.totalCompleted;
  const ranked = [...members].sort((a, b) => pts(b) - pts(a) || a.username.localeCompare(b.username));
  const houseTotal = ranked.reduce((n, m) => n + pts(m), 0);
  // Fair share per person: equal, except it shrinks for days someone was away.
  const fairOf = (m: (typeof members)[number]) => fairShareOf(m.uid, members) * 100;
  const fairPct = members.length ? 100 / members.length : 100;
  const share = (m: (typeof members)[number]) => (houseTotal ? (pts(m) / houseTotal) * 100 : 0);
  // Bars are scaled so a fair share sits in the middle-ish and nobody's bar is tiny.
  const scale = Math.min(100, Math.max(fairPct * 2, ...ranked.map(share), ...ranked.map(fairOf)));
  // Who'd get the next "needs doing" (if someone other than them reported it).
  const nextUp = members.length > 1 ? pickAssignee(members, '', 'overall', '', null, openTaskCounts(openRequests)) : null;
  // Same score = same position.
  const position = (i: number) => ranked.findIndex((m) => pts(m) === pts(ranked[i])) + 1;

  return (
    <Screen>
      <PageTitle>Ranks</PageTitle>
      <Text style={styles.periodLine}>{periodLabel(now, rule)} · {daysLeft} day{daysLeft === 1 ? '' : 's'} left</Text>
      <View style={styles.track}>
        <View style={[styles.trackFill, { width: `${Math.min(100, Math.round(elapsed * 100))}%` }]} />
      </View>

      <View style={styles.table}>
        {ranked.map((m, i) => {
          const me = m.uid === user.uid;
          return (
            <View key={m.uid} style={[styles.row, i > 0 && styles.divider]}>
              <Text style={[styles.posText, styles.pos]}>{position(i)}</Text>
              <Avatar avatar={m.avatar} name={m.username} size={34} />
              <View style={{ flex: 1, gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.name, me && { color: colors.you }]} numberOfLines={1}>{me ? 'You' : m.username}</Text>
                </View>
                <View style={{ justifyContent: 'center' }}>
                  <View style={styles.bar}>
                    <View style={[styles.barFill, { width: `${(share(m) / scale) * 100}%` }, share(m) >= fairOf(m) && { backgroundColor: colors.text }, me && { backgroundColor: colors.you }]} />
                  </View>
                  <View style={[styles.fairMark, { left: `${(fairOf(m) / scale) * 100}%` }]} />
                </View>
                <Text style={styles.next}>
                  {pts(m)} point{pts(m) === 1 ? '' : 's'} · {m.totalCompleted} chore{m.totalCompleted === 1 ? '' : 's'}
                  {nextUp?.uid === m.uid ? ' · next up for chores' : ''}
                  {m.away ? ` · away till ${tillLabel(m.aways, new Date().getTime())}` : ''}
                </Text>
              </View>
              <Text style={[styles.scoreText, styles.score, me && { color: colors.you }]}>{houseTotal ? `${Math.round(share(m))}%` : '–'}</Text>
            </View>
          );
        })}
      </View>

      {members.length > 1 && (
        <>
          <Section>This week</Section>
          <View style={styles.week}>
            <Text style={styles.weekLine}>{roundupLine(weekCounts(weekLogs, members, since), user.uid)}</Text>
            <Text style={styles.weekSub}>Chores done since Monday</Text>
          </View>
        </>
      )}

      {(freshPeriod || houseTotal > 0 || house.stakes || isAdmin) && <Section>This period</Section>}
      {freshPeriod ? (
        <RowButton
          icon="gift-outline"
          title="Last period, wrapped"
          subtitle={periodLabel(new Date(start.getTime() - DAY / 2), rule)}
          onPress={() => { track('wrapped_open'); router.push({ pathname: '/wrapped', params: { p: 'last' } }); }}
        />
      ) : houseTotal > 0 && (
        // A sneak peek of this period's Wrapped; the full one arrives when it ends.
        <RowButton
          icon="gift-outline"
          title="Your Wrapped so far"
          subtitle={`The full one comes in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`}
          onPress={() => { track('wrapped_open'); router.push({ pathname: '/wrapped', params: { p: 'now' } }); }}
        />
      )}
      <StakesCard />
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  periodLine: { fontSize: 14, fontWeight: '500', color: colors.muted },
  week: { backgroundColor: colors.card, borderRadius: radius, borderCurve: 'continuous' as const, padding: 16, gap: 4 },
  weekLine: { fontSize: 17, fontWeight: '600', color: colors.text },
  weekSub: { fontSize: 13, color: colors.muted },
  periodTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  periodName: { fontSize: 17, fontWeight: '600', color: colors.text },
  track: { height: 3, marginBottom: 4, borderRadius: 1, borderCurve: 'continuous' as const, backgroundColor: colors.line, overflow: 'hidden' },
  trackFill: { height: '100%', backgroundColor: colors.brand },
  table: { borderRadius: radius, borderCurve: 'continuous' as const, backgroundColor: colors.card, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 14, gap: 12 },
  head: { paddingVertical: 10 },
  headText: { fontSize: 10, color: colors.muted, letterSpacing: 0 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  meRow: { backgroundColor: colors.cardRaised },
  pos: { width: 24 },
  posText: { fontSize: 13, color: colors.muted },
  name: { fontSize: 16, fontWeight: '600', color: colors.text },
  bar: { height: 5, borderRadius: 3, borderCurve: 'continuous' as const, backgroundColor: colors.line, overflow: 'hidden' },
  fairMark: { position: 'absolute', width: 2, height: 12, marginLeft: -1, backgroundColor: colors.text, borderRadius: 1, borderCurve: 'continuous' },
  barFill: { height: '100%', backgroundColor: colors.muted },
  next: { fontSize: 12, color: colors.muted },
  score: { width: 72, textAlign: 'right' },
  scoreText: { fontSize: 22, fontWeight: '700', color: colors.text, letterSpacing: -0.5 },
}));
