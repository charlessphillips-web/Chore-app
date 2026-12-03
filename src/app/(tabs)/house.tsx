import { Share, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../context/AppContext';
import { Feed } from '../../components/Feed';
import { YourHouseToday } from '../../components/YourHouseToday';
import { SuppliesSection } from '../../components/SuppliesSection';
import { awayDaysBetween, tillLabel } from '../../lib/away';
import { currentStreak, seedStreak } from '../../lib/streak';
import { WEB_URL } from '../../lib/legal';
import { nextCollections, scheduleLabel } from '../../lib/bins';
import { haptics } from '../../lib/haptics';
import { useDebts } from '../../components/useDebts';
import { owedFor } from '../../lib/debts';
import { formatPrice } from '../../lib/money';
import { Icon, Loading, RowButton, Screen, Section, Title } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { Tap } from '../../components/Tap';
import { colors, fonts, soft, themed } from '../../components/theme';

/** House: what needs doing today, who's in the house (ranked), bin days, then the activity feed. */
export default function HouseTab() {
  const { user, house, members, isAdmin } = useApp();
  const debts = useDebts();
  if (!user || !house) return <Loading />;

  const share = () => {
    haptics.tap();
    Share.share({ message: `Join our house "${house.name}" on Rotawise with code: ${house.code}\n${WEB_URL}` });
  };
  const now = new Date().getTime();
  const pts = (m: (typeof members)[number]) => m.points ?? m.totalCompleted;
  const ranked = [...members].sort((a, b) => pts(b) - pts(a));
  const place = (i: number) => ranked.findIndex((m) => pts(m) === pts(ranked[i])) + 1;
  const ordinal = (n: number) => `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10 > 3 || [11, 12, 13].includes(n % 100) ? 0 : n % 10] ?? 'th'}`;

  return (
    <Screen>
      <Title>House</Title>
      <View style={styles.codeRow}>
        <Text style={styles.codeLabel}>
          House code <Text style={styles.code} selectable>{house.code}</Text>
        </Text>
        <Tap scaleTo={0.94} onPress={share} accessibilityRole="button" accessibilityLabel="Share the house code" hitSlop={8}>
          <Text style={styles.link}>Share</Text>
        </Tap>
      </View>

      <YourHouseToday />

      <Section>Housemates</Section>
      <View style={styles.group}>
        {ranked.map((m, i) => {
          const me = m.uid === user.uid;
          const weeks = currentStreak(seedStreak(m.streak, m.lastCompletedAt), now, (a, b) => awayDaysBetween(m.aways, a, b));
          const sub = [
            `${pts(m)} point${pts(m) === 1 ? '' : 's'}`,
            m.away ? `away till ${tillLabel(m.aways, now)}` : weeks >= 2 ? `${weeks}-week streak` : null,
            m.uid === house.adminUid ? 'admin' : null,
          ].filter(Boolean).join(' · ');
          return (
            <Tap key={m.uid} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${me ? 'You' : m.username}: see their chores`}
              onPress={() => { haptics.tap(); router.push({ pathname: '/member/[uid]', params: { uid: m.uid } }); }}
              style={[styles.row, i > 0 && styles.divider]}>
              <Avatar avatar={m.avatar} name={m.username} size={34} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, me && { color: colors.you }]}>{me ? 'You' : m.username}</Text>
                <Text style={styles.sub}>{sub}</Text>
              </View>
              {!m.notifOn && <Icon name="notifications-off-outline" size={15} color={colors.faint} />}
              {members.length > 1 && <Text style={styles.place}>{ordinal(place(i))}</Text>}
              <Icon name="chevron-forward" size={16} color={colors.faint} />
            </Tap>
          );
        })}
      </View>

      {debts.length > 0 && (
        <>
          <Section right={
            <Tap scaleTo={0.94} onPress={() => { haptics.tap(); router.push('/settle-up'); }} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.link}>Settle up</Text>
            </Tap>
          }>Money owed</Section>
          <View style={styles.group}>
            {debts.map((d, i) => (
              <View key={d.offerId} style={[styles.row, i > 0 && styles.divider]}>
                <View style={[styles.icon, { backgroundColor: soft(colors.warning) }]}>
                  <Icon name="cash-outline" size={17} color={colors.warning} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>
                    {d.from === user.uid ? 'You owe' : `${d.fromName} owes`} {d.to === user.uid ? 'you' : d.toName} {formatPrice(d.amount)}
                  </Text>
                  <Text style={styles.sub}>{d.chore} · {owedFor(d.since, now)}</Text>
                </View>
              </View>
            ))}
          </View>
        </>
      )}

      <SuppliesSection />

      <Section>Parties</Section>
      <RowButton
        icon="sparkles-outline"
        title="Had a party? Start a clean-up"
        onPress={() => router.push('/party/new')}
      />

      <Section right={isAdmin ? (
        <Tap scaleTo={0.94} onPress={() => { haptics.tap(); router.push('/settings/bins'); }} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.link}>{house.bins.length ? 'Edit' : 'Set up'}</Text>
        </Tap>
      ) : undefined}>Bin days</Section>
      <View style={styles.group}>
        {house.bins.length === 0 ? (
          <View style={styles.row}>
            <Text style={styles.sub}>
              {isAdmin ? 'Add your bin days and everyone gets reminded on bin night.' : 'Your house admin can add bin days.'}
            </Text>
          </View>
        ) : house.bins.map((b, i) => {
          const [n] = nextCollections(b, new Date(), 1);
          return (
            <View key={b.id} style={[styles.row, i > 0 && styles.divider]}>
              <View style={[styles.icon, { backgroundColor: soft(colors.success) }]}>
                <Icon name="trash-outline" size={17} color={colors.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{b.name}</Text>
                <Text style={styles.sub}>{scheduleLabel(b)}{n ? ` · next ${n.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}` : ''}</Text>
              </View>
            </View>
          );
        })}
      </View>

      <Section>Activity</Section>
      <Feed />
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  codeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  codeLabel: { fontSize: 14, fontWeight: '500', color: colors.muted },
  code: { fontFamily: fonts.mono, letterSpacing: 2, color: colors.text },
  link: { fontSize: 15, color: colors.brand },
  group: { backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden', marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  icon: { width: 32, height: 32, borderRadius: 9, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '500', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 1 },
  place: { fontSize: 15, color: colors.muted },
}));
