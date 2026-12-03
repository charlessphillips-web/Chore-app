import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../context/AppContext';
import { createParty } from '../../lib/db';
import { PARTY_JOBS } from '../../lib/party';
import { SIZE_NAMES } from '../../lib/chores';
import { haptics } from '../../lib/haptics';
import { Button, Chip, ChipRow, ErrorText, Icon, Input, Label, Loading, Screen, Subtitle, Title, Toggle } from '../../components/ui';
import { Tap } from '../../components/Tap';
import { colors, themed } from '../../components/theme';

/** Start a party clean-up: pick the jobs, who hosted, and whether only the hosts clean. */
export default function NewParty() {
  const { user, profile, house, members } = useApp();
  const [name, setName] = useState('Party clean-up');
  const [picked, setPicked] = useState<string[]>(() => PARTY_JOBS.filter((j) => j.on).map((j) => j.id));
  const [hosts, setHosts] = useState<string[]>(() => (user ? [user.uid] : []));
  const [hostsOnly, setHostsOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  if (!user || !profile || !house) return <Loading />;

  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const jobs = PARTY_JOBS.filter((j) => picked.includes(j.id));
  const points = jobs.reduce((n, j) => n + j.size, 0);

  const start = async () => {
    setError(null);
    setSaving(true);
    try {
      const id = await createParty({ house, me: { uid: user.uid, username: profile.username }, members, name, jobs, hosts, hostsOnly });
      haptics.success();
      router.replace({ pathname: '/party/[id]', params: { id } });
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <Screen edges={['left', 'right']}>
      <Title>Party clean-up</Title>
      <Subtitle>
        Pick the jobs. Everyone claims one, does it, and logs it with a photo. Each job has a fixed size, so nobody argues about
        what it&apos;s worth.
      </Subtitle>

      <Input value={name} onChangeText={setName} maxLength={40} accessibilityLabel="Name" placeholder="e.g. Saturday's party" />

      <Label>Jobs · {jobs.length} picked · {points} points in total</Label>
      <View style={styles.group}>
        {PARTY_JOBS.map((j, i) => {
          const on = picked.includes(j.id);
          return (
            <Tap key={j.id} scaleTo={0.98} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
              onPress={() => { haptics.select(); setPicked(toggle(picked, j.id)); }}
              style={[styles.row, i > 0 && styles.divider]}>
              <View style={[styles.box, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                {on && <Icon name="checkmark" size={14} color={colors.primaryText} />}
              </View>
              <Text style={[styles.name, !on && { color: colors.muted }]}>{j.name}</Text>
              <Text style={styles.size}>{SIZE_NAMES[j.size]} · {j.size}</Text>
            </Tap>
          );
        })}
      </View>

      <Label>Who hosted?</Label>
      <ChipRow>
        {members.map((m) => (
          <Chip key={m.uid} label={m.uid === user.uid ? 'You' : m.username} selected={hosts.includes(m.uid)} onPress={() => setHosts(toggle(hosts, m.uid))} />
        ))}
      </ChipRow>
      <View style={[styles.group, styles.row]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>Hosts only</Text>
          <Text style={styles.sub}>Only the hosts can claim jobs. Everyone else is off the hook.</Text>
        </View>
        <Toggle value={hostsOnly} onValueChange={setHostsOnly} accessibilityLabel="Hosts only" />
      </View>

      <ErrorText>{error}</ErrorText>
      <Button title={`Start clean-up · ${jobs.length} jobs`} onPress={start} loading={saving} disabled={jobs.length === 0} />
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  group: { backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  box: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: colors.faint, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, fontSize: 16, color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  size: { fontSize: 13, color: colors.muted },
}));
