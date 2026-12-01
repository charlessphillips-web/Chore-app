import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../context/AppContext';
import { useDebts } from '../components/useDebts';
import { owedFor, settleUp } from '../lib/debts';
import { formatPrice } from '../lib/money';
import { haptics } from '../lib/haptics';
import { Icon, Loading, Screen, Section, Subtitle, Title } from '../components/ui';
import { Tap } from '../components/Tap';
import { colors, soft } from '../components/theme';

/**
 * Everything owed in the house, and the fewest payments that would clear it
 * (like Splitwise). Paying is done outside Rotawise; each deal is marked paid
 * on its own page.
 */
export default function SettleUp() {
  const { user } = useApp();
  const debts = useDebts();
  if (!user) return <Loading />;
  const now = new Date().getTime();
  const plan = settleUp(debts);
  const name = (uid: string, n: string) => (uid === user.uid ? 'You' : n);
  const pays = (uid: string) => (uid === user.uid ? 'pay' : 'pays');
  const owes = (uid: string) => (uid === user.uid ? 'owe' : 'owes');

  return (
    <Screen edges={['left', 'right']}>
      <Title>Settle up</Title>
      {debts.length === 0 ? (
        <Subtitle>Nobody owes anybody. Nice.</Subtitle>
      ) : (
        <>
          <Subtitle>The fewest payments that clear everything. Pay outside Rotawise (cash, Monzo, PayPal), then mark each deal paid.</Subtitle>
          <View style={styles.group}>
            {plan.map((t, i) => (
              <View key={`${t.from}-${t.to}`} style={[styles.row, i > 0 && styles.divider]}>
                <View style={[styles.icon, { backgroundColor: soft(t.from === user.uid ? colors.warning : colors.brand) }]}>
                  <Icon name="arrow-forward" size={17} color={t.from === user.uid ? colors.warning : colors.brand} />
                </View>
                <Text style={[styles.title, { flex: 1 }]}>
                  {name(t.from, t.fromName)} {pays(t.from)} {t.to === user.uid ? 'you' : t.toName}
                </Text>
                <Text style={styles.amount}>{formatPrice(t.amount)}</Text>
              </View>
            ))}
          </View>

          <Section>Every deal</Section>
          <View style={styles.group}>
            {debts.map((d, i) => (
              <Tap key={d.offerId} scaleTo={0.98} accessibilityRole="button"
                onPress={() => { haptics.tap(); router.push({ pathname: '/offer/[id]', params: { id: d.offerId } }); }}
                style={[styles.row, i > 0 && styles.divider]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{name(d.from, d.fromName)} {owes(d.from)} {d.to === user.uid ? 'you' : d.toName} {formatPrice(d.amount)}</Text>
                  <Text style={styles.sub}>{d.chore} · {owedFor(d.since, now)}</Text>
                </View>
                <Icon name="chevron-forward" size={16} color={colors.faint} />
              </Tap>
            ))}
          </View>
          <Text style={styles.sub}>Until a deal&apos;s paid, whoever did the chore keeps its points.</Text>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden', marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  icon: { width: 32, height: 32, borderRadius: 9, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '500', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  amount: { fontSize: 17, fontWeight: '700', color: colors.text },
});
