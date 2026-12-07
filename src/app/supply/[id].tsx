import { useState } from 'react';
import { Image, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../../context/AppContext';
import { useSupplies } from '../../components/useSupplies';
import { markSupplyBought, markSupplyOut } from '../../lib/db';
import { buyTally, parsePrice } from '../../lib/supplies';
import { formatPrice } from '../../lib/money';
import { jpegUri, takeBeforePhoto } from '../../lib/photos';
import { agoShort } from '../../lib/rooms';
import { haptics } from '../../lib/haptics';
import { isPermissionError } from '../../lib/permissionError';
import { Button, ErrorText, Loading, notify, Screen, Subtitle, Title } from '../../components/ui';
import { colors, themed } from '../../components/theme';

/**
 * One supply: a bathroom's toilet roll (from the bathroom's page) or a kitchen
 * supply (its tile on Home). "We're out" makes it the turn of whoever's bought
 * it least; "I bought it" needs a photo of it (and the price, if you like).
 */
export default function SupplyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, house, members, blocked } = useApp();
  const supplies = useSupplies();
  const [photo, setPhoto] = useState<string | null>(null);
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState<'out' | 'photo' | 'save' | null>(null);
  const [error, setError] = useState<{ text: string; settings: boolean } | null>(null);
  const fail = (e: unknown) => setError({ text: (e as Error).message, settings: isPermissionError(e) });
  const s = supplies.find((x) => x.id === id);
  if (!user || !house || !s) return <Loading />;

  const me = { uid: user.uid, username: members.find((m) => m.uid === user.uid)?.username ?? 'Someone' };
  const nameOf = (uid: string) => (uid === user.uid ? 'You' : members.find((m) => m.uid === uid)?.username ?? 'Someone');
  const now = new Date().getTime();
  const out = s.status === 'out';
  const myTurn = out && s.turnUid === user.uid;
  const tally = buyTally(s, nameOf);

  const sayOut = async () => {
    setError(null);
    setBusy('out');
    try {
      const buyer = await markSupplyOut({ house, me, members, supply: s });
      haptics.success();
      if (buyer.uid !== user.uid) notify(`${buyer.username}'s turn`, `They’ve been told to buy ${s.name.toLowerCase()}.`);
    } catch (e) {
      fail(e);
    }
    setBusy(null);
  };
  const snap = async () => {
    setError(null);
    setBusy('photo');
    try {
      const p = await takeBeforePhoto(false);
      if (p) setPhoto(p);
    } catch (e) {
      fail(e);
    }
    setBusy(null);
  };
  const save = async () => {
    if (!photo) return;
    let p: number | null;
    try { p = parsePrice(price); } catch (e) { return fail(e); }
    setError(null);
    setBusy('save');
    try {
      await markSupplyBought({ houseId: house.id, me, supply: s, price: p, photo });
      haptics.success();
      router.back();
    } catch (e) {
      fail(e);
      setBusy(null);
    }
  };

  return (
    <Screen edges={['left', 'right']}>
      <Title>{s.name}</Title>
      <Subtitle>{s.group ?? 'Shared by the whole house'}</Subtitle>

      <View style={styles.card}>
        <Text style={[styles.status, out && { color: myTurn ? colors.you : colors.warning }]}>
          {out ? (myTurn ? 'Your turn to buy' : `${s.turnName}'s turn to buy`) : 'Stocked'}
        </Text>
        {out && s.outByName && <Text style={styles.sub}>{s.outByName} said we&apos;re out{s.outAt ? ` · ${agoShort(s.outAt, now)}` : ''}</Text>}
        {!!tally && <Text style={styles.sub}>Bought: {tally}</Text>}
      </View>

      {!out && <Button title="We’re out" icon="alert-circle-outline" variant="secondary" onPress={sayOut} loading={busy === 'out'} />}

      {out && (
        <>
          {photo ? (
            <Image source={{ uri: jpegUri(photo) }} style={styles.photo} resizeMode="cover" />
          ) : null}
          <Button title={photo ? 'Retake photo' : 'I bought it: take a photo'} icon="camera-outline" variant={photo ? 'secondary' : 'primary'} onPress={snap} loading={busy === 'photo'} />
          {photo && (
            <>
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>How much? (optional)</Text>
                <TextInput value={price} onChangeText={setPrice} placeholder="£0.00" placeholderTextColor={colors.faint}
                  keyboardType="decimal-pad" maxLength={6} style={styles.input} accessibilityLabel="Price" />
              </View>
              <Button title="Save" icon="checkmark" onPress={save} loading={busy === 'save'} />
            </>
          )}
        </>
      )}
      <ErrorText settings={error?.settings}>{error?.text}</ErrorText>

      {s.last && (
        <View style={styles.card}>
          <Text style={styles.sub}>
            Last bought by {nameOf(s.last.uid)} · {agoShort(s.last.at, now)}{s.last.price ? ` · ${formatPrice(s.last.price)}` : ''}
          </Text>
          {s.last.photo && !blocked.includes(s.last.uid) ? <Image source={{ uri: jpegUri(s.last.photo) }} style={styles.lastPhoto} resizeMode="cover" /> : null}
        </View>
      )}
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous', padding: 14, gap: 6 },
  status: { fontSize: 20, fontWeight: '700', color: colors.text },
  sub: { fontSize: 14, color: colors.muted },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 16, borderCurve: 'continuous', backgroundColor: colors.card },
  lastPhoto: { width: '100%', aspectRatio: 4 / 3, borderRadius: 12, borderCurve: 'continuous', marginTop: 4 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  priceLabel: { flex: 1, fontSize: 15, color: colors.muted },
  input: { width: 100, backgroundColor: colors.card, color: colors.text, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
}));
