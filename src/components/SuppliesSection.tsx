/**
 * Supplies on the House tab: toilet roll for each bathroom, then house
 * things. "We're out" makes it the turn of whoever's bought it least;
 * "I bought it" asks for the price (optional) and counts it.
 */
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../context/AppContext';
import { useSupplies } from './useSupplies';
import { markSupplyBought, markSupplyOut } from '../lib/db';
import { buyTally, parsePrice, supplyUsers, type Supply } from '../lib/supplies';
import { formatPrice } from '../lib/money';
import { haptics } from '../lib/haptics';
import { Icon, notify, Section, timeAgo } from './ui';
import { Tap } from './Tap';
import { colors } from './theme';

export function SuppliesSection() {
  const { user, house, members } = useApp();
  const supplies = useSupplies();
  if (!user || !house) return null;
  // Only show bathroom toilet roll to people who use that bathroom.
  const mine = supplies.filter((s) => !s.group || supplyUsers(s, house.chores, members).includes(user.uid));

  return (
    <>
      <Section right={
        <Tap scaleTo={0.94} onPress={() => { haptics.tap(); router.push('/supplies'); }} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.link}>{mine.length ? 'Edit' : 'Add'}</Text>
        </Tap>
      }>Supplies</Section>
      <View style={styles.group}>
        {mine.length === 0 ? (
          <View style={styles.row}>
            <Text style={styles.sub}>Toilet roll, bin bags, washing-up liquid: say when you&apos;re out and it&apos;s the next person&apos;s turn to buy.</Text>
          </View>
        ) : mine.map((s, i) => <SupplyRow key={s.id} supply={s} first={i === 0} />)}
      </View>
    </>
  );
}

function SupplyRow({ supply: s, first }: { supply: Supply; first: boolean }) {
  const { user, house, members } = useApp();
  const [pricing, setPricing] = useState(false);
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  if (!user || !house) return null;
  const me = { uid: user.uid, username: members.find((m) => m.uid === user.uid)?.username ?? 'Someone' };
  const nameOf = (uid: string) => (uid === user.uid ? 'You' : members.find((m) => m.uid === uid)?.username ?? 'Someone');
  const out = s.status === 'out';
  const myTurn = out && s.turnUid === user.uid;

  const sayOut = async () => {
    haptics.tap();
    setBusy(true);
    try {
      const buyer = await markSupplyOut({ house, me, members, supply: s });
      haptics.success();
      if (buyer.uid !== user.uid) notify(`${buyer.username}'s turn`, `They've been told to buy ${s.name.toLowerCase()}.`);
    } catch (e) {
      notify('Could not save', (e as Error).message);
    }
    setBusy(false);
  };
  const bought = async () => {
    let p: number | null;
    try { p = parsePrice(price); } catch (e) { return notify('Price', (e as Error).message); }
    setBusy(true);
    try {
      await markSupplyBought({ houseId: house.id, me, supply: s, price: p });
      haptics.success();
      setPricing(false);
      setPrice('');
    } catch (e) {
      notify('Could not save', (e as Error).message);
    }
    setBusy(false);
  };

  const tally = buyTally(s, nameOf);
  const status = out
    ? myTurn ? 'Your turn to buy' : `${s.turnName}'s turn to buy`
    : s.last ? `${nameOf(s.last.uid)} bought it ${timeAgo(s.last.at)}${s.last.price ? ` · ${formatPrice(s.last.price)}` : ''}` : 'Not bought through Rotawise yet';

  return (
    <View style={[styles.rowWrap, !first && styles.divider]}>
      <View style={styles.row}>
        <View style={[styles.icon, myTurn && { backgroundColor: colors.you }]}>
          <Icon name={s.group ? 'water-outline' : 'cart-outline'} size={17} color={myTurn ? colors.inverse : colors.brand} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>{s.name}{s.group ? <Text style={styles.where}> · {s.group.replace(/ bathroom$/i, '')}</Text> : null}</Text>
          <Text style={[styles.sub, out && styles.warn]} numberOfLines={1}>{status}</Text>
          {!!tally && <Text style={styles.tally} numberOfLines={1}>Bought: {tally}</Text>}
        </View>
        {!pricing && (
          <Tap
            scaleTo={0.94}
            disabled={busy}
            accessibilityRole="button"
            onPress={out ? () => { haptics.tap(); setPricing(true); } : sayOut}
            style={[styles.btn, out && { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.btnText, out && { color: colors.primaryText }]}>{out ? 'I bought it' : 'We’re out'}</Text>
          </Tap>
        )}
      </View>
      {pricing && (
        <View style={styles.priceRow}>
          <Text style={[styles.sub, { flex: 1 }]}>How much? (optional)</Text>
          <TextInput
            value={price}
            onChangeText={setPrice}
            placeholder="£0.00"
            placeholderTextColor={colors.faint}
            keyboardType="decimal-pad"
            style={styles.input}
            maxLength={6}
            accessibilityLabel="Price"
            autoFocus
          />
          <Tap scaleTo={0.94} disabled={busy} accessibilityRole="button" onPress={bought} style={[styles.btn, { backgroundColor: colors.primary }]}>
            <Text style={[styles.btnText, { color: colors.primaryText }]}>Done</Text>
          </Tap>
          <Tap scaleTo={0.94} accessibilityRole="button" accessibilityLabel="Cancel" hitSlop={8} onPress={() => { setPricing(false); setPrice(''); }}>
            <Icon name="close" size={18} color={colors.muted} />
          </Tap>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  link: { fontSize: 15, color: colors.brand },
  group: { backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden', marginTop: 8 },
  rowWrap: { paddingVertical: 11, paddingHorizontal: 14, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  icon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.iconBg, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '500', color: colors.text },
  where: { fontSize: 14, color: colors.muted, fontWeight: '400' },
  sub: { fontSize: 13, color: colors.muted, marginTop: 1 },
  warn: { color: colors.warning, fontWeight: '600' },
  tally: { fontSize: 12, color: colors.faint, marginTop: 1 },
  btn: { backgroundColor: colors.cardRaised, borderRadius: 999, borderCurve: 'continuous', paddingVertical: 7, paddingHorizontal: 12 },
  btnText: { fontSize: 13, fontWeight: '700', color: colors.text },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 46 },
  input: { width: 80, backgroundColor: colors.cardRaised, color: colors.text, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7, fontSize: 15 },
});
