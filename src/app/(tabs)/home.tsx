import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChoreIcon } from '../../components/ChoreIcon';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '../../context/AppContext';
import { NotificationCard } from '../../components/NotificationCard';
import { GettingStarted } from '../../components/GettingStarted';
import { setIntroTarget } from '../../components/IntroSplash';
import { VerifyEmailBanner } from '../../components/VerifyEmailBanner';
import { Avatar } from '../../components/Avatar';

import { periodStart, previousPeriodKey } from '../../lib/period';
import { lastResult } from '../../lib/stakes';
import { needsStakeVote } from '../../components/StakesCard';
import { standing } from '../../lib/standing';
import { awayDaysBetween, awayLabel, currentOrNextAway, endAway } from '../../lib/away';
import { setAways } from '../../lib/db';
import { currentStreak, doneThisWeek, seedStreak } from '../../lib/streak';
import { Button, confirm, HouseName, Icon, Loading, Logo, notify, RowButton, Screen, Section } from '../../components/ui';
import { binNightNow } from '../../lib/pushEvents';
import { BIG_BINS_KEY } from '../../lib/pushMessages';
import { haptics } from '../../lib/haptics';
import { track } from '../../lib/analytics';
import { colors, soft, streakColor, type } from '../../components/theme';
import { Tap } from '../../components/Tap';


/** Show last period's Wrapped once, in the first 2 weeks of a new period. */
function useWrappedOnce(houseId: string | undefined, prevKey: string, show: boolean) {
  useEffect(() => {
    if (!houseId || !show) return;
    const k = `rotawise.wrapped.${houseId}.${prevKey}`;
    let live = true;
    AsyncStorage.getItem(k).then((v) => {
      if (!live || v) return;
      AsyncStorage.setItem(k, 'seen').catch(() => {});
      track('wrapped_open');
      router.push({ pathname: '/wrapped', params: { p: 'last' } });
    }).catch(() => {});
    return () => { live = false; };
  }, [houseId, prevKey, show]);
}

export default function Home() {
  const { user, profile, house, members, openRequests, logs, wallpaper, isAdmin, stakes, membersIn } = useApp();
  const [peek, setPeek] = useState(false);
  const logoRef = useRef<React.ComponentRef<typeof View>>(null);
  const today = new Date();
  const prevKey = house ? previousPeriodKey(today, house.reset) : '';
  const freshPeriod = !!house && today.getTime() - periodStart(today, house.reset).getTime() < 14 * 24 * 3_600_000;
  const prevHadChores = freshPeriod && membersIn(prevKey).some((m) => (m.points ?? m.totalCompleted) > 0);
  useWrappedOnce(house?.id, prevKey, prevHadChores);
  if (!user || !house) return <Loading />;

  const others = openRequests.filter((r) => r.assignedTo !== user.uid);
  const chores = house.chores.filter((c) => c.active);
  // Bathrooms show as one tile each (tap to pick toilet / shower / sink / whole).
  const tiles: { key: string; name: string; group?: string; sub?: string }[] = [];
  for (const c of chores) {
    if (!c.group) tiles.push({ key: c.key, name: c.name });
    else if (!tiles.some((t) => t.group === c.group)) {
      const users = c.users ?? [];
      tiles.push({
        key: `group:${c.group}`, name: c.group, group: c.group,
        sub: users.length === 0 ? 'Everyone' : users.includes(user.uid) ? 'Yours' : 'Not one you use',
      });
    }
  }
  const me = members.find((m) => m.uid === user.uid);
  const s = standing(members, user.uid);
  const myTrip = currentOrNextAway(me?.aways, new Date().getTime());
  const awayNow = !!me?.away;
  async function toggleAway() {
    haptics.tap();
    if (!awayNow) return router.push('/away-quick');
    if (!myTrip || !(await confirm('Back already?', 'You’ll be in the rota again straight away.', 'I’m back'))) return;
    try {
      await setAways(house!.id, user!.uid, endAway(me?.aways, myTrip, new Date().getTime()));
      haptics.success();
      setPeek(false);
    } catch (e) {
      notify('Could not save', (e as Error).message);
    }
  }
  const nowMs = new Date().getTime();
  const myStreak = seedStreak(me?.streak, me?.lastCompletedAt);
  const streakWeeks = currentStreak(myStreak, nowMs, (a, b) => awayDaysBetween(me?.aways, a, b));
  const streakDone = doneThisWeek(myStreak, nowMs);
  const needsVote = needsStakeVote(user.uid, house, stakes);
  const openChore = (key: string, requestId?: string) =>
    router.push({ pathname: '/chore/[key]', params: requestId ? { key, requestId } : { key } });
  const total = me?.totalCompleted ?? 0;
  const now = new Date();
  // Bin night: the big bins tile says "Tonight" until someone logs them.
  const binEve = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < 12 ? 1 : 0), 18).getTime();
  const binNight = binNightNow(house.bins, now).filter(() => !logs.some((l) => l.choreKey === BIG_BINS_KEY && l.at >= binEve && l.status !== 'rejected'));
  // First week of a new period: show how last period's house stakes ended.
  const prev = previousPeriodKey(now, house.reset);
  const stakesNews = house.stakes && now.getTime() - periodStart(now, house.reset).getTime() < 7 * 24 * 3_600_000
    ? lastResult(stakes, prev, membersIn(prev).map((m) => ({ username: m.username, points: m.points ?? m.totalCompleted })))
    : null;

  return (
    <Screen background={wallpaper}>
      <View style={styles.top}>
        {/* The intro's flying logo lands exactly here. */}
        <View ref={logoRef} onLayout={() => logoRef.current?.measureInWindow((x, y, w) => w && setIntroTarget({ x, y, size: w }))}>
          <Logo size={22} />
        </View>
        <Text style={styles.date} numberOfLines={1}>{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
        <Tap
          scaleTo={0.94}
          accessibilityRole="switch"
          accessibilityLabel="Away"
          accessibilityState={{ checked: awayNow }}
          onPress={toggleAway}
          style={[styles.awayPill, awayNow && { backgroundColor: colors.you }]}
        >
          <Icon name="airplane" size={13} color={awayNow ? colors.inverse : colors.muted} />
          <Text style={[styles.awayText, awayNow && { color: colors.inverse }]}>{awayNow ? 'Away' : 'Away?'}</Text>
        </Tap>
        <Tap
          scaleTo={0.92}
          accessibilityRole="button"
          accessibilityLabel="Your profile and settings"
          hitSlop={8}
          onPress={() => { haptics.tap(); router.push('/settings'); }}
        >
          <Avatar avatar={me?.avatar} name={profile?.username ?? '?'} size={34} />
        </Tap>
      </View>
      <HouseName name={house.name} />

      {awayNow && myTrip && !peek ? (
        <View style={styles.awayCard}>
          <View style={styles.awayIcon}><Icon name="airplane" size={30} color={colors.you} /></View>
          <Text style={styles.awayTitle}>You&apos;re away</Text>
          <Text style={styles.awayBack}>Back {awayLabel(myTrip)}</Text>
          <Text style={[type.small, { textAlign: 'center' }]}>
            Enjoy it. You won&apos;t be asked to do any chores, and your fair share is paused while you&apos;re gone.
          </Text>
          <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 8 }}>
            <Button title="I'm back" onPress={toggleAway} />
            <Button title="Change dates" variant="secondary" onPress={() => router.push('/settings/away')} />
            <Button title="Look at the house anyway" variant="ghost" onPress={() => setPeek(true)} />
          </View>
        </View>
      ) : (
      <>

      <View style={styles.hero}>
        {s.active ? (
          <>
            <View style={styles.scoreRow}>
              <Text style={styles.score}>{s.sharePct}%</Text>
              <Text style={styles.scoreText}>of chores so far</Text>
            </View>
            <FairBar share={s.sharePct} fair={s.fairPct} />
            <View style={styles.metaRow}>
              <Text style={styles.meta}>Fair share {s.fairPct}% · {me?.points ?? total} point{(me?.points ?? total) === 1 ? '' : 's'}</Text>
              {members.length > 1 && streakWeeks > 0 && (
                <View style={styles.streak} accessibilityLabel={`${streakWeeks}-week streak${streakDone ? '' : ', do a chore this week to keep it'}`}>
                  <Icon name="flame" size={13} color={streakColor} />
                  <Text style={[styles.streakText, { color: streakColor }]}>{streakWeeks} week{streakWeeks === 1 ? '' : 's'}</Text>
                </View>
              )}
            </View>
          </>
        ) : (
          <Text style={styles.scoreText}>{s.headline}</Text>
        )}
      </View>

      {stakesNews && (
        <RowButton icon="trophy-outline" title="Last period's stakes" subtitle={stakesNews} onPress={() => router.push('/leaderboard')} />
      )}
      {needsVote && (
        <RowButton icon="trophy-outline" highlight title="Vote on this period's stakes" subtitle="Pick the prize for the top and the forfeit for the bottom" onPress={() => router.push('/stakes')} />
      )}
      {myTrip && (
        <RowButton
          icon="airplane-outline"
          highlight={myTrip.from <= new Date().getTime()}
          title={myTrip.from <= new Date().getTime() ? `You're away till ${awayLabel(myTrip)}` : `Going away ${awayLabel({ from: myTrip.from, until: myTrip.from + 1 })}`}
          subtitle={myTrip.from <= new Date().getTime() ? 'You won’t be asked to do chores. Back early? Tap here' : `Back after ${awayLabel(myTrip)} · you won’t be asked while you’re gone`}
          onPress={() => router.push('/settings/away')}
        />
      )}
      <VerifyEmailBanner />
      <GettingStarted />
      <NotificationCard />

      <Section>Chores</Section>
      {tiles.length > 0 || isAdmin ? (
        <View style={styles.grid}>
          {tiles.map((t) => {
            const inTile = (key: string) => (t.group ? chores.some((c) => c.group === t.group && c.key === key) : key === t.key);
            const waiting = others.find((r) => inTile(r.choreKey));
            const mine = openRequests.find((r) => r.assignedTo === user.uid && inTile(r.choreKey));
            const tonight = t.key === BIG_BINS_KEY && binNight.length > 0;
            const tag = mine ? (mine.kind === 'redo' ? 'Redo' : 'Your turn') : tonight ? (now.getHours() < 12 ? 'This morning' : 'Tonight') : null;
            return (
              <Tap
                key={t.key}
                accessibilityRole="button"
                accessibilityLabel={t.name}
                onPress={() => {
                  haptics.tap();
                  if (t.group) router.push({ pathname: '/area/[group]', params: { group: t.group } });
                  else openChore(t.key);
                }}
                style={[styles.tile, mine && styles.tileMine]}
              >
                <View style={styles.tileTop}>
                  <ChoreIcon choreKey={t.group ? 'bathroom' : t.key} />
                  {tag && (
                    <View style={[styles.tag, { backgroundColor: soft(mine ? colors.warning : colors.success) }]}>
                      <Text style={[styles.tagText, { color: mine ? colors.warning : colors.success }]}>{tag}</Text>
                    </View>
                  )}
                </View>
                <View>
                  <Text style={styles.tileText} numberOfLines={2}>{t.name}</Text>
                  {waiting ? (
                    <Text style={styles.tileSub} numberOfLines={1}>
                      {waiting.kind === 'redo' ? 'Being redone by' : 'Waiting on'} {waiting.assignedToName}
                    </Text>
                  ) : t.group && (
                    <Text style={styles.tileSub} numberOfLines={1}>{t.sub}</Text>
                  )}
                </View>
              </Tap>
            );
          })}
          {isAdmin && !tiles.some((t) => t.group) && (
            <Tap
              accessibilityRole="button"
              accessibilityLabel="Add a bathroom"
              onPress={() => { haptics.tap(); router.push('/settings/bathrooms'); }}
              style={({ pressed }) => [styles.tile, styles.addTile, pressed && { backgroundColor: colors.card }]}
            >
              <Icon name="water-outline" size={24} color={colors.muted} />
              <Text style={[styles.tileText, { color: colors.muted }]}>Add bathrooms</Text>
            </Tap>
          )}
          {isAdmin && (
            <Tap
              accessibilityRole="button"
              accessibilityLabel="Add a chore"
              onPress={() => {
                haptics.tap();
                router.push('/add-chore');
              }}
              style={({ pressed }) => [styles.tile, styles.addTile, pressed && { backgroundColor: colors.card }]}
            >
              <Icon name="add" size={24} color={colors.muted} />
              <Text style={[styles.tileText, { color: colors.muted }]}>Add a chore</Text>
            </Tap>
          )}
        </View>
      ) : (
        <Text style={type.small}>No chores switched on. The house admin can add some in Settings.</Text>
      )}
      </>
      )}
    </Screen>
  );
}

/** Your share, with a tick mark where a fair share is. Scaled so small shares are still visible. */
function FairBar({ share, fair }: { share: number; fair: number }) {
  const max = Math.min(100, Math.max(fair * 2, share + 10));
  return (
    <View style={styles.fairWrap} accessibilityLabel={`Your share ${share}%, fair share ${fair}%`}>
      <View style={styles.bar}>
        <View style={[styles.barFill, { width: `${(share / max) * 100}%`, backgroundColor: colors.you }]} />
      </View>
      <View style={[styles.fairMark, { left: `${(fair / max) * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  date: { flex: 1, fontSize: 14, fontWeight: '500', color: colors.muted },
  hero: { paddingTop: 6, paddingBottom: 4, gap: 10 },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  score: { fontSize: 52, fontWeight: '700', color: colors.text, letterSpacing: -2, lineHeight: 58 },
  scoreText: { fontSize: 17, color: colors.muted },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  meta: { fontSize: 14, color: colors.muted },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  streakText: { fontSize: 14, fontWeight: '600' },
  bar: { height: 6, backgroundColor: colors.line, borderRadius: 3, borderCurve: 'continuous' as const, overflow: 'hidden' },
  fairWrap: { justifyContent: 'center', marginVertical: 2 },
  fairMark: { position: 'absolute', width: 2, height: 14, marginLeft: -1, backgroundColor: colors.text, borderRadius: 1, borderCurve: 'continuous' },
  awayPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.card, borderRadius: 999, borderCurve: 'continuous' as const, paddingVertical: 7, paddingHorizontal: 11 },
  awayText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  awayCard: { backgroundColor: colors.card, borderRadius: 22, borderCurve: 'continuous' as const, padding: 24, alignItems: 'center', gap: 6, marginTop: 8 },
  awayIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: soft(colors.you), alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  awayTitle: { fontSize: 30, fontWeight: '700', letterSpacing: -1, color: colors.text },
  awayBack: { fontSize: 17, color: colors.you, fontWeight: '600', marginBottom: 4 },
  barFill: { height: '100%', backgroundColor: colors.text, borderRadius: 2, borderCurve: 'continuous' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  tile: {
    width: '49%', minHeight: 104, borderRadius: 16, borderCurve: 'continuous' as const, padding: 14, justifyContent: 'space-between',
    backgroundColor: colors.card, gap: 8,
  },
  tileMine: { borderWidth: 1.5, borderColor: colors.warning },
  tileTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 },
  tag: { borderRadius: 7, borderCurve: 'continuous' as const, paddingVertical: 3, paddingHorizontal: 7 },
  tagText: { fontSize: 11, fontWeight: '700' },
  tileText: { fontSize: 15, fontWeight: '600', color: colors.text, letterSpacing: -0.2 },
  tileSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  addTile: { backgroundColor: 'transparent', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line },
});
