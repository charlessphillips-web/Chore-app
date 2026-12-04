import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useApp } from '../context/AppContext';
import { authError, checkLogin, saveAccount, sendVerification } from '../lib/account';
import { suggestEmail } from '../lib/emailCheck';
import { EmailHint } from '../components/EmailHint';
import { SocialButtons } from '../components/SocialButtons';
import { haptics } from '../lib/haptics';
import { track } from '../lib/analytics';
import { PasswordInput } from '../components/PasswordInput';
import { BackLink, Button, ErrorText, Input, Label, Logo, Screen, Subtitle, Title } from '../components/ui';
import { colors, space, type } from '../components/theme';

/** First step after the intro: an email + password, so nobody loses their account. */
export default function CreateAccount() {
  const { user, profile } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typoAsked, setTypoAsked] = useState(false);
  if (profile) return <Redirect href="/" />;
  if (user && !user.isAnonymous) return <Redirect href="/onboarding" />;

  async function go() {
    const err = checkLogin(email, password);
    if (err) return setError(err);
    // Looks like a typo? Ask once before carrying on.
    if (suggestEmail(email) && !typoAsked) {
      setTypoAsked(true);
      return setError('Check your email: it looks like it might have a typo (see above). Tap Continue again if it’s right.');
    }
    setError(null);
    setBusy(true);
    try {
      await saveAccount(email, password);
      sendVerification().catch(() => {});
      track('account_created');
      haptics.success();
      router.replace('/onboarding');
    } catch (e) {
      haptics.warning();
      setError(authError(e));
      setBusy(false);
      if (['auth/email-already-in-use', 'auth/credential-already-in-use'].includes((e as { code?: string }).code ?? '')) {
        router.push({ pathname: '/sign-in', params: { email: email.trim() } });
      }
    }
  }

  return (
    <Screen>
      <BackLink onPress={() => router.replace('/welcome')} />
      <View style={{ alignItems: 'center', gap: space.md }}>
        <Logo size={64} />
        <Title>Create your account</Title>
      </View>
      <Subtitle>So you never lose your house or your scores, even if you get a new phone.</Subtitle>
      <SocialButtons />
      <Label>Email</Label>
      <Input value={email} onChangeText={(t) => { setEmail(t); setError(null); }} placeholder="you@example.com" autoCapitalize="none"
        autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" accessibilityLabel="Email" />
      <EmailHint email={email} onUse={(e) => { setEmail(e); setError(null); }} />
      <Label>Password (8+ characters)</Label>
      <PasswordInput value={password} onChangeText={(t) => { setPassword(t); setError(null); }} placeholder="Choose a password"
        autoComplete="new-password" textContentType="newPassword" accessibilityLabel="Password" onSubmitEditing={go} />
      <ErrorText>{error}</ErrorText>
      <Button title="Continue" onPress={go} loading={busy} disabled={!email.trim() || !password} />
      <Text style={[type.small, { textAlign: 'center' }]}>
        Your email is only used to sign in and reset your password. Housemates never see it.
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Already have an account? Sign in"
        onPress={() => { haptics.tap(); router.push('/sign-in'); }} style={{ alignSelf: 'center', padding: space.sm }}>
        <Text style={[type.body, { color: colors.muted, fontSize: 15 }]}>
          Already have an account? <Text style={{ color: colors.text, fontWeight: '600', textDecorationLine: 'underline' }}>Sign in</Text>
        </Text>
      </Pressable>
    </Screen>
  );
}
