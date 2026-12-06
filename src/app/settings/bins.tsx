import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useApp } from '../../context/AppContext';
import { updateHouse } from '../../lib/db';
import { BIN_NAMES, MAX_BINS, nextCollections, scheduleLabel, type BinSchedule } from '../../lib/bins';
import { binSummary, canContinue, emptyBinDraft, nextStep, prevStep, type BinStep } from '../../lib/binWizard';
import { toDobString } from '../../lib/dob';
import { withBigBins } from '../../lib/chores';
import { haptics } from '../../lib/haptics';
import { DateField } from '../../components/DobPicker';
import { Button, Card, Chip, ChipRow, confirm, ErrorText, Icon, Input, Label, ListGroup, ListRow, Loading, Screen } from '../../components/ui';
import { colors, space, type } from '../../components/theme';

/** Admin: when each bin goes out. Reminders: 8pm, 10pm and 7am on bin night until someone's done it. */
export default function BinDays() {
  const { house, isAdmin } = useApp();
  const [step, setStep] = useState<BinStep | null>(null);
  const [draft, setDraft] = useState(emptyBinDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!house) return <Loading />;
  const today = toDobString(new Date());
  const fmt = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

  async function save(bins: BinSchedule[]) {
    setBusy(true);
    setError(null);
    try {
      // Bin night reminders stop when someone logs "Taking big bins out", so make sure it's on the list.
      await updateHouse(house!.id, bins.length ? { bins, chores: withBigBins(house!.chores) } : { bins });
      haptics.success();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add() {
    const bin: BinSchedule = { id: `${Date.now()}`, name: draft.name.trim(), every: draft.every ?? 1, anchor: draft.anchor };
    if (await save([...house!.bins, bin])) {
      setStep(null);
      setDraft(emptyBinDraft());
    }
  }

  function back() {
    setError(null);
    if (!step || step === 'which') { setStep(null); setDraft(emptyBinDraft()); } else setStep(prevStep(step));
  }

  return (
    <Screen edges={['left', 'right']}>

      {house.bins.length > 0 ? (
        <ListGroup>
          {house.bins.map((b) => {
            const [n] = nextCollections(b, new Date(), 1);
            return (
              <ListRow
                key={b.id}
                icon="trash-outline"
                title={b.name}
                subtitle={`${scheduleLabel(b)} · next: ${n ? fmt(n) : '–'}`}
                right={isAdmin ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${b.name}`} hitSlop={8}
                    onPress={async () => {
                      if (await confirm(`Remove ${b.name}?`, 'Reminders for it will stop.', 'Remove')) save(house.bins.filter((x) => x.id !== b.id));
                    }}>
                    <Icon name="close-circle-outline" size={20} color={colors.muted} />
                  </Pressable>
                ) : undefined}
              />
            );
          })}
        </ListGroup>
      ) : (
        <Card><Text style={type.small}>No bins added yet.</Text></Card>
      )}

      {!isAdmin && <Text style={type.small}>Only the house admin can change bin days.</Text>}

      {isAdmin && !step && house.bins.length < MAX_BINS && (
        <Button title="+ Add a bin" variant="secondary" onPress={() => setStep('which')} />
      )}

      {isAdmin && step && (
        <Card>
          {step === 'which' && (
            <>
              <Label>Which bin?</Label>
              <ChipRow>
                {BIN_NAMES.map((b) => (
                  <Chip key={b} label={b} selected={!draft.other && draft.name === b} onPress={() => setDraft({ ...draft, name: b, other: false })} />
                ))}
                <Chip label="Other" selected={draft.other} onPress={() => setDraft({ ...draft, name: '', other: true })} />
              </ChipRow>
              {draft.other && (
                <Input value={draft.name} onChangeText={(t) => setDraft({ ...draft, name: t })} placeholder="e.g. Cardboard" maxLength={30} accessibilityLabel="Bin name" />
              )}
            </>
          )}
          {step === 'often' && (
            <>
              <Label>How often?</Label>
              <ChipRow>
                <Chip label="Every week" selected={draft.every === 1} onPress={() => setDraft({ ...draft, every: 1 })} />
                <Chip label="Every 2 weeks" selected={draft.every === 2} onPress={() => setDraft({ ...draft, every: 2 })} />
              </ChipRow>
            </>
          )}
          {step === 'next' && (
            <>
              <Label>Next collection</Label>
              <DateField value={draft.anchor} onChange={(anchor) => setDraft({ ...draft, anchor })} label="Next collection" placeholder="Pick the date" min={today} />
            </>
          )}
          {step === 'confirm' && <Text style={type.body}>{binSummary(draft)}</Text>}
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button title={step === 'which' ? 'Cancel' : 'Back'} variant="ghost" onPress={back} style={{ flex: 1 }} />
            {step === 'confirm' ? (
              <Button title="Add" onPress={add} loading={busy} style={{ flex: 1 }} />
            ) : (
              <Button title="Continue" disabled={!canContinue(step, draft)} onPress={() => setStep(nextStep(step))} style={{ flex: 1 }} />
            )}
          </View>
        </Card>
      )}
      <ErrorText>{error}</ErrorText>
    </Screen>
  );
}
