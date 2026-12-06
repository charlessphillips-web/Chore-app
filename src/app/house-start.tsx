import { useRef, useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../context/AppContext';
import { updateHouse } from '../lib/db';
import { bathroomGroups, choreSize, sizeLabel, type ChoreSize, type HouseChore } from '../lib/chores';
import { BathroomWizard } from '../components/BathroomWizard';
import { haptics } from '../lib/haptics';
import { Button, Card, Chip, ErrorText, Label, Loading, Screen, Subtitle, Title, Toggle } from '../components/ui';
import { colors, type, themed } from '../components/theme';

/**
 * Straight after creating or joining a house: how fair share works, and (for
 * the admin) which chores count, how big each one is, and house stakes.
 */
export default function HouseStart() {
  const { user, house, members, isAdmin } = useApp();
  const [error, setError] = useState<string | null>(null);
  // Bathroom steps: open to start with if there are none yet.
  const [bathroomOpen, setBathroomOpen] = useState<boolean | null>(null);
  // Bathroom answers not saved yet, and the steps' own save (so Done doesn't lose them).
  const [bathroomDirty, setBathroomDirty] = useState(false);
  const saveBathroomsRef = useRef<(() => Promise<boolean>) | null>(null);
  if (!user || !house) return <Loading />;
  const save = (patch: { chores?: HouseChore[]; stakes?: boolean }) => {
    haptics.tap();
    setError(null);
    updateHouse(house.id, patch).catch((e) => setError((e as Error).message));
  };
  const done = async () => {
    if (isAdmin && bathroomDirty && saveBathroomsRef.current) {
      if (await askSaveBathrooms()) {
        if (!(await saveBathroomsRef.current())) return; // not finished or not saved: the steps show why
      }
    }
    router.replace('/home');
  };
  const setChore = (key: string, change: Partial<HouseChore>) =>
    save({ chores: house.chores.map((c) => (c.key === key ? { ...c, ...change } : c)) });

  return (
    <Screen>
      <Title>{isAdmin ? 'Set up your house' : `Welcome to ${house.name}`}</Title>

      <Label>1 · Fair share</Label>
      <Card>
        <Text style={styles.big}>Everyone does their fair share.</Text>
        <Text style={type.small}>
          {members.length > 1
            ? `There are ${members.length} of you so far, so your fair share is ${Math.round(100 / members.length)}% of the chores.`
            : 'In a house of 4, your fair share is 25% of the chores.'}{' '}
          Home shows how close you
          are, and when something needs doing, whoever is furthest below their fair share gets asked.
        </Text>
      </Card>

      <Label>2 · Chores and points</Label>
      <Subtitle>
        Quick = 1 point, Medium = 2, Big = 3, so cleaning the oven counts for more than the bins.
        {isAdmin ? ' Switch off any your house doesn’t need, and change sizes if they look wrong.' : ' The house admin sets these.'}
      </Subtitle>
      <View style={styles.list}>
        <View style={styles.head}>
          <Text style={[type.small, { color: colors.muted }]}>Size</Text>
          {isAdmin && <Text style={[type.small, { color: colors.muted }]}>Use?</Text>}
        </View>
        {house.chores.filter((c) => !c.group && (isAdmin || c.active)).map((c, i) => (
          <View key={c.key} style={[styles.row, i > 0 && styles.divider, !c.active && { opacity: 0.5 }]}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={[styles.name, !c.active && { color: colors.muted }]}>{c.name}</Text>
              {isAdmin && c.active ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {([1, 2, 3] as ChoreSize[]).map((z) => (
                    <Chip key={z} label={sizeLabel(z)} selected={choreSize(c) === z} onPress={() => setChore(c.key, { size: z })} />
                  ))}
                </View>
              ) : (
                <Text style={type.small}>{sizeLabel(choreSize(c))}</Text>
              )}
            </View>
            {isAdmin && (
              <Toggle value={c.active} onValueChange={(on) => setChore(c.key, { active: on })} accessibilityLabel={`${c.name} on`} />
            )}
          </View>
        ))}
      </View>
      {isAdmin && <Button title="+ Add your own chore" variant="secondary" onPress={() => router.push('/add-chore')} />}

      <Label>3 · Bathrooms</Label>
      {isAdmin && (bathroomOpen ?? bathroomGroups(house.chores).length === 0) ? (
        <BathroomWizard houseId={house.id} chores={house.chores} members={members} withPeople={false}
          saveLabel="Save bathrooms" onDirtyChange={setBathroomDirty} saveRef={saveBathroomsRef} onClose={() => setBathroomOpen(false)} />
      ) : (
        <Card style={{ gap: 10 }}>
          <Text style={type.small}>
            {bathroomGroups(house.chores).length ? `Set up: ${bathroomGroups(house.chores).join(', ')}` : 'None set up yet.'}
            {isAdmin ? ' Each one gets a chore for its toilet, shower and sink (whichever it has). Once people join, pick who uses which in Settings → Bathrooms.' : ''}
          </Text>
          {isAdmin && (
            <Button title={bathroomGroups(house.chores).length ? 'Change bathrooms' : 'Set up bathrooms'} variant="secondary" onPress={() => setBathroomOpen(true)} />
          )}
        </Card>
      )}

      <Label>4 · House stakes (optional)</Label>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={[type.small, { flex: 1 }]}>
            A prize for whoever does the most this period and a forfeit for whoever does the least, e.g. &quot;Everyone buys
            them a pint&quot; or &quot;Cooks a roast&quot;. The whole house suggests and votes on Ranks.
          </Text>
          {isAdmin && <Toggle value={house.stakes} onValueChange={(on) => save({ stakes: on })} accessibilityLabel="House stakes" />}
        </View>
        {!isAdmin && <Text style={type.small}>{house.stakes ? 'Your house has stakes switched on. Vote on Ranks.' : 'Your admin hasn’t switched these on.'}</Text>}
      </Card>

      {isAdmin && <Text style={type.small}>You can change all of this later in Settings.</Text>}
      <ErrorText>{error}</ErrorText>
      <Button title={isAdmin ? 'Done, take me to my house' : 'Got it'} onPress={done} />
    </Screen>
  );
}

/** Done with bathroom answers not saved: Save (true) or Skip (false). */
function askSaveBathrooms(): Promise<boolean> {
  const message = 'You haven’t saved your bathrooms yet.';
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`Save your bathrooms first?\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert('Save your bathrooms first?', message, [
      { text: 'Skip', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Save', onPress: () => resolve(true) },
    ]),
  );
}

const styles = themed(() => StyleSheet.create({
  big: { fontSize: 17, fontWeight: '600', color: colors.text },
  list: { borderRadius: 16, borderCurve: 'continuous' as const, backgroundColor: colors.card, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  head: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 12 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  name: { fontSize: 15, fontWeight: '600', color: colors.text },
}));
