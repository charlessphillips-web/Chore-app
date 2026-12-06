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
import { colors, fonts, isLight, PURPLE, soft, streakColor, type, themed } from '../../components/theme';
import { agoShort, isStale, roomOf, ROOM_ORDER, shortName, type Room } from '../../lib/rooms';
import { bathroomGroups, bathroomUsers, isToiletOnly } from '../../lib/chores';
import { bathroomNudge } from '../../lib/bathroomPlan';
import { useInbox } from '../../components/useInbox';
import { useParties } from '../../components/useParties';
import { useSupplies } from '../../components/useSupplies';
import { isKitchenSupply, supplyIcon, supplyUsers } from '../../lib/supplies';
import { HelpedCard } from '../../components/HelpedCard';
import { canJoin, partyProgress } from '../../lib/party';
import { Tap } from '../../components/Tap';
import { TourTarget } from '../../components/tour/TourTarget';
import { registerScroller } from '../../components/tour/targets';

const SUPPLIES_ROOM = 'Kitchen supplies' as const;
/** Fits a half-width tile (they sit under "Kitchen supplies", so the context is clear). */
const SHORT_LABEL: Record<string, string> = { 'Washing-up liquid': 'Washing-up', 'Dishwasher tablets': 'Dish tablets' };


const registerHomeScroller = (fn: (dy: number) => void) => registerScroller('home', fn);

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
  const { unseen } = useInbox();
  const parties = useParties();
  const supplies = useSupplies();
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
  const base: { key: string; name: string; group?: string; groupSub?: string }[] = [];
  for (const c of chores) {
    if (!c.group) base.push({ key: c.key, name: c.name });
    else if (!base.some((t) => t.group === c.group)) {
      const users = bathroomUsers(c.group, house.chores, members);
      base.push({
        key: `group:${c.group}`, name: c.group, group: c.group,
        groupSub: users.includes(user.uid) ? 'Yours' : 'Not one you use',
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
  // Each tile: short name, one status line, and whether it's yours (filled in).
  // Bathrooms you don't use still show (faded, after yours) so you can tap in and join.
  const notMine = (t: { groupSub?: string }) => t.groupSub === 'Not one you use';
  const tiles = [...base.filter((t) => !notMine(t)), ...base.filter(notMine)].map((t) => {
    if (notMine(t)) {
      return { ...t, label: t.name.replace(/ bathroom$/i, ''), sub: 'Tap to join', warn: false, mine: false, faded: true, room: 'Bathrooms' as Room | typeof SUPPLIES_ROOM };
    }
    const inTile = (key: string) => (t.group ? chores.some((c) => c.group === t.group && c.key === key) : key === t.key);
    const mine = openRequests.find((r) => r.assignedTo === user.uid && inTile(r.choreKey));
    const waiting = others.find((r) => inTile(r.choreKey));
    const tonight = t.key === BIG_BINS_KEY && binNight.length > 0;
    const last = logs.find((l) => inTile(l.choreKey) && l.status !== 'rejected');
    let sub = t.groupSub ?? '';
    let warn = false;
    if (mine) sub = mine.kind === 'redo' ? 'Redo' : 'Your turn';
    else if (tonight) { sub = now.getHours() < 12 ? 'This morning' : 'Tonight'; warn = true; }
    else if (waiting) sub = `${waiting.kind === 'redo' ? 'Redo:' : 'Waiting on'} ${waiting.assignedToName}`;
    else if (last && !t.group) {
      sub = `${last.userId === user.uid ? 'You' : last.username} · ${agoShort(last.at, nowMs)}`;
      if (isStale(last.at, nowMs)) { sub = agoShort(last.at, nowMs); warn = true; }
    }
    // A bathroom's toilet roll and hand soap live inside it: the tile says when one's run out (yours to buy first).
    const outs = t.group ? supplies.filter((x) => x.group === t.group && x.status === 'out') : [];
    const out = outs.find((x) => x.turnUid === user.uid) ?? outs[0];
    let mineNow = !!mine;
    if (out && !mine && !waiting) {
      if (out.turnUid === user.uid) { sub = `Buy ${out.name.toLowerCase()}`; mineNow = true; }
      else { sub = `Out of ${out.name.toLowerCase()}`; warn = true; }
    }
    return { ...t, label: t.group ? t.name.replace(/ bathroom$/i, '') : shortName(t), sub, warn, mine: mineNow, faded: false, room: roomOf(t) as Room | typeof SUPPLIES_ROOM };
  });
  // Supplies with their own tiles: kitchen supplies (whole house), and toilet roll
  // only when the house has no bathrooms set up (otherwise it's inside each bathroom).
  const supplyTiles = supplies
    .filter((x) => isKitchenSupply(x) || (!x.group && supplyUsers(x, house.chores, members).includes(user.uid)))
    .map((x) => {
      const myTurn = x.status === 'out' && x.turnUid === user.uid;
      const sub = x.status === 'out'
        ? (myTurn ? 'Your turn to buy' : `${x.turnName}'s turn to buy`)
        : x.last ? `${x.last.uid === user.uid ? 'You' : x.last.name} · ${agoShort(x.last.at, nowMs)}` : 'Stocked';
      return {
        key: `supply:${x.id}`, name: x.name, label: SHORT_LABEL[x.name] ?? x.name, sub, warn: x.status === 'out' && !myTurn, mine: myTurn,
        room: (isKitchenSupply(x) ? SUPPLIES_ROOM : 'Bathrooms') as Room | typeof SUPPLIES_ROOM, supplyId: x.id, group: undefined as string | undefined, faded: false,
      };
    });
  const allTiles = [...tiles.map((t) => ({ ...t, supplyId: undefined as string | undefined })), ...supplyTiles];
  // "Kitchen supplies" sits straight under Kitchen.
  const order = ROOM_ORDER.flatMap((r) => (r === 'Kitchen' ? [r, SUPPLIES_ROOM] : [r]));
  const rooms = order.map((room) => ({ room, list: allTiles.filter((t) => t.room === room) })).filter((r) => r.list.length > 0);
  // First week of a new period: show how last period's house stakes ended.
  const prev = previousPeriodKey(now, house.reset);
  const stakesNews = house.stakes && now.getTime() - periodStart(now, house.reset).getTime() < 7 * 24 * 3_600_000
    ? lastResult(stakes, prev, membersIn(prev).map((m) => ({ username: m.username, points: m.points ?? m.totalCompleted })))
    : null;

  return (
    <Screen background={wallpaper} registerScroller={registerHomeScroller}>
      <View style={styles.top}>
        {/* The intro's flying logo lands exactly here. */}
        <View style={styles.brand}>
          <View ref={logoRef} onLayout={() => logoRef.current?.measureInWindow((x, y, w) => w && setIntroTarget({ x, y, size: w }))}>
            <Logo size={24} />
          </View>
          <Text style={styles.wordmark} accessibilityRole="header">ROTAWISE</Text>
        </View>
        <View style={styles.pill}>
          <TourTarget id="bell">
          <Tap
            scaleTo={0.9}
            accessibilityRole="button"
            accessibilityLabel={unseen ? `Notifications, ${unseen} new` : 'Notifications'}
            hitSlop={6}
            onPress={() => { haptics.tap(); router.push('/notifications'); }}
            style={styles.bell}
          >
            <Icon name={unseen ? 'notifications' : 'notifications-outline'} size={18} color={colors.text} />
            {unseen > 0 && <View style={styles.bellDot} />}
          </Tap>
          </TourTarget>
          <TourTarget id="avatar">
          <Tap
            scaleTo={0.9}
            accessibilityRole="button"
            accessibilityLabel="Your profile and settings"
            hitSlop={6}
            onPress={() => { haptics.tap(); router.push('/settings'); }}
          >
            <Avatar avatar={me?.avatar} name={profile?.username ?? '?'} size={32} />
          </Tap>
          </TourTarget>
        </View>
      </View>
      <View style={styles.dateRow}>
        <Text style={styles.date} numberOfLines={1}>{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
        <Tap
          scaleTo={0.94}
          accessibilityRole="switch"
          accessibilityLabel="Away"
          accessibilityState={{ checked: awayNow }}
          onPress={toggleAway}
          style={[styles.awayPill, awayNow && { backgroundColor: colors.you }]}
        >
          <Icon name="airplane" size={12} color={awayNow ? colors.inverse : colors.muted} />
          <Text style={[styles.awayText, awayNow && { color: colors.inverse }]}>{awayNow ? 'Away' : 'Away?'}</Text>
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
        <RowButton icon="trophy-outline" highlight title="Vote on this period's stakes" onPress={() => router.push('/stakes')} />
      )}
      {myTrip && (
        <RowButton
          icon="airplane-outline"
          highlight={myTrip.from <= new Date().getTime()}
          title={myTrip.from <= new Date().getTime() ? `You're away till ${awayLabel(myTrip)}` : `Going away ${awayLabel({ from: myTrip.from, until: myTrip.from + 1 })}`}
          subtitle={undefined}
          onPress={() => router.push('/settings/away')}
        />
      )}
      {me && me.bathrooms === null && bathroomGroups(house.chores).length > 0 && (
        <RowButton icon="water-outline" highlight title="Which bathrooms do you use?" onPress={() => router.push('/settings/my-bathrooms')} />
      )}
      {isAdmin && me && (() => {
        const title = bathroomNudge(members, me.uid, bathroomGroups(house.chores).length);
        return title ? <RowButton icon="water-outline" highlight title={title} onPress={() => router.push('/settings/bathrooms?step=people')} /> : null;
      })()}
      <HelpedCard />
      <VerifyEmailBanner />
      <GettingStarted />
      <NotificationCard />

      {tiles.length > 0 ? rooms.map(({ room, list }, roomIdx) => {
        const forYou = list.filter((t) => t.mine).length;
        return (
          <View key={room}>
            <Section right={forYou > 0 ? <Text style={styles.roomNote}>{forYou} for you</Text> : undefined}>{room}</Section>
            <View style={styles.grid}>
              {list.map((t, tileIdx) => {
                const first = roomIdx === 0 && tileIdx === 0;
                return (
                <TourTarget key={t.key} id={first ? 'chore-tile' : undefined} style={{ width: '48.8%' }}>
                <Tap
                  scaleTo={0.96}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.name}${t.sub ? `, ${t.sub}` : ''}`}
                  onPress={() => {
                    haptics.tap();
                    if (t.supplyId) router.push({ pathname: '/supply/[id]', params: { id: t.supplyId } });
                    else if (t.group) router.push({ pathname: '/area/[group]', params: { group: t.group } });
                    else openChore(t.key);
                  }}
                  style={[styles.tile, first && { width: '100%' }, t.mine && { backgroundColor: colors.you }, t.faded && { opacity: 0.55 }]}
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
                </TourTarget>
                );
              })}
            </View>
          </View>
        );
      }) : (
        <>
          <Section>Chores</Section>
          <Text style={type.small}>No chores switched on. {isAdmin ? 'Add some below.' : 'The house admin can add some in Settings.'}</Text>
        </>
      )}
      {/* Party clean-up: its own section under the rooms. */}
      <Section>Party clean-up</Section>
      <View style={styles.grid}>
        {parties.filter((p) => canJoin(p, user.uid) || p.jobs.some((j) => j.by === user.uid)).map((p) => {
          const pr = partyProgress(p);
          const mineLeft = p.jobs.filter((j) => j.by === user.uid && !j.logId).length;
          return (
            <Tap
              key={p.id}
              scaleTo={0.96}
              accessibilityRole="button"
              accessibilityLabel={`${p.name}, ${pr.done} of ${pr.total} done`}
              onPress={() => { haptics.tap(); router.push({ pathname: '/party/[id]', params: { id: p.id } }); }}
              style={[styles.tile, mineLeft > 0 && { backgroundColor: colors.you }]}
            >
              <View style={[styles.tileIcon, mineLeft > 0 && { backgroundColor: isLight ? 'rgba(255,255,255,0.16)' : PURPLE }]}>
                <Icon name="sparkles-outline" size={17} color={mineLeft > 0 ? '#FFFFFF' : colors.iconFg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.tileText, mineLeft > 0 && { color: colors.inverse }]} numberOfLines={1}>{p.name}</Text>
                <Text style={[styles.tileSub, mineLeft > 0 && { color: colors.inverse, opacity: 0.75 }]} numberOfLines={1}>
                  {mineLeft ? `${mineLeft} job${mineLeft > 1 ? 's' : ''} to finish` : `${pr.done} of ${pr.total} done`}
                </Text>
              </View>
            </Tap>
          );
        })}
        <Tap
          scaleTo={0.96}
          accessibilityRole="button"
          accessibilityLabel="Start a party clean-up"
          onPress={() => { haptics.tap(); router.push('/party/new'); }}
          style={styles.tile}
        >
          <View style={styles.tileIcon}><Icon name="sparkles-outline" size={17} color={colors.iconFg} /></View>
          <Text style={[styles.tileText, { flex: 1 }]} numberOfLines={1}>New clean-up</Text>
        </Tap>
      </View>

      {isAdmin && (
        <View style={[styles.grid, { marginTop: 4 }]}>
          {!tiles.some((t) => t.group) && (
            <Tap
              scaleTo={0.96}
              accessibilityRole="button"
              accessibilityLabel="Add a bathroom"
              onPress={() => { haptics.tap(); router.push('/settings/bathrooms'); }}
              style={[styles.tile, styles.addTile]}
            >
              <Icon name="water-outline" size={18} color={colors.muted} />
              <Text style={[styles.tileText, { color: colors.muted }]}>Add bathrooms</Text>
            </Tap>
          )}
          <Tap
            scaleTo={0.96}
            accessibilityRole="button"
            accessibilityLabel="Add a chore"
            onPress={() => { haptics.tap(); router.push('/add-chore'); }}
            style={[styles.tile, styles.addTile]}
          >
            <Icon name="add" size={20} color={colors.muted} />
            <Text style={[styles.tileText, { color: colors.muted }]}>Add a chore</Text>
          </Tap>
        </View>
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

const styles = themed(() => StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wordmark: { fontFamily: fonts.display, fontSize: 26, color: colors.text, letterSpacing: -0.2, includeFontPadding: false },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 2, padding: 3, borderRadius: 22, borderCurve: 'continuous' as const, backgroundColor: isLight ? colors.card : 'rgba(255,255,255,0.1)' },
  bell: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  bellDot: { position: 'absolute', top: 6, right: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger, borderWidth: 1.5, borderColor: isLight ? colors.card : '#2A2140' },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, marginBottom: -6 },
  date: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.muted },
  roomNote: { fontSize: 13, color: colors.muted },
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
  awayPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: isLight ? colors.card : 'rgba(255,255,255,0.1)', borderRadius: 999, borderCurve: 'continuous' as const, paddingVertical: 5, paddingHorizontal: 10 },
  awayText: { fontSize: 12, fontWeight: '600', color: colors.muted },
  awayCard: { backgroundColor: colors.card, borderRadius: 22, borderCurve: 'continuous' as const, padding: 24, alignItems: 'center', gap: 6, marginTop: 8 },
  awayIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: soft(colors.you), alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  awayTitle: { fontSize: 30, fontWeight: '700', letterSpacing: -1, color: colors.text },
  awayBack: { fontSize: 17, color: colors.you, fontWeight: '600', marginBottom: 4 },
  barFill: { height: '100%', backgroundColor: colors.text, borderRadius: 2, borderCurve: 'continuous' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, marginTop: 8 },
  tile: {
    width: '48.8%', height: 58, borderRadius: 16, borderCurve: 'continuous' as const, paddingHorizontal: 10,
    flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: colors.card,
  },
  tileIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.iconBg, alignItems: 'center', justifyContent: 'center' },
  tileText: { fontSize: 15, fontWeight: '600', color: colors.text, letterSpacing: -0.2 },
  tileSub: { fontSize: 12, color: colors.muted, marginTop: 1 },
  tileWarn: { color: colors.warning, fontWeight: '600' },
  addTile: { backgroundColor: 'transparent', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line, justifyContent: 'center' },
}));
