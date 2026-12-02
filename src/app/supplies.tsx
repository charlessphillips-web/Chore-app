import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useApp } from '../context/AppContext';
import { useSupplies } from '../components/useSupplies';
import { addSupply, removeSupply } from '../lib/db';
import { SUPPLY_IDEAS } from '../lib/supplies';
import { choreKey } from '../lib/chores';
import { haptics } from '../lib/haptics';
import { Button, Chip, ChipRow, confirm, ErrorText, Icon, Input, Label, Loading, notify, Screen, Subtitle, Title } from '../components/ui';
import { Tap } from '../components/Tap';
import { colors } from '../components/theme';

/** Add house supplies (bin bags, washing-up liquid...). Toilet roll is added for each bathroom automatically. */
export default function Supplies() {
  const { house, isAdmin } = useApp();
  const supplies = useSupplies();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  if (!house) return <Loading />;
  const houseOnes = supplies.filter((s) => !s.group);
  const have = new Set(supplies.map((s) => s.id));

  const add = async (n: string) => {
    setSaving(true);
    try {
      await addSupply(house.id, n);
      haptics.success();
      setName('');
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
    setSaving(false);
  };

  return (
    <Screen edges={['left', 'right']}>
      <Title>Supplies</Title>
      <Subtitle>
        Things the house shares. When one runs out, tap &quot;We&apos;re out&quot; and it&apos;s the turn of whoever has bought it the
        fewest times. Toilet roll is added for each bathroom, shared by the people who use it.
      </Subtitle>

      {houseOnes.length > 0 && (
        <View style={styles.group}>
          {houseOnes.map((s, i) => (
            <View key={s.id} style={[styles.row, i > 0 && styles.divider]}>
              <Text style={[styles.name, { flex: 1 }]}>{s.name}</Text>
              {isAdmin && (
                <Tap scaleTo={0.9} accessibilityRole="button" accessibilityLabel={`Remove ${s.name}`} hitSlop={8}
                  onPress={async () => {
                    if (!(await confirm(`Remove ${s.name}?`, 'Who bought it so far is forgotten.', 'Remove'))) return;
                    try { await removeSupply(house.id, s.id); } catch (e) { notify('Could not remove', (e as Error).message); }
                  }}>
                  <Icon name="remove-circle-outline" size={20} color={colors.muted} />
                </Tap>
              )}
            </View>
          ))}
        </View>
      )}

      <Label>Add something</Label>
      <ChipRow>
        {SUPPLY_IDEAS.filter((n) => !have.has(choreKey(n))).map((n) => (
          <Chip key={n} label={n} selected={false} onPress={() => add(n)} />
        ))}
      </ChipRow>
      <Input value={name} onChangeText={setName} placeholder="e.g. Milk" maxLength={40} accessibilityLabel="Supply name" />
      <ErrorText>{error}</ErrorText>
      <Button title="Add" icon="add" onPress={() => add(name)} loading={saving} disabled={!name.trim()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  name: { fontSize: 16, color: colors.text },
});
