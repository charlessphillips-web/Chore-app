import { useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChoreIcon } from '../../components/ChoreIcon';
import { useApp } from '../../context/AppContext';
import { haptics } from '../../lib/haptics';
import { sendBackChore, verifyChore } from '../../lib/db';
import { jpegUri } from '../../lib/photos';
import { checkProgress, effectiveStatus, needsCheckBy, needsRedo, redoReason, REDO_REASONS, timeLeft } from '../../lib/review';
import type { ChoreLog } from '../../lib/types';
import { Button, Card, Chip, ChipRow, Icon, Input, Loading, notify, Screen, Section, Title, timeAgo } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { toast } from '../../components/Celebration';

import { periodStart } from '../../lib/period';
import { colors, soft, space, type, themed } from '../../components/theme';
import { Tap } from '../../components/Tap';
import { LinearGradient } from 'expo-linear-gradient';
import { SkeletonList } from '../../components/Skeleton';
import { Item } from '../../components/Motion';

type IconName = React.ComponentProps<typeof Icon>['name'];

/** Photos waiting for a check. One housemate's decision is enough; then it disappears. */
export default function Checks() {
  const { user, profile, house, logs, houseLoaded } = useApp();
  if (!user || !profile || !house) return <Loading />;
  if (!houseLoaded) return <Screen><Title>Checks</Title><SkeletonList rows={3} /></Screen>;

  const toCheck = logs.filter((l) => needsCheckBy(l, user.uid));
  const minePending = logs.filter((l) => l.userId === user.uid && effectiveStatus(l) === 'pending');

  const since = periodStart(new Date(), house.reset).getTime();
  const checkedByMe = logs.filter((l) => l.at >= since && l.checks.includes(user.uid)).length;

  return (
    <Screen>
      <Title>Checks</Title>
      <Text style={styles.count}>{toCheck.length ? `${toCheck.length} to check` : 'All caught up'}</Text>

      {toCheck.length === 0 ? (
        <>
          <View style={styles.empty}>
            <View style={styles.emptyIcon}><Icon name="checkmark" size={30} color={colors.success} /></View>
            <Text style={styles.emptyTitle}>Nothing to check</Text>
            <Text style={[type.small, { textAlign: 'center' }]}>
              {checkedByMe > 0
                ? <>You&apos;ve checked <Text style={{ color: colors.text, fontWeight: '600' }}>{checkedByMe}</Text> chore{checkedByMe === 1 ? '' : 's'} this period.</>
                : 'When someone logs a chore, its photo shows up here.'}
            </Text>
          </View>
          <Section>How checks work</Section>
          <Card style={{ gap: 10, marginTop: 8 }}>
            <HowRow icon="camera-outline" text="Someone logs a chore with a photo" />
            <HowRow icon="eye-outline" text="Two housemates check it (one in a 2-person house)" />
            <HowRow icon="checkmark" text="Then it counts" />
            <HowRow icon="time-outline" text="No check in 24 hours? It counts anyway" />
          </Card>
        </>
      ) : (
        toCheck.map((l, i) => <Item key={l.id} index={i}><CheckCard log={l} reviewer={{ uid: user.uid, username: profile.username }} /></Item>)
      )}

      {minePending.length > 0 && (
        <>
          <Section>Yours, waiting</Section>
          <Card style={{ marginTop: 8 }}>
            {minePending.map((l, i) => (
              <View key={l.id} style={[styles.mineRow, i > 0 && styles.divider]}>
                <ChoreIcon choreKey={l.choreKey} size={28} />
                <View style={{ flex: 1 }}>
                  <Text style={type.body} numberOfLines={1}>{l.choreName}</Text>
                  <Text style={type.small}>{timeLeft(l.at)}</Text>
                </View>
                <Dots done={checkProgress(l).done} needed={checkProgress(l).needed} />
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}

function HowRow({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Icon name={icon} size={18} color={colors.muted} />
      <Text style={[type.body, { fontSize: 14, flex: 1 }]}>{text}</Text>
    </View>
  );
}

/** ▬ ▭  = 1 of 2 checks. */
function Dots({ done, needed }: { done: number; needed: number }) {
  return (
    <View style={styles.dots} accessibilityLabel={`${done} of ${needed} checks`}>
      {Array.from({ length: needed }, (_, i) => <View key={i} style={[styles.dot, i < done && styles.dotOn]} />)}
    </View>
  );
}

function CheckCard({ log, reviewer }: { log: ChoreLog; reviewer: { uid: string; username: string } }) {
  const { house, members } = useApp();
  const [busy, setBusy] = useState<'verify' | 'back' | null>(null);
  const [sendingBack, setSendingBack] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState('');
  // "Looks good" slides the card away straight away; it comes back if saving fails.
  const [gone, setGone] = useState(false);
  const [slide] = useState(() => new Animated.Value(0));

  function verify() {
    haptics.success();
    setBusy('verify');
    Animated.timing(slide, { toValue: 1, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => setGone(true));
    verifyChore(house!.id, log.id, reviewer)
      .then((r) => toast(r.done < r.needed ? `Checked · ${r.needed - r.done} more housemate to go` : `Checked · ${log.username}'s ${log.choreName.toLowerCase()} counts`))
      .catch((e) => {
        slide.setValue(0);
        setGone(false);
        setBusy(null);
        notify('Could not save', (e as Error).message);
      });
  }
  async function sendBack() {
    if (!reason) return;
    setBusy('back');
    try {
      await sendBackChore(house!, log.id, reviewer, redoReason(reason, note), members);
    } catch (e) {
      notify('Could not send back', (e as Error).message);
      setBusy(null);
    }
  }

  const who = members.find((m) => m.uid === log.userId);
  const prog = checkProgress(log);
  if (gone) return null;
  return (
    <Animated.View style={{ opacity: slide.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [0, 80] }) }] }}>
    <View style={{ gap: 12 }}>
      <Tap
        scaleTo={0.985}
        onPress={() => router.push({ pathname: '/photo/[logId]', params: { logId: log.id } })}
        accessibilityRole="imagebutton"
        accessibilityLabel={`Photo of ${log.choreName} by ${log.username}. Open full size`}
        style={styles.photoWrap}
      >
        {log.beforePhoto ? (
          <View style={{ flexDirection: 'row', gap: 2 }}>
            {[['Before', log.beforePhoto], ['After', log.photoThumb]].map(([label, data]) => (
              <View key={label} style={{ flex: 1 }}>
                {data ? <Image source={{ uri: jpegUri(data) }} style={[styles.photo, { aspectRatio: 3 / 5 }]} resizeMode="cover" />
                  : <View style={[styles.photo, { aspectRatio: 3 / 5, backgroundColor: colors.cardRaised }]} />}
                <Text style={styles.ba}>{label}</Text>
              </View>
            ))}
          </View>
        ) : log.photoThumb ? (
          <Image source={{ uri: jpegUri(log.photoThumb) }} style={styles.photo} resizeMode="cover" />
        ) : (
          <View style={[styles.photo, { backgroundColor: colors.cardRaised }]} />
        )}
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.85)']} style={styles.overlay} pointerEvents="none">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Avatar avatar={who?.avatar} name={log.username} size={30} />
            <View style={{ flex: 1 }}>
              <Text style={styles.chore} numberOfLines={1}>{log.choreName}</Text>
              <Text style={styles.by} numberOfLines={1}>
                {log.username}{log.creditToName ? ` for ${log.creditToName}` : ''} · {timeAgo(log.at)}
              </Text>
            </View>
          </View>
          {log.note && <Text style={styles.noteOver} numberOfLines={2}>{log.note}</Text>}
        </LinearGradient>
      </Tap>
      <Text style={styles.meta}>
        {prog.needed > 1 ? `${prog.done} of ${prog.needed} checks${log.checkNames.length ? ` (${log.checkNames.join(', ')})` : ''} · ` : ''}counts automatically in {timeLeft(log.at).replace(' left', '')}
      </Text>
        {!sendingBack ? (
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button title="Send back" icon="arrow-undo" variant="secondary" style={{ flex: 1, paddingHorizontal: 10 }} onPress={() => setSendingBack(true)} disabled={!!busy} />
            <Button title="Looks good" icon="checkmark" variant="success" style={{ flex: 1, paddingHorizontal: 10 }} onPress={verify} loading={busy === 'verify'} disabled={!!busy} />
          </View>
        ) : (
          <View style={{ gap: space.sm }}>
            <Text style={type.body}>Why does it need redoing?</Text>
            <ChipRow>
              {REDO_REASONS.map((r) => (
                <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
              ))}
            </ChipRow>
            <Input value={note} onChangeText={setNote} placeholder="Add a note (optional)" maxLength={100} />
            <Text style={type.small}>
              {reason && !needsRedo(reason)
                ? `It won't count, and there's nothing for ${log.username} to redo.`
                : `It won't count, and goes back to ${log.username} to redo.`}
            </Text>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button title="Cancel" variant="ghost" style={{ flex: 1 }} onPress={() => setSendingBack(false)} disabled={!!busy} />
              <Button title="Send back" icon="arrow-undo" variant="danger" style={{ flex: 1 }} onPress={sendBack} loading={busy === 'back'} disabled={!reason || !!busy} />
            </View>
          </View>
        )}
    </View>
    </Animated.View>
  );
}

const styles = themed(() => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { fontSize: 14, fontWeight: '500', color: colors.muted },
  photoWrap: { borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden' },
  photo: { width: '100%', aspectRatio: 4 / 5 },
  overlay: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 70, paddingHorizontal: 14, paddingBottom: 14, gap: 8 },
  chore: { color: '#FFFFFF', fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  by: { color: 'rgba(255,255,255,0.8)', fontSize: 14 },
  noteOver: { color: '#FFFFFF', fontSize: 15, lineHeight: 20 },
  ba: {
    position: 'absolute', left: 10, top: 10, fontSize: 12, fontWeight: '600', color: '#FFFFFF', backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 8, borderCurve: 'continuous' as const, paddingVertical: 3, paddingHorizontal: 8, overflow: 'hidden',
  },
  meta: { fontSize: 13, color: colors.muted, textAlign: 'center' },
  enlarge: {
    position: 'absolute', left: 10, top: 10, fontSize: 11, color: '#FFFFFF', backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 8, borderCurve: 'continuous' as const, paddingVertical: 3, paddingHorizontal: 8, overflow: 'hidden',
  },
  empty: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 18, gap: 8 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: soft(colors.success), alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontSize: 20, fontWeight: '600', color: colors.text },
  mineRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 18, height: 5, borderRadius: 3, borderCurve: 'continuous' as const, backgroundColor: colors.line },
  dotOn: { backgroundColor: colors.text },
}));
