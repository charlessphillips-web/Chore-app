import { useEffect, useState, type MutableRefObject } from 'react';
import { Pressable, Text, View } from 'react-native';
import { saveBathrooms } from '../lib/db';
import type { HouseChore } from '../lib/chores';
import {
  applyBathroomPlan, bathroomChanges, bathroomNames, bathroomPicksAfter, bathroomsChanged, BATHROOM_SUGGESTIONS, draftsFromChores,
  everyBathroom, MAX_BATHROOMS, nextBathroomStep, pickedIndices, prevBathroomStep, resizeDrafts, roomOk, savedPicks, type BathroomDraft, type BathroomStep,
} from '../lib/bathroomPlan';
import { track } from '../lib/analytics';
import { haptics } from '../lib/haptics';
import { Button, Card, Chip, ChipRow, confirm, ErrorText, Icon, Input, Label } from './ui';
import { colors, space, type } from './theme';

type Person = { uid: string; username: string; bathrooms: string[] | null };

const FIXTURES: { key: 'toilet' | 'shower' | 'sink'; label: string }[] = [
  { key: 'toilet', label: 'Toilet' },
  { key: 'shower', label: 'Shower or bath' },
  { key: 'sink', label: 'Sink' },
];

/**
 * Bathrooms, one question at a time (house setup and Settings → Bathrooms):
 * 1) how many, 2) each one's name and what's in it, 3) (withPeople, 2+
 * bathrooms) who uses which. Bathrooms that stay (even renamed) keep their turn counts.
 */
export function BathroomWizard({ houseId, chores, members, withPeople, start = 'count', onClose, saveLabel = 'Save', onDirtyChange, saveRef }: {
  houseId: string;
  chores: HouseChore[];
  members: Person[];
  /** Show step 3, who uses which (Settings, admin). */
  withPeople: boolean;
  start?: 'count' | 'people';
  /** Called after saving, or on Back from the first step. */
  onClose: () => void;
  /** The last step's button ("Save bathrooms" on house setup). */
  saveLabel?: string;
  /** Told when there are answers not saved yet (false again once it closes). */
  onDirtyChange?: (dirty: boolean) => void;
  /** Lets the screen save from outside (house setup's Done): true once saved. */
  saveRef?: MutableRefObject<(() => Promise<boolean>) | null>;
}) {
  const [drafts, setDrafts] = useState<BathroomDraft[]>(() => draftsFromChores(chores));
  const [step, setStep] = useState<BathroomStep>(() =>
    start === 'people' && draftsFromChores(chores).length >= 2 ? { kind: 'people' } : { kind: 'count' });
  // Who uses which, for the people the admin changes in step 3 only (by bathroom position; null = uses all).
  const [edits, setEdits] = useState<Record<string, number[] | null>>({});
  const [typing, setTyping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const names = bathroomNames(drafts);
  const count = drafts.length;
  const next = nextBathroomStep(step, count, withPeople);
  const canGo = step.kind === 'count' ? count > 0 : step.kind === 'room' ? roomOk(drafts[step.i]) : true;
  const dirty = bathroomsChanged(chores, drafts, edits);

  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  useEffect(() => {
    if (!saveRef) return;
    saveRef.current = save;
    return () => { saveRef.current = null; };
  });

  const go = (s: BathroomStep | null) => {
    setError(null);
    setTyping(false);
    if (s) setStep(s); else onClose();
  };
  const setCount = (n: number) => { haptics.select(); setDrafts(resizeDrafts(drafts, Math.max(1, Math.min(MAX_BATHROOMS, n)))); };
  const editRoom = (i: number, change: Partial<BathroomDraft>) => setDrafts(drafts.map((d, j) => (j === i ? { ...d, ...change } : d)));
  const pickedBy = (m: Person) => ((m.uid in edits ? edits[m.uid] : pickedIndices(savedPicks(m, chores), drafts)) ?? []).filter((i) => i < count);
  const togglePick = (m: Person, i: number) => {
    haptics.select();
    const now = pickedBy(m);
    const after = now.includes(i) ? now.filter((x) => x !== i) : [...now, i];
    setEdits({ ...edits, [m.uid]: after.length ? after : null }); // nobody ticked = uses all
  };

  /** True once saved (false if a bathroom isn't finished, the confirm is cancelled or saving fails). */
  async function save(): Promise<boolean> {
    if (count === 0 || !drafts.every(roomOk)) {
      setError('Give each bathroom a name and tick at least one thing in it.');
      return false;
    }
    const { removed, renamed } = bathroomChanges(chores, drafts);
    if (removed.length || renamed.length) {
      const message = [
        removed.length ? `${removed.join(', ')}: ${removed.length > 1 ? 'their' : 'its'} chores come off the list. Points already earned stay.` : '',
        ...renamed.map((r) => `Renaming ${r.from} to ${r.to} keeps who uses it and its turn counts. Its toilet roll and hand soap rotas start again.`),
      ].filter(Boolean).join('\n\n');
      const title = removed.length ? `Remove ${removed.join(', ')}?` : renamed.length > 1 ? 'Rename bathrooms?' : `Rename ${renamed[0].from}?`;
      if (!(await confirm(title, message, removed.length ? 'Remove' : 'Rename'))) return false;
    }
    setBusy(true);
    setError(null);
    try {
      // Only people whose bathrooms change are written: renamed ones follow, removed ones drop off, step 3 edits.
      await saveBathrooms(houseId, applyBathroomPlan(chores, drafts), bathroomPicksAfter(members, drafts, withPeople ? edits : {}, chores));
      if (drafts.some((d) => !d.from)) track('bathroom_added');
      haptics.success();
      onClose();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      {step.kind === 'count' && (
        <>
          <Label>How many bathrooms?</Label>
          <Text style={type.small}>Count every room with a toilet, shower or sink that more than one of you uses.</Text>
          <ChipRow>
            {[1, 2, 3, 4].map((n) => <Chip key={n} label={String(n)} selected={count === n} onPress={() => setCount(n)} />)}
            <Chip label="5+" selected={count >= 5} onPress={() => setCount(Math.max(5, count))} />
          </ChipRow>
          {count >= 5 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Pressable accessibilityRole="button" accessibilityLabel="One fewer bathroom" hitSlop={8} disabled={count <= 5} onPress={() => setCount(count - 1)}>
                <Icon name="remove-circle-outline" size={30} color={count <= 5 ? colors.faint : colors.text} />
              </Pressable>
              <Text style={type.body} accessibilityLiveRegion="polite">{count} bathrooms</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="One more bathroom" hitSlop={8} disabled={count >= MAX_BATHROOMS} onPress={() => setCount(count + 1)}>
                <Icon name="add-circle-outline" size={30} color={count >= MAX_BATHROOMS ? colors.faint : colors.text} />
              </Pressable>
            </View>
          )}
        </>
      )}

      {step.kind === 'room' && (() => {
        const d = drafts[step.i];
        const other = typing || !BATHROOM_SUGGESTIONS.includes(d.name);
        return (
          <>
            <Label>{count > 1 ? `Bathroom ${step.i + 1} of ${count}` : 'Your bathroom'}</Label>
            <ChipRow>
              {BATHROOM_SUGGESTIONS.map((n) => (
                <Chip key={n} label={n} selected={!other && d.name === n}
                  // A downstairs loo usually has no shower.
                  onPress={() => { setTyping(false); editRoom(step.i, n === 'Downstairs loo' ? { name: n, shower: false } : { name: n }); }} />
              ))}
              <Chip label="+ Other…" selected={other} onPress={() => { setTyping(true); if (!other) editRoom(step.i, { name: '' }); }} />
            </ChipRow>
            {other && (
              <Input value={d.name} onChangeText={(t) => editRoom(step.i, { name: t })} placeholder='e.g. "Top floor"' maxLength={28} accessibilityLabel="Bathroom name" />
            )}
            {roomOk(d) && names[step.i] !== d.name.trim() && <Text style={type.small}>Saved as “{names[step.i]}”</Text>}
            <Label>What’s in it?</Label>
            <ChipRow>
              {FIXTURES.map((f) => (
                <Chip key={f.key} label={d[f.key] ? `✓ ${f.label}` : f.label} selected={d[f.key]} onPress={() => { haptics.select(); editRoom(step.i, { [f.key]: !d[f.key] }); }} />
              ))}
            </ChipRow>
            <Text style={type.small}>
              {d.toilet || d.shower || d.sink ? 'Each one ticked is a 1-point chore, plus a whole clean worth them all.' : 'Tick at least one.'}
            </Text>
          </>
        );
      })()}

      {step.kind === 'people' && (
        <>
          <Label>Who uses which?</Label>
          <Text style={type.small}>Tick the bathrooms each person uses. They only get asked to clean those. Everyone uses all until picked.</Text>
          {members.map((m) => {
            const mine = pickedBy(m);
            return (
              <View key={m.uid} style={{ gap: 6 }}>
                <Text style={[type.body, { fontWeight: '600' }]}>{m.username}</Text>
                <ChipRow>
                  {names.map((g, i) => <Chip key={g} label={g} selected={mine.includes(i)} onPress={() => togglePick(m, i)} />)}
                </ChipRow>
                {mine.length === 0 && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <Text style={[type.small, { flex: 1 }]}>Not picked yet · uses all</Text>
                    {/* Saves them as using every bathroom, so Home stops asking. */}
                    <Chip label="Uses all" selected={false} onPress={() => { haptics.select(); setEdits({ ...edits, [m.uid]: everyBathroom(count) }); }} />
                  </View>
                )}
              </View>
            );
          })}
        </>
      )}

      <ErrorText>{error}</ErrorText>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title={step.kind === 'count' ? 'Cancel' : 'Back'} variant="ghost" onPress={() => go(prevBathroomStep(step, count))} style={{ flex: 1 }} />
        {next ? (
          <Button title="Continue" disabled={!canGo} onPress={() => go(next)} style={{ flex: 1 }} />
        ) : (
          <Button title={saveLabel} disabled={!canGo} loading={busy} onPress={save} style={{ flex: 1 }} />
        )}
      </View>
    </Card>
  );
}
