import { useState } from 'react';
import { Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useApp } from '../../context/AppContext';
import { bathroomUsers } from '../../lib/chores';
import { draftsFromChores } from '../../lib/bathroomPlan';
import { BathroomWizard } from '../../components/BathroomWizard';
import { Button, Card, ListGroup, ListRow, Loading, Screen, Subtitle } from '../../components/ui';
import { colors, type } from '../../components/theme';

/**
 * Admin: the house's bathrooms, set up in steps (how many, what's in each,
 * who uses which). Only the people who use a bathroom get asked to clean it.
 * ?step=people opens straight at "Who uses which" (from the nudge on Home).
 */
export default function BathroomsSettings() {
  const { house, members, isAdmin } = useApp();
  const { step } = useLocalSearchParams<{ step?: string }>();
  const [open, setOpen] = useState<'count' | 'people' | null>(step === 'people' ? 'people' : null);
  if (!house) return <Loading />;
  if (!isAdmin) return <Screen edges={['left', 'right']}><Subtitle>Only the house admin can set up bathrooms.</Subtitle></Screen>;

  const rooms = draftsFromChores(house.chores);
  if (open) {
    return (
      <Screen edges={['left', 'right']}>
        <BathroomWizard houseId={house.id} chores={house.chores} members={members} withPeople start={open} onClose={() => setOpen(null)} />
      </Screen>
    );
  }

  const usedBy = (g: string) => {
    const uids = bathroomUsers(g, house.chores, members);
    return uids.length === 0 || uids.length === members.length
      ? 'Everyone'
      : members.filter((m) => uids.includes(m.uid)).map((m) => m.username).join(', ');
  };

  return (
    <Screen edges={['left', 'right']}>
      {rooms.length > 0 ? (
        <ListGroup>
          {rooms.map((r) => (
            <ListRow
              key={r.name}
              icon="water-outline"
              title={r.name}
              subtitle={`${[r.toilet && 'Toilet', r.shower && 'Shower or bath', r.sink && 'Sink'].filter(Boolean).join(' · ')}\nUsed by: ${usedBy(r.name)}`}
            />
          ))}
        </ListGroup>
      ) : (
        <Card><Text style={type.small}>No bathrooms set up yet.</Text></Card>
      )}
      <Button title={rooms.length ? 'Change bathrooms' : 'Set up bathrooms'} variant="secondary" onPress={() => setOpen('count')} />
      {rooms.length >= 2 && <Button title="Who uses which" variant="secondary" onPress={() => setOpen('people')} />}
      <Text style={[type.small, { color: colors.faint }]}>
        Each thing ticked (toilet, shower or bath, sink) is a 1-point chore, plus a whole clean worth them all. Housemates can also pick their own in Settings → Your bathrooms.
      </Text>
    </Screen>
  );
}
