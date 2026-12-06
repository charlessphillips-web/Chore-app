import { useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { goBackOrHome } from '../../lib/nav';
import { useApp } from '../../context/AppContext';
import { cancelRequest, logChore, NOTE_MAX, streakAfterLog, nudgeChore, requestChore } from '../../lib/db';
import { nudgeState } from '../../lib/nudge';
import { haptics } from '../../lib/haptics';
import { celebration } from '../../lib/celebrate';
import { fairShareOf } from '../../lib/away';
import { seedStreak } from '../../lib/streak';
import { bathroomUsers, choreSize, type HouseChore } from '../../lib/chores';
import { partyChoreKey } from '../../lib/party';
import { useParty } from '../../components/useParties';
import { celebrate, toast } from '../../components/Celebration';
import { openTaskCounts, pickAssignee } from '../../lib/assign';
import { jpegUri, takeBeforePhoto, takeChorePhoto, type ChorePhoto } from '../../lib/photos';
import { isPermissionError } from '../../lib/permissionError';
import { formatPrice } from '../../lib/money';
import { Button, Card, Chip, ChipRow, confirm, ErrorText, backHeader, Icon, Input, Loading, notify, Screen, Subtitle, timeAgo, Title } from '../../components/ui';
import { MAX_HELPERS, pointsLabel, shareOf } from '../../lib/together';
import { colors, radius, space, type, themed } from '../../components/theme';

type Step = 'choose' | 'done' | 'needs';

/** Tap a chore on Home → "I've done it" (photo) or "Bins are full" (ask whoever's done least). */
export default function ChoreScreen() {
  const { key, requestId, party: partyId, job: jobId } = useLocalSearchParams<{ key: string; requestId?: string; party?: string; job?: string }>();
  const { user, profile, house, members, openRequests, offers, isAdmin } = useApp();
  // A party clean-up job (see lib/party): logged like a chore, at its fixed size.
  const party = useParty(partyId);
  const partyJob = party?.jobs.find((j) => j.id === jobId) ?? null;
  const [step, setStep] = useState<Step>(requestId || partyId ? 'done' : 'choose');
  const [photo, setPhoto] = useState<ChorePhoto | null>(null);
  const [busy, setBusy] = useState<'photo' | 'save' | 'nudge' | null>(null);
  const [error, setError] = useState<{ text: string; settings: boolean } | null>(null);
  const stepRef = useRef(step);
  useEffect(() => { stepRef.current = step; }, [step]);
  /** Shows an error, unless the person has moved to another step since it started (it would be stale). */
  const fail = (e: unknown, from: Step = stepRef.current) => {
    if (stepRef.current !== from) return;
    setError({ text: (e as Error).message, settings: isPermissionError(e) });
  };
  /** Moving to another step also clears any error left over from the last one. */
  const go = (next: Step) => { setError(null); setStep(next); };
  const [note, setNote] = useState('');
  // "Did it with…": housemates who helped (points are shared).
  const [helpers, setHelpers] = useState<string[]>([]);
  // Optional "before" photo, kept on this phone until the chore is logged (max 24h).
  const [before, setBefore] = useState<{ data: string; at: number } | null>(null);
  const beforeKey = `rotawise.before.${house?.id ?? ''}.${key}`;
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(beforeKey).then((v) => {
      if (!live || !v) return;
      const b = JSON.parse(v) as { data: string; at: number };
      if (Date.now() - b.at < 24 * 3_600_000) setBefore(b);
      else AsyncStorage.removeItem(beforeKey).catch(() => {});
    }).catch(() => {});
    return () => { live = false; };
  }, [beforeKey]);
  const saveBefore = async (fromLibrary: boolean) => {
    const from = stepRef.current;
    setError(null);
    try {
      const data = await takeBeforePhoto(fromLibrary);
      if (!data) return;
      const b = { data, at: Date.now() };
      setBefore(b);
      AsyncStorage.setItem(beforeKey, JSON.stringify(b)).catch(() => {});
      haptics.success();
      return true;
    } catch (e) {
      fail(e, from);
    }
  };
  const dropBefore = () => { setBefore(null); AsyncStorage.removeItem(beforeKey).catch(() => {}); };

  const chore = useMemo<HouseChore | undefined>(() => (partyJob
    ? { key: partyChoreKey(partyJob.id), name: partyJob.name, needs: '', active: true, size: partyJob.size }
    : partyId ? undefined : house?.chores.find((c) => c.key === key)), [partyJob, partyId, house, key]);
  const assignee = useMemo(
    () => (user && chore && house
      ? pickAssignee(members, user.uid, 'overall', chore.key, chore.group ? bathroomUsers(chore.group, house.chores, members) : chore.users, openTaskCounts(openRequests))
      : null),
    [members, user, chore, openRequests, house],
  );

  if (!user || !profile || !house || (partyId && party === undefined)) return <Loading />;
  if (partyJob?.logId) return <Screen edges={['left', 'right']}><Title>{partyJob.name}</Title><Subtitle>Already done by {partyJob.byName}.</Subtitle></Screen>;
  if (!chore) return <Screen edges={['left', 'right']}><Title>Chore not found</Title></Screen>;

  // A request for this chore that doing it would close.
  const request =
    openRequests.find((r) => r.id === requestId) ??
    openRequests.find((r) => r.choreKey === chore.key && r.assignedTo === user.uid) ??
    openRequests.find((r) => r.choreKey === chore.key);
  // An agreed offer: either you're doing it for someone, or someone's doing yours.
  const offer = offers.find((o) => o.status !== 'open' && (o.id === request?.id || o.id === request?.offerId));
  const doingForSomeone = offer && offer.doerUid === user.uid ? offer : null;
  const someoneDoingMine = offer && offer.fromUid === user.uid && offer.status === 'agreed' ? offer : null;
  const openOfferForMine = offers.find((o) => o.id === request?.id && o.status === 'open' && o.fromUid === user.uid);
  const canOffer = request && request.assignedTo === user.uid && request.kind === 'needs' && !offers.some((o) => o.id === request.id);

  async function snap() {
    const from = stepRef.current;
    setError(null);
    setBusy('photo');
    try {
      const p = await takeChorePhoto();
      if (p) setPhoto(p);
    } catch (e) {
      fail(e, from);
    } finally {
      setBusy(null);
    }
  }

  /** Celebrate straight away; the photo uploads in the background (you're told if it fails). */
  function saveDone() {
    if (!photo) return;
    setError(null);
    const me = members.find((m) => m.uid === user!.uid);
    const result = streakAfterLog(me);
    logChore({
      house: house!, members, uid: user!.uid, username: profile!.username,
      chore: chore!, photo, requestId: request?.id ?? null, offer: doingForSomeone,
      note, before: before?.data ?? null,
      openOffer: offers.find((o) => o.id === request?.id && (o.status === 'open' || (o.status === 'agreed' && o.doerUid !== user!.uid))) ?? null,
      with: members.filter((m) => helpers.includes(m.uid)).map((m) => ({ uid: m.uid, username: m.username })),
      party: partyJob && party ? { id: party.id, jobId: partyJob.id, points: partyJob.size } : null,
    })
      .then(() => AsyncStorage.removeItem(beforeKey).catch(() => {}))
      .catch((e) => notify('That chore didn’t save', `${(e as Error).message} Please log it again.`));
    goBackOrHome();
    if (doingForSomeone) {
      haptics.success();
      toast(`Done for ${doingForSomeone.fromName}. You get paid once it's checked.`);
    } else {
      const pts = (m: { points?: number; totalCompleted: number }) => m.points ?? m.totalCompleted;
      celebrate(celebration({
        mine: me ? pts(me) : 0,
        total: members.reduce((n, m) => n + pts(m), 0),
        people: members.length,
        fair: fairShareOf(user!.uid, members),
        streak: { weeks: result.streak.weeks, grew: (seedStreak(me?.streak, me?.lastCompletedAt)?.weeks ?? 0) !== result.streak.weeks, milestone: result.milestone },
        points: shareOf(choreSize(chore!), helpers.length + 1),
        choreKey: chore!.key,
      }));
    }
  }

  async function sendNeeds() {
    setError(null);
    setBusy('save');
    try {
      const { assignee: who, notified } = await requestChore({
        house: house!, members, chore: chore!, requester: { uid: user!.uid, username: profile!.username }, openRequests,
      });
      notify(
        'Sent',
        notified
          ? `${who.username} has been notified.`
          : `Added to ${who.username}'s list. They'll see it next time they open the app.`,
      );
      goBackOrHome();
    } catch (e) {
      fail(e);
      setBusy(null);
    }
  }

  return (
    <Screen edges={['left', 'right']}>
      <Stack.Screen options={{ title: '', ...backHeader(step !== 'choose' && !requestId && !partyId ? () => go('choose') : undefined) }} />
      <Title>{chore.name}</Title>

      {step === 'choose' && (
        <>
          <Choice
            icon="checkmark-circle-outline"
            title="I've done it"
            onPress={() => go('done')}
          />
          {before ? (
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Image source={{ uri: jpegUri(before.data) }} style={styles.beforeThumb} />
              <View style={{ flex: 1 }}>
                <Text style={type.body}>Before photo saved ✓</Text>
                <Text style={type.small}>{timeAgo(before.at)}. Come back here when you&apos;re done.</Text>
              </View>
            </Card>
          ) : (
            <Choice
              icon="images-outline"
              title="Before and after"
              onPress={() => { saveBefore(false).then((ok) => ok && notify('Before photo saved', 'Do the chore, then tap it again and choose "I\'ve done it".')); }}
            />
          )}
          <Choice
            icon="notifications-outline"
            title={chore.needs}
            subtitle={
              request
                ? undefined
                : assignee
                  ? `We'll ask ${assignee.username}`
                  : members.length > 1 ? 'Nobody else can be asked right now (away, or don’t use it)' : 'Nobody else in the house yet'
            }
            onPress={() => go('needs')}
          />
          {request && request.assignedTo !== user.uid && (
            <NudgeCard
              name={request.assignedToName}
              flaggedAt={request.createdAt}
              lastNudgedAt={request.lastNudgedAt}
              busy={busy === 'nudge'}
              onNudge={async () => {
                setBusy('nudge');
                try {
                  await nudgeChore(house.id, request, { uid: user.uid, username: profile.username }, members);
                  haptics.success();
                  notify('Nudged', `${request.assignedToName} has been reminded it's their turn.`);
                } catch (e) {
                  fail(e);
                } finally {
                  setBusy(null);
                }
              }}
            />
          )}
          {request && (request.requestedBy === user.uid || isAdmin) && (
            <Button
              title={request.kind === 'redo' ? 'Cancel this redo' : 'Cancel this request'}
              variant="ghost"
              onPress={async () => {
                if (await confirm('Cancel it?', `${request.assignedToName} won't need to do it any more.`, 'Cancel it')) {
                  await cancelRequest(house.id, request.id, user.uid, members).then(() => goBackOrHome()).catch((e) => fail(e));
                }
              }}
            />
          )}
          <ErrorText settings={error?.settings}>{error?.text}</ErrorText>
        </>
      )}

      {step === 'done' && (someoneDoingMine || openOfferForMine) && (
        <>
          <Card>
            <Text style={type.body}>
              {someoneDoingMine
                ? `${someoneDoingMine.doerName} is doing this for you for ${formatPrice(someoneDoingMine.agreedPrice ?? someoneDoingMine.price)}.`
                : 'You’ve offered this chore to your housemates.'}
            </Text>
          </Card>
          <Button title="See offer" variant="secondary" onPress={() => router.replace({ pathname: '/offer/[id]', params: { id: (someoneDoingMine ?? openOfferForMine)!.id } })} />
        </>
      )}

      {step === 'done' && !someoneDoingMine && !openOfferForMine && (
        <>
          {doingForSomeone && (
            <Card>
              <Text style={type.body}>
                You&apos;re doing this for {doingForSomeone.fromName} for {formatPrice(doingForSomeone.agreedPrice ?? doingForSomeone.price)}. You keep the points until they pay you; then the points move to them.
              </Text>
            </Card>
          )}
          {request?.kind === 'redo' && request.assignedTo === user.uid && (
            <Card>
              <Text style={type.body}>{request.requestedByName} sent this back: {request.reason}</Text>
              <Button
                title="Dismiss this redo"
                variant="ghost"
                onPress={async () => {
                  if (await confirm('Dismiss this redo?', 'Use this if it was a mistake, e.g. the chore was logged twice. The sent-back chore still won’t count.', 'Dismiss')) {
                    await cancelRequest(house.id, request.id, user.uid, members).then(() => goBackOrHome()).catch((e) => fail(e));
                  }
                }}
              />
            </Card>
          )}
          <Text style={type.small}>Take a photo of the finished chore. Everyone in the house will see it.</Text>
          {photo ? (
            <View style={styles.preview}>
              <Image source={{ uri: photo.previewUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
            </View>
          ) : (
            <Pressable onPress={snap} style={[styles.preview, styles.empty]} accessibilityRole="button" accessibilityLabel="Take photo">
              <Icon name="camera-outline" size={36} color={colors.muted} />
              <Text style={type.small}>Tap to take a photo</Text>
            </Pressable>
          )}
          <Button
            title={photo ? 'Retake photo' : 'Take photo'}
            icon="camera-outline"
            variant="secondary"
            onPress={snap}
            loading={busy === 'photo'}
            disabled={busy === 'save'}
          />
          <View style={styles.beforeRow}>
            {before ? (
              <>
                <Image source={{ uri: jpegUri(before.data) }} style={styles.beforeThumb} />
                <Text style={[type.small, { flex: 1 }]}>Before photo added. Checkers see before and after.</Text>
                <Button title="Remove" variant="ghost" style={{ paddingVertical: 8, paddingHorizontal: 12 }} onPress={dropBefore} />
              </>
            ) : (
              <>
                <Icon name="images-outline" size={20} color={colors.muted} />
                <Text style={[type.small, { flex: 1 }]}>Got a before photo? Add it from your photos (optional).</Text>
                <Button title="Add" variant="ghost" style={{ paddingVertical: 8, paddingHorizontal: 12 }} onPress={() => saveBefore(true)} />
              </>
            )}
          </View>
          {!doingForSomeone && members.length > 1 && (
            <View style={{ gap: 8 }}>
              <Text style={type.small}>
                Did it with someone? {helpers.length
                  ? `The ${pointsLabel(choreSize(chore))} are shared: ${pointsLabel(shareOf(choreSize(chore), helpers.length + 1))} each. They'll be asked to confirm.`
                  : 'Pick them and you share the points.'}
              </Text>
              <ChipRow>
                {members.filter((m) => m.uid !== user.uid).map((m) => (
                  <Chip
                    key={m.uid}
                    label={m.username}
                    selected={helpers.includes(m.uid)}
                    onPress={() => setHelpers((h) => (h.includes(m.uid) ? h.filter((x) => x !== m.uid) : h.length >= MAX_HELPERS ? h : [...h, m.uid]))}
                  />
                ))}
              </ChipRow>
            </View>
          )}
          <Input
            value={note}
            onChangeText={setNote}
            placeholder="What did you do? (optional) e.g. did the oven door too"
            maxLength={NOTE_MAX}
            accessibilityLabel="Note"
          />
          <ErrorText settings={error?.settings}>{error?.text}</ErrorText>
          <Button title="Log chore" onPress={saveDone} loading={busy === 'save'} disabled={!photo || busy === 'photo'} />
          {canOffer && (
            <Button
              title="Pay a housemate to do it"
              icon="cash-outline"
              variant="ghost"
              onPress={() => router.replace({ pathname: '/offer/[id]', params: { id: request!.id } })}
            />
          )}
          {!requestId && !partyId && <Button title="Cancel" variant="ghost" onPress={() => go('choose')} />}
        </>
      )}

      {step === 'needs' && (
        <>
          <Card>
            <Text style={type.small}>This will be sent to</Text>
            <Text style={type.heading}>{assignee ? assignee.username : 'Nobody yet'}</Text>
            <Text style={type.small}>
              {assignee
                ? `${assignee.points ?? assignee.totalCompleted} points this period`
                : 'Share your house code from the House tab first.'}
            </Text>
          </Card>
          <ErrorText settings={error?.settings}>{error?.text}</ErrorText>
          <Button title={`Send: "${chore.needs}"`} onPress={sendNeeds} loading={busy === 'save'} disabled={!assignee} />
          <Button title="Cancel" variant="ghost" onPress={() => go('choose')} />
        </>
      )}
    </Screen>
  );
}

/** "Waiting on Alice · flagged 3h ago [Nudge Alice]": every 30 minutes at most, never overnight. */
function NudgeCard({ name, flaggedAt, lastNudgedAt, busy, onNudge }: {
  name: string; flaggedAt: number; lastNudgedAt: number | null; busy: boolean; onNudge: () => void;
}) {
  // Ticks, so the countdown goes down and the button comes back by itself.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(t); }, []);
  const state = nudgeState(lastNudgedAt, now);
  return (
    <Card>
      <Text style={type.body}>Waiting on {name}</Text>
      <Text style={type.small}>
        Flagged {timeAgo(flaggedAt)}{lastNudgedAt ? ` · last nudged ${timeAgo(lastNudgedAt)}` : ''}
      </Text>
      {state.kind === 'quiet' ? (
        <Text style={type.small}>Nudges are off overnight. Try again after 8am.</Text>
      ) : state.kind === 'wait' ? (
        <Text style={type.small}>You can nudge again in {state.mins} min{state.mins === 1 ? '' : 's'}.</Text>
      ) : (
        <Button title={`Nudge ${name}`} icon="hand-left-outline" variant="secondary" onPress={onNudge} loading={busy} />
      )}
    </Card>
  );
}

function Choice(p: { icon: React.ComponentProps<typeof Icon>['name']; title: string; subtitle?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.title}
      onPress={p.onPress}
      style={({ pressed }) => [styles.choice, pressed && { backgroundColor: colors.cardRaised }]}
    >
      <Icon name={p.icon} size={28} color={colors.iconFg} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={type.heading}>{p.title}</Text>
        {!!p.subtitle && <Text style={type.small}>{p.subtitle}</Text>}
      </View>
      <Icon name="chevron-forward" size={20} />
    </Pressable>
  );
}

const styles = themed(() => StyleSheet.create({
  beforeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  beforeThumb: { width: 52, height: 52, borderRadius: 8, borderCurve: 'continuous' },
  choice: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg,
    borderWidth: 1, borderColor: colors.outline, borderRadius: radius, borderCurve: 'continuous' as const, backgroundColor: colors.card,
  },
  preview: { borderRadius: radius, borderCurve: 'continuous' as const, overflow: 'hidden', aspectRatio: 4 / 3, backgroundColor: colors.card },
  empty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, gap: space.sm },
}));
