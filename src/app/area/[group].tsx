import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ChoreIcon } from '../../components/ChoreIcon';
import { useApp } from '../../context/AppContext';
import { useSupplies } from '../../components/useSupplies';
import { supplyIcon } from '../../lib/supplies';
import { bathroomUsers, choreSize, taskName } from '../../lib/chores';
import { setMyBathrooms } from '../../lib/db';
import { haptics } from '../../lib/haptics';
import { Button, Icon, Loading, notify, Screen, Subtitle, Title } from '../../components/ui';
import { colors, themed } from '../../components/theme';


/** A bathroom: pick which bit you did (or the whole thing), or say it needs doing. */
export default function AreaScreen() {
  const { group } = useLocalSearchParams<{ group: string }>();
  const { user, house, members, openRequests } = useApp();
  const supplies = useSupplies();
  if (!user || !house) return <Loading />;
  const tasks = house.chores.filter((c) => c.active && c.group === group);
  if (tasks.length === 0) return <Screen edges={['left', 'right']}><Title>Not found</Title></Screen>;

  const users = bathroomUsers(group, house.chores, members);
  const names = users.map((u) => (u === user.uid ? 'you' : members.find((m) => m.uid === u)?.username)).filter(Boolean) as string[];
  const who = users.length === 0 ? 'Nobody uses it yet' : users.length === members.length ? 'Everyone uses it' : `Used by ${names.join(', ')}`;
  const iUse = users.includes(user.uid);
  const mine = house.chores.filter((c) => c.group).map((c) => c.group!).filter((g, i, a) => a.indexOf(g) === i)
    .filter((g) => bathroomUsers(g, house.chores, members).includes(user.uid));
  const switchUse = async () => {
    haptics.select();
    try {
      await setMyBathrooms(house.id, user.uid, iUse ? mine.filter((g) => g !== group) : [...mine, group]);
    } catch (e) {
      notify('Could not save', (e as Error).message);
    }
  };

  // This bathroom's toilet roll and hand soap: bought in turn by the people who use it.
  const items = supplies.filter((x) => x.group === group);
  const itemSub = (x: (typeof items)[number]) => x.status === 'out'
    ? (x.turnUid === user.uid ? 'Your turn to buy' : `Out · ${x.turnName}'s turn to buy`)
    : 'Stocked · tap if you’ve run out';

  return (
    <Screen edges={['left', 'right']}>
      <Stack.Screen options={{ title: '' }} />
      <Title>{group}</Title>
      <Subtitle>{who}</Subtitle>
      {!iUse && (
        <View style={[styles.card, styles.join]}>
          <Text style={styles.name}>Not one of yours</Text>
          <Text style={styles.joinText}>Join if you use it. You’ll share its cleaning and take turns buying its toilet roll.</Text>
          <Button title="I use this bathroom" onPress={switchUse} />
        </View>
      )}
      <View style={[styles.card, !iUse && { opacity: 0.5 }]}>
        {tasks.map((c, i) => {
          const pts = choreSize(c);
          const waiting = openRequests.find((r) => r.choreKey === c.key);
          return (
            <Pressable
              key={c.key}
              accessibilityRole="button"
              accessibilityLabel={taskName(c)}
              disabled={!iUse}
              accessibilityState={{ disabled: !iUse }}
              onPress={() => { haptics.tap(); router.push({ pathname: '/chore/[key]', params: { key: c.key } }); }}
              style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && { backgroundColor: colors.cardRaised }]}
            >
              <ChoreIcon choreKey={c.key} size={34} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{taskName(c)}</Text>
                <Text style={styles.sub}>
                  {waiting ? `Waiting on ${waiting.assignedToName}` : c.key.endsWith(' whole') ? (tasks.some((t) => t.key.endsWith(' shower')) ? 'Toilet, shower and sink in one go' : 'Toilet and sink in one go') : `${pts} point${pts > 1 ? 's' : ''}`}
                </Text>
              </View>
              <Text style={[styles.pts, { color: colors.you }]}>+{pts}</Text>
              {iUse && <Icon name="chevron-forward" size={18} color={colors.muted} />}
            </Pressable>
          );
        })}
      </View>
      {items.length > 0 && iUse && (
        <View style={styles.card}>
          {items.map((x, i) => {
            const mineOut = x.status === 'out' && x.turnUid === user.uid;
            return (
              <Pressable
                key={x.id}
                accessibilityRole="button"
                accessibilityLabel={`${x.name}, ${itemSub(x)}`}
                onPress={() => { haptics.tap(); router.push({ pathname: '/supply/[id]', params: { id: x.id } }); }}
                style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && { backgroundColor: colors.cardRaised }]}
              >
                <ChoreIcon choreKey={supplyIcon(x.id)} size={34} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{x.name}</Text>
                  <Text style={[styles.sub, x.status === 'out' && { color: mineOut ? colors.you : colors.warning, fontWeight: '600' }]}>{itemSub(x)}</Text>
                </View>
                <Icon name="chevron-forward" size={18} color={colors.muted} />
              </Pressable>
            );
          })}
        </View>
      )}
      {iUse && <Button title="I don’t use this bathroom" variant="ghost" onPress={switchUse} />}
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 18, borderCurve: 'continuous' as const, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  name: { fontSize: 17, fontWeight: '600', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  pts: { fontSize: 15, fontWeight: '700' },
  join: { paddingVertical: 16, gap: 8 },
  joinText: { fontSize: 15, color: colors.muted, lineHeight: 21, marginBottom: 4 },
}));
