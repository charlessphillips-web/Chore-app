import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { saveBathrooms } from '../lib/db';
import { bathroomGroups, bathroomUsers, type HouseChore } from '../lib/chores';
import {
  applyBathroomPlan, BATHROOM_SUGGESTIONS, bathroomNames, draftsFromChores, MAX_BATHROOMS, nextBathroomStep,
  prevBathroomStep, pruneBathroomPicks, resizeDrafts, roomOk, type BathroomDraft, type BathroomStep,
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

const same = (a: string[] | null, b: string[] | null) =>
  a === b || (!!a && !!b && a.length === b.length && a.every((g) => b.includes(g)));

/**
 * Bathrooms, one question at a time (house setup and Settings → Bathrooms):
 * 1) how many, 2) each one's name and what's in it, 3) (withPeople, 2+
 * bathrooms) who uses which. Bathrooms that keep their name keep their history.
 */
export function BathroomWizard({ houseId, chores, members, withPeople, start = 'count', onClose }: {
  houseId: string;
  chores: HouseChore[];
  members: Person[];
  /** Show step 3, who uses which (Settings, admin). */
  withPeople: boolean;
  start?: 'count' | 'people';
  /** Called after saving, or on Back from the first step. */
  onClose: () => void;
}) {
  const [drafts, setDrafts] = useState<BathroomDraft[]>(() => draftsFromChores(chores));
  const [step, setStep] = useState<BathroomStep>(() =>
    start === 'people' && draftsFromChores(chores).length >= 2 ? { kind: 'people' } : { kind: 'count' });
  // Who uses which. Anyone not picked yet who isn't down for every bathroom (older houses) starts with what applies now.
  const [picks, setPicks] = useState<Record<string, string[] | null>>(() => {
    const groups = bathroomGroups(chores);
    return Object.fromEntries(members.map((m) => {
      if (m.bathrooms) return [m.uid, m.bathrooms];
      const uses = groups.filter((g) => bathroomUsers(g, chores, members).includes(m.uid));
      return [m.uid, uses.length === groups.length ? null : uses];
    }));
  });
  const [typing, setTyping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const names = bathroomNames(drafts);
  const count = drafts.length;
  const next = nextBathroomStep(step, count, withPeople);
  const canGo = step.kind === 'count' ? count > 0 : step.kind === 'room' ? roomOk(drafts[step.i]) : true;

  const go = (s: BathroomStep | null) => {
    setError(null);
    setTyping(false);
    if (s) setStep(s); else onClose();
  };
  const setCount = (n: number) => { haptics.select(); setDrafts(resizeDrafts(drafts, Math.max(1, Math.min(MAX_BATHROOMS, n)))); };
  const editRoom = (i: number, change: Partial<BathroomDraft>) => setDrafts(drafts.map((d, j) => (j === i ? { ...d, ...change } : d)));
  const togglePick = (uid: string, g: string) => {
    haptics.select();
    const now = (picks[uid] ?? []).filter((x) => names.includes(x));
    const after = now.includes(g) ? now.filter((x) => x !== g) : [...now, g];
    setPicks({ ...picks, [uid]: after.length ? after : null });
  };

  async function save() {
    const removed = bathroomGroups(chores).filter((g) => !names.includes(g));
    if (removed.length && !(await confirm(`Remove ${removed.join(', ')}?`, 'Its chores come off the list. Points already earned stay.', 'Remove'))) return;
    // Everyone's bathrooms after this: their picks without any bathroom that's gone (none left → uses all).
    const chosen = members.map((m) => ({ uid: m.uid, bathrooms: withPeople ? picks[m.uid] ?? null : m.bathrooms }));
    const after = { ...Object.fromEntries(chosen.map((c) => [c.uid, c.bathrooms])), ...pruneBathroomPicks(chosen, names) };
    const changed = Object.fromEntries(Object.entries(after).filter(([uid, g]) => !same(g, members.find((m) => m.uid === uid)?.bathrooms ?? null)));
    setBusy(true);
    setError(null);
    try {
      await saveBathrooms(houseId, applyBathroomPlan(chores, drafts), changed);
      if (names.some((n) => !bathroomGroups(chores).includes(n))) track('bathroom_added');
      haptics.success();
      onClose();
    } catch (e) {
      setError((e as Error).message);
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
            const mine = (picks[m.uid] ?? []).filter((g) => names.includes(g));
            return (
              <View key={m.uid} style={{ gap: 6 }}>
                <Text style={[type.body, { fontWeight: '600' }]}>{m.username}</Text>
                <ChipRow>
                  {names.map((g) => <Chip key={g} label={g} selected={mine.includes(g)} onPress={() => togglePick(m.uid, g)} />)}
                </ChipRow>
                {mine.length === 0 && <Text style={type.small}>Not picked yet · uses all</Text>}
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
          <Button title="Save" disabled={!canGo} loading={busy} onPress={save} style={{ flex: 1 }} />
        )}
      </View>
    </Card>
  );
}
