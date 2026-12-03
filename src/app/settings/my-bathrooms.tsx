import { StyleSheet, Text, View } from 'react-native';
import { useApp } from '../../context/AppContext';
import { setMyBathrooms } from '../../lib/db';
import { bathroomGroups, bathroomUsers } from '../../lib/chores';
import { haptics } from '../../lib/haptics';
import { router } from 'expo-router';
import { Button, Loading, notify, Screen, Subtitle, Toggle } from '../../components/ui';
import { colors, themed } from '../../components/theme';

/** Pick the bathrooms you use. You only get asked to clean those, and share their toilet roll. */
export default function MyBathrooms() {
  const { user, house, members } = useApp();
  if (!user || !house) return <Loading />;
  const groups = bathroomGroups(house.chores);
  const using = groups.filter((g) => bathroomUsers(g, house.chores, members).includes(user.uid));

  const set = async (g: string, on: boolean) => {
    haptics.select();
    try {
      await setMyBathrooms(house.id, user.uid, on ? [...using, g] : using.filter((x) => x !== g));
    } catch (e) {
      notify('Could not save', (e as Error).message);
    }
  };

  return (
    <Screen edges={['left', 'right']}>
      <Subtitle>
        Switch on the bathrooms you use. You&apos;ll only be asked to clean those, and you share their toilet roll. Your own en-suite
        doesn&apos;t count.
      </Subtitle>
      {groups.length === 0 ? (
        <Subtitle>Your house hasn&apos;t added any shared bathrooms yet.</Subtitle>
      ) : (
        <View style={styles.group}>
          {groups.map((g, i) => (
            <View key={g} style={[styles.row, i > 0 && styles.divider]}>
              <Text style={styles.name}>{g}</Text>
              <Toggle value={using.includes(g)} onValueChange={(v) => set(g, v)} accessibilityLabel={g} />
            </View>
          ))}
        </View>
      )}
      {groups.length > 0 && members.find((m) => m.uid === user.uid)?.bathrooms == null && (
        <Button title="These are right" onPress={async () => {
          try { await setMyBathrooms(house.id, user.uid, using); router.back(); } catch (e) { notify('Could not save', (e as Error).message); }
        }} />
      )}
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  group: { backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  name: { fontSize: 16, color: colors.text, flex: 1 },
}));
