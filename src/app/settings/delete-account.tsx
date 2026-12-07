import { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../context/AppContext';
import { deleteAccount } from '../../lib/db';
import { authError, reconfirmPassword } from '../../lib/account';
import { PROVIDER_NAMES, reconfirm, type Provider } from '../../lib/socialSignIn';
import { haptics } from '../../lib/haptics';
import { Button, Card, ErrorText, Loading, Screen, Subtitle } from '../../components/ui';
import { PasswordInput } from '../../components/PasswordInput';
import { type } from '../../components/theme';

/**
 * Delete your account. Firebase only deletes a login you've just signed in to,
 * so you confirm it's you first (password, or Apple), then everything goes in one go.
 */
export default function DeleteAccount() {
  const { user, house, members } = useApp();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!user) return <Loading />;

  const ids = user.providerData.map((p) => p.providerId);
  const usesPassword = ids.includes('password');
  const social: Provider | null = ids.includes('apple.com') ? 'apple' : ids.includes('google.com') ? 'google' : null;

  async function go(confirmIt: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try {
      await confirmIt();
      await deleteAccount(user!.uid, house, members);
      haptics.success();
      router.replace('/');
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      // Closing the Apple / Google window isn't an error worth showing.
      if (!/cancel|popup-closed/i.test(`${code} ${(e as Error).message}`)) {
        setError(code === 'auth/invalid-credential' || code === 'auth/wrong-password'
          ? 'That password is wrong. Nothing has been deleted.'
          : `${authError(e, 'delete your account')} Nothing has been deleted.`);
      }
      setBusy(false);
    }
  }

  return (
    <Screen edges={['left', 'right']}>
      <Card style={{ gap: 6 }}>
        <Text style={type.heading}>This can’t be undone</Text>
        <Text style={type.small}>
          Your login, profile, points and photos are deleted, and you leave {house ? house.name || 'your house' : 'your house'}.
          Your housemates keep the chores you did together.
        </Text>
      </Card>

      {usesPassword ? (
        <View style={{ gap: 10 }}>
          <Subtitle>Type your password to confirm it’s you.</Subtitle>
          <PasswordInput value={password} onChangeText={setPassword} placeholder="Your password" accessibilityLabel="Your password" />
          <Button
            title="Delete my account"
            variant="danger"
            loading={busy}
            disabled={!password}
            onPress={() => go(() => reconfirmPassword(password))}
          />
        </View>
      ) : social ? (
        <View style={{ gap: 10 }}>
          <Subtitle>{PROVIDER_NAMES[social]} will check it’s you, then your account is deleted.</Subtitle>
          <Button title={`Confirm with ${PROVIDER_NAMES[social]} and delete`} variant="danger" loading={busy} onPress={() => go(() => reconfirm(social))} />
        </View>
      ) : (
        <Button title="Delete my account" variant="danger" loading={busy} onPress={() => go(async () => {})} />
      )}

      {error && <ErrorText>{error}</ErrorText>}
      <Button title="Keep my account" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
