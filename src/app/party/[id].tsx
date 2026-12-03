import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../../context/AppContext';
import { useParty } from '../../components/useParties';
import { closeParty, setPartyJob } from '../../lib/db';
import { canJoin, MAX_CLAIMED, partyChoreKey, partyProgress, sortJobs, type PartyJob } from '../../lib/party';
import { SIZE_NAMES } from '../../lib/chores';
import { haptics } from '../../lib/haptics';
import { Button, confirm, Icon, Loading, notify, Screen, Subtitle, Title } from '../../components/ui';
import { Tap } from '../../components/Tap';
import { colors, themed } from '../../components/theme';

/** A party clean-up: claim a job, do it, log it with a photo. */
export default function PartyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, profile, house, members, isAdmin } = useApp();
  const party = useParty(id);
  const [busy, setBusy] = useState<string | null>(null);
  if (!user || !profile || !house || party === undefined) return <Loading />;
  if (!party) return <Screen edges={['left', 'right']}><Title>Clean-up not found</Title></Screen>;

  const me = { uid: user.uid, username: profile.username };
  const prog = partyProgress(party);
  const can = canJoin(party, user.uid);
  const hostNames = party.hosts.map((h) => (h === user.uid ? 'you' : members.find((m) => m.uid === h)?.username)).filter(Boolean);
  const holding = party.jobs.filter((j) => j.by === user.uid && !j.logId).length;

  const claim = async (j: PartyJob, on: boolean) => {
    haptics.tap();
    setBusy(j.id);
    try {
      await setPartyJob(house.id, party.id, j.id, me, on);
      if (on) haptics.success();
    } catch (e) {
      notify('Could not do that', (e as Error).message);
    }
    setBusy(null);
  };
  const logIt = (j: PartyJob) => {
    haptics.tap();
    router.push({ pathname: '/chore/[key]', params: { key: partyChoreKey(j.id), party: party.id, job: j.id } });
  };

  return (
    <Screen edges={['left', 'right']}>
      <Title>{party.name}</Title>
      <Subtitle>
        {party.hostsOnly ? `Hosts only: ${hostNames.join(', ')}.` : hostNames.length ? `Hosted by ${hostNames.join(', ')}. Anyone can help.` : 'Anyone can help.'}
        {' '}Claim up to {MAX_CLAIMED} jobs at a time, then log each one with a photo.
      </Subtitle>

      <View style={styles.progress}>
        <Text style={styles.big}>{prog.done}<Text style={styles.of}> of {prog.total} done</Text></Text>
        <View style={styles.bar}><View style={[styles.fill, { width: `${(prog.pointsDone / Math.max(1, prog.points)) * 100}%` }]} /></View>
      </View>

      <View style={styles.group}>
        {sortJobs(party.jobs, user.uid).map((j, i) => {
          const mine = j.by === user.uid;
          const done = !!j.logId;
          return (
            <View key={j.id} style={[styles.row, i > 0 && styles.divider]}>
              <View style={[styles.icon, mine && !done && { backgroundColor: colors.you }, done && { backgroundColor: 'transparent' }]}>
                <Icon
                  name={done ? 'checkmark-circle' : mine ? 'hand-left' : 'sparkles-outline'}
                  size={done ? 22 : 16}
                  color={done ? colors.success : mine ? colors.inverse : colors.iconFg}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, done && styles.doneText]}>{j.name}</Text>
                <Text style={styles.sub}>
                  {SIZE_NAMES[j.size]} · {j.size} point{j.size > 1 ? 's' : ''}
                  {done ? ` · done by ${mine ? 'you' : j.byName}` : j.by && !mine ? ` · ${j.byName}'s on it` : ''}
                </Text>
              </View>
              {!done && mine && (
                <View style={styles.actions}>
                  <Tap scaleTo={0.94} accessibilityRole="button" onPress={() => logIt(j)} style={[styles.btn, styles.primary]}>
                    <Text style={[styles.btnText, { color: colors.primaryText }]}>Done</Text>
                  </Tap>
                  <Tap scaleTo={0.9} accessibilityRole="button" accessibilityLabel="Let go of this job" hitSlop={8} disabled={busy === j.id} onPress={() => claim(j, false)}>
                    <Icon name="close" size={18} color={colors.muted} />
                  </Tap>
                </View>
              )}
              {!done && !j.by && can && (
                <Tap scaleTo={0.94} accessibilityRole="button" disabled={busy === j.id || holding >= MAX_CLAIMED}
                  onPress={() => claim(j, true)} style={[styles.btn, holding >= MAX_CLAIMED && { opacity: 0.4 }]}>
                  <Text style={styles.btnText}>Claim</Text>
                </Tap>
              )}
            </View>
          );
        })}
      </View>

      {(party.createdBy === user.uid || isAdmin) && (
        <Button
          title="Finish the clean-up"
          variant="ghost"
          onPress={async () => {
            const left = prog.total - prog.done;
            if (left && !(await confirm('Finish it?', `${left} job${left > 1 ? 's' : ''} not done will drop off the list. Points already earned stay.`, 'Finish'))) return;
            try { await closeParty(house.id, party.id); router.back(); } catch (e) { notify('Could not finish', (e as Error).message); }
          }}
        />
      )}
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  progress: { gap: 8 },
  big: { fontSize: 34, fontWeight: '700', color: colors.text, letterSpacing: -1 },
  of: { fontSize: 17, fontWeight: '400', color: colors.muted, letterSpacing: 0 },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.you, borderRadius: 3 },
  group: { backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  icon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.iconBg, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '500', color: colors.text },
  doneText: { color: colors.muted },
  sub: { fontSize: 13, color: colors.muted, marginTop: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btn: { backgroundColor: colors.cardRaised, borderRadius: 999, borderCurve: 'continuous', paddingVertical: 7, paddingHorizontal: 14 },
  primary: { backgroundColor: colors.primary },
  btnText: { fontSize: 13, fontWeight: '700', color: colors.text },
}));
