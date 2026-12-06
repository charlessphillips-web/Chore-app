import { useState } from 'react';
import { Platform, Text } from 'react-native';
import { Redirect, router, Stack } from 'expo-router';
import { useApp } from '../context/AppContext';
import { useIsOwner } from '../lib/useIsOwner';
import { authError, signIn, signOutUser } from '../lib/account';
import { Button, Card, ErrorText, Input, Loading, Screen, Subtitle, Title } from '../components/ui';
import { PasswordInput } from '../components/PasswordInput';
import { colors, type } from '../components/theme';

/**
 * rotawise.org/owner: the only part of the old web app still open, for app owners
 * (accounts listed in Firestore "owners"). Dashboard, Feedback inbox, CSV download.
 */
export default function Owner() {
  const { ready, user } = useApp();
  const owner = useIsOwner();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (Platform.OS !== 'web') return <Redirect href="/" />;
  if (!ready && !user) return <Loading message="Loading…" />;

  const signedIn = !!user && !user.isAnonymous;

  async function go() {
    setError(null);
    setBusy(true);
    try {
      await signIn(email, password);
    } catch (e) {
      setError(authError(e));
    } finally {
      setBusy(false);
    }
  }
  const out = () => { signOutUser().catch(() => {}); };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Rotawise owner' }} />
      <Title>Rotawise owner</Title>
      {!signedIn && (
        <Card style={{ gap: 12 }}>
          <Subtitle>Sign in with your Rotawise email and password.</Subtitle>
          <Input value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" keyboardType="email-address" autoComplete="email" accessibilityLabel="Email" />
          <PasswordInput value={password} onChangeText={setPassword} placeholder="Password" autoComplete="current-password" accessibilityLabel="Password" onSubmitEditing={go} />
          <ErrorText>{error}</ErrorText>
          <Button title="Sign in" onPress={go} loading={busy} disabled={!email.trim() || !password} />
        </Card>
      )}
      {signedIn && owner === null && <Loading message="Checking…" />}
      {signedIn && owner === false && (
        <Card style={{ gap: 12 }}>
          <Text style={type.body}>This page is for the Rotawise team. To use Rotawise, get the app on your phone.</Text>
          <Text style={[type.small, { color: colors.muted }]}>Signed in as {user!.email}</Text>
          <Button title="Sign out" variant="secondary" onPress={out} />
        </Card>
      )}
      {signedIn && owner === true && (
        <Card style={{ gap: 12 }}>
          <Text style={[type.small, { color: colors.muted }]}>Signed in as {user!.email}</Text>
          <Button title="Dashboard" icon="stats-chart-outline" onPress={() => router.push('/settings/dashboard')} />
          <Button title="Feedback inbox" icon="mail-outline" variant="secondary" onPress={() => router.push('/settings/inbox')} />
          <Button title="Sign out" variant="ghost" onPress={out} />
        </Card>
      )}
    </Screen>
  );
}
