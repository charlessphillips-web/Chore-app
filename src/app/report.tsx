import { useState } from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useApp } from '../context/AppContext';
import { reportContent, setBlocked } from '../lib/db';
import { REPORT_DETAILS_MAX, REPORT_REASONS, toggleBlocked, type ReportReason } from '../lib/block';
import { goBackOrHome } from '../lib/nav';
import { haptics } from '../lib/haptics';
import { Text, View } from 'react-native';
import { Button, Chip, ChipRow, ErrorText, Input, Label, Loading, notify, Screen, Subtitle, Title, Toggle } from '../components/ui';
import { colors } from '../components/theme';

/**
 * Report a housemate, or one of their photos (?uid=…&logId=…), to the Rotawise team.
 * A reported photo is hidden for you straight away; you can block them too.
 */
export default function ReportScreen() {
  const { uid, logId } = useLocalSearchParams<{ uid: string; logId?: string }>();
  const { user, profile, house, members, logs, blocked, markReported } = useApp();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const them = members.find((m) => m.uid === uid);
  if (!user || !house) return <Loading />;
  if (!them || uid === user.uid) {
    return <Screen edges={['left', 'right']}><Subtitle>This housemate isn&apos;t in your house any more.</Subtitle></Screen>;
  }
  const log = logId ? logs.find((l) => l.id === logId) : undefined;
  const isBlocked = blocked.includes(them.uid);

  async function send() {
    if (!reason) return;
    setError(null);
    setBusy(true);
    try {
      await reportContent({
        uid: user!.uid,
        username: profile?.username ?? null,
        houseId: house!.id,
        about: { uid: them!.uid, name: them!.username },
        reason,
        details,
        logId: logId ?? null,
        photo: log?.photoThumb ?? null,
      });
      if (logId) markReported(logId);
      // The report is sent; a failed block mustn't make them send it twice (they can block on the person's page).
      if (alsoBlock && !isBlocked) await setBlocked(house!.id, user!.uid, toggleBlocked(blocked, them!.uid, true)).catch(() => {});
      haptics.success();
      notify('Thanks for telling us', 'The Rotawise team will look at it within 24 hours.');
      goBackOrHome();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Screen edges={['left', 'right']}>
      <Stack.Screen options={{ title: 'Report' }} />
      <Title>{logId ? `Report ${them.username}'s photo` : `Report ${them.username}`}</Title>
      <Subtitle>Only the Rotawise team sees this. {them.username} isn&apos;t told who sent it.</Subtitle>

      <Label>What&apos;s wrong?</Label>
      <ChipRow>
        {REPORT_REASONS.map((r) => <Chip key={r} label={r} selected={reason === r} onPress={() => { haptics.select(); setReason(r); }} />)}
      </ChipRow>

      <Label>Anything else? (optional)</Label>
      <Input value={details} onChangeText={setDetails} multiline maxLength={REPORT_DETAILS_MAX}
        placeholder="What happened" style={{ minHeight: 100, textAlignVertical: 'top' }} />

      {!isBlocked && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, color: colors.text }}>Also block {them.username}</Text>
            <Text style={{ fontSize: 13, color: colors.muted }}>Hide their photos and stop their notifications</Text>
          </View>
          <Toggle value={alsoBlock} onValueChange={setAlsoBlock} accessibilityLabel={`Also block ${them.username}`} />
        </View>
      )}

      <ErrorText>{error}</ErrorText>
      <Button title="Send report" icon="flag-outline" onPress={send} loading={busy} disabled={!reason} />
    </Screen>
  );
}
