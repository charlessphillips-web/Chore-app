import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { goBackOrHome } from '../lib/nav';
import { useApp } from '../context/AppContext';
import { setAways } from '../lib/db';
import { addAway, makeAway } from '../lib/away';
import { toDobString } from '../lib/dob';
import { haptics } from '../lib/haptics';
import { Button, ErrorText, Loading, Screen, Title } from '../components/ui';
import { colors, themed } from '../components/theme';

/** The Away toggle on Home: "When are you back?" in one tap. */
export default function AwayQuick() {
  const { user, house, members } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [chosen, setChosen] = useState(0);
  if (!user || !house) return <Loading />;

  const today = new Date();
  const plus = (n: number) => { const d = new Date(today); d.setDate(d.getDate() + n); return d; };
  const sunday = plus((7 - today.getDay()) % 7);
  const day = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const options = [
    { label: 'Just today', sub: day(today), last: today },
    ...(today.getDay() === 0 ? [] : [{ label: 'The weekend', sub: `Till ${day(sunday)}`, last: sunday }]),
    { label: 'A week', sub: `Till ${day(plus(6))}`, last: plus(6) },
    { label: 'Two weeks', sub: `Till ${day(plus(13))}`, last: plus(13) },
  ];

  async function pause() {
    const last = options[chosen].last;
    const a = makeAway(toDobString(today), toDobString(last), new Date().getTime());
    if (typeof a === 'string') return setError(a);
    setBusy(true);
    try {
      const me = members.find((m) => m.uid === user!.uid);
      await setAways(house!.id, user!.uid, addAway(me?.aways, a));
      haptics.success();
      goBackOrHome();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: '' }} />
      <Title>Going away?</Title>
      <Text style={styles.explain}>
        While you&apos;re away you won&apos;t be asked to do any chores, and your fair share of the points shrinks for the days you&apos;re gone, so nobody holds it against you. You can come back early any time.
      </Text>
      <View style={styles.dates}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sub}>From</Text>
          <Text style={styles.label}>Today</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.sub}>To</Text>
          <Text style={styles.label}>{day(options[chosen].last)}</Text>
        </View>
      </View>
      <View style={styles.card}>
        {options.map((o, i) => (
          <Pressable key={o.label} disabled={busy} onPress={() => setChosen(i)} accessibilityRole="radio" accessibilityState={{ selected: chosen === i }} accessibilityLabel={o.label}
            style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && { backgroundColor: colors.cardRaised }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>{o.label}</Text>
              <Text style={styles.sub}>{o.sub}</Text>
            </View>
            <Text style={[styles.go, chosen !== i && { opacity: 0 }]}>✓</Text>
          </Pressable>
        ))}
        <Pressable onPress={() => router.replace('/settings/away')} accessibilityRole="button" accessibilityLabel="Pick dates"
          style={({ pressed }) => [styles.row, styles.divider, pressed && { backgroundColor: colors.cardRaised }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Pick dates</Text>
            <Text style={styles.sub}>Going later, or for longer</Text>
          </View>
          <Text style={styles.go}>›</Text>
        </Pressable>
      </View>
      <ErrorText>{error}</ErrorText>
      <Button title="Pause my turns" onPress={pause} loading={busy} />
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 18, borderCurve: 'continuous' as const, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  label: { fontSize: 17, fontWeight: '600', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  explain: { fontSize: 15, lineHeight: 21, color: colors.muted, marginBottom: 12 },
  dates: { flexDirection: 'row', gap: 12, backgroundColor: colors.card, borderRadius: 18, borderCurve: 'continuous' as const, padding: 16, marginBottom: 12 },
  go: { fontSize: 24, color: colors.muted },
}));
