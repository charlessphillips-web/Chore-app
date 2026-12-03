/**
 * "Sam says you did hoovering together": claim your share of the points, or
 * say it wasn't you. Shown on Home until you answer. See lib/together.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '../context/AppContext';
import { claimHelp } from '../lib/db';
import { canClaim, pointsLabel } from '../lib/together';
import { periodKey } from '../lib/period';
import { haptics } from '../lib/haptics';
import { lower } from '../lib/pushMessages';
import { Icon, notify } from './ui';
import { Tap } from './Tap';
import { toast } from './Celebration';
import { colors, themed } from './theme';

const KEY = 'rotawise.helpDismissed';

export function HelpedCard() {
  const { user, house, members, logs } = useApp();
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => v && setDismissed(JSON.parse(v) as string[])).catch(() => {});
  }, []);
  if (!user || !house) return null;
  const me = members.find((m) => m.uid === user.uid);
  const period = periodKey(new Date(), house.reset);
  const list = logs.filter((l) => canClaim(l, user.uid, period) && !dismissed.includes(l.id));
  if (!me || list.length === 0) return null;

  const dismiss = (id: string) => {
    const next = [...dismissed, id].slice(-50);
    setDismissed(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  };

  return (
    <View style={styles.card}>
      {list.map((l, i) => (
        <View key={l.id} style={[styles.row, i > 0 && styles.divider]}>
          <View style={styles.icon}><Icon name="people" size={16} color={colors.inverse} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{l.username} says you did {lower(l.choreName)} together</Text>
            <Text style={styles.sub}>{pointsLabel(l.points)} each</Text>
          </View>
          <Tap scaleTo={0.94} accessibilityRole="button" disabled={busy === l.id} style={styles.btn}
            onPress={async () => {
              haptics.tap();
              setBusy(l.id);
              try {
                const share = await claimHelp(house, l, me);
                haptics.success();
                toast(`+${pointsLabel(share)}`);
              } catch (e) {
                notify('Could not claim', (e as Error).message);
              }
              setBusy(null);
            }}>
            <Text style={styles.btnText}>Claim</Text>
          </Tap>
          <Tap scaleTo={0.9} accessibilityRole="button" accessibilityLabel="Not me" hitSlop={8} onPress={() => { haptics.tap(); dismiss(l.id); }}>
            <Text style={styles.no}>Not me</Text>
          </Tap>
        </View>
      ))}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  icon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.you, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '600', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 1 },
  btn: { backgroundColor: colors.primary, borderRadius: 999, borderCurve: 'continuous', paddingVertical: 7, paddingHorizontal: 13 },
  btnText: { fontSize: 13, fontWeight: '700', color: colors.primaryText },
  no: { fontSize: 13, color: colors.muted },
}));
