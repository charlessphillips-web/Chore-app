import { useEffect, useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { applyActionCode, confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { authError, MIN_PASSWORD } from '../lib/authError';
import { parseEmailAction } from '../lib/emailAction';
import { Button, ErrorText } from '../components/ui';
import { PasswordInput } from '../components/PasswordInput';

const BG = '#000000';
const TEXT = '#F1EDF7';
const MUTED = '#9C93AB';
const PEACH = '#FFB38A';
const EXPIRED = 'This link has expired or was already used.';
const OFFLINE = "Couldn't connect. Check your internet and reload this page.";

const offline = (e: unknown) => (e as { code?: string })?.code === 'auth/network-request-failed';

// A link's code works once, and this page can mount twice (the app re-mounts its screens
// after fonts load): so each code is only ever sent to Firebase once, and both mounts share the answer.
// No connection isn't an answer: that attempt is forgotten, so reloading the page tries again.
const attempts = new Map<string, Promise<unknown>>();
function once(key: string, run: () => Promise<unknown>) {
  if (!attempts.has(key)) {
    const p = run();
    attempts.set(key, p);
    p.catch((e) => { if (offline(e) && attempts.get(key) === p) attempts.delete(key); });
  }
  return attempts.get(key)!;
}

type View_ =
  | { s: 'working' }
  | { s: 'done'; title: string; body: string }
  | { s: 'newPassword' }
  | { s: 'failed'; message: string };

/**
 * rotawise.org/verify: where the links in Rotawise's emails land (confirm email, reset
 * password, undo an email change). Website only; no sign-in happens here.
 */
export default function Verify() {
  // The link's mode and code, read once (a bad or missing link fails straight away).
  const [action] = useState(() => (Platform.OS === 'web' ? parseEmailAction(window.location.search) : { mode: null, code: null }));
  const [view, setView] = useState<View_>(() => (action.mode && action.code ? { s: 'working' } : { s: 'failed', message: EXPIRED }));
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const { mode, code: oob } = action;
    if (!mode || !oob) return;
    let live = true;
    const show = (v: View_) => { if (live) setView(v); };
    const expired = (e: unknown) => show({ s: 'failed', message: offline(e) ? OFFLINE : EXPIRED });
    if (mode === 'resetPassword') {
      once(`check:${oob}`, () => verifyPasswordResetCode(auth, oob)).then(() => show({ s: 'newPassword' }), expired);
    } else {
      once(`apply:${oob}`, () => applyActionCode(auth, oob)).then(
        () => show(mode === 'verifyEmail'
          ? { s: 'done', title: 'Email confirmed!', body: 'You can go back to the app now.' }
          : { s: 'done', title: 'Your email change was undone.', body: 'Your old email is back on your account.' }),
        expired,
      );
    }
    return () => { live = false; };
  }, [action]);

  if (Platform.OS !== 'web') return <Redirect href="/" />;

  async function savePassword() {
    const code = action.code;
    if (!code) return;
    setError(null);
    if (password.length < MIN_PASSWORD) { setError(`Use a password of at least ${MIN_PASSWORD} characters.`); return; }
    setBusy(true);
    try {
      await confirmPasswordReset(auth, code, password);
      setView({ s: 'done', title: 'Password changed', body: 'Now sign in to Rotawise with your new password.' });
    } catch (e) {
      const c = (e as { code?: string })?.code;
      if (c === 'auth/weak-password' || c === 'auth/network-request-failed' || c === 'auth/too-many-requests') setError(authError(e));
      else setView({ s: 'failed', message: EXPIRED });
    } finally {
      setBusy(false);
    }
  }

  const back = () => { Linking.openURL('choreboard://').catch(() => {}); };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: BG }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <View style={{ width: '100%', maxWidth: 420, alignItems: 'center', gap: 16 }}>
        <Image source={require('../../assets/logo.png')} style={{ width: 72, height: 72 }} accessibilityLabel="Rotawise" />
        {view.s === 'working' && <Text style={{ color: MUTED, fontSize: 17 }}>One moment…</Text>}
        {view.s === 'newPassword' && (
          <View style={{ width: '100%', gap: 12 }}>
            <Text style={{ color: TEXT, fontSize: 28, fontWeight: '800', textAlign: 'center' }}>Choose a new password</Text>
            <PasswordInput value={password} onChangeText={setPassword} placeholder={`New password (${MIN_PASSWORD}+ characters)`} autoComplete="new-password" accessibilityLabel="New password" onSubmitEditing={savePassword} />
            <ErrorText>{error}</ErrorText>
            <Button title="Save password" onPress={savePassword} loading={busy} disabled={!password} />
          </View>
        )}
        {view.s === 'done' && <Message title={view.title} body={view.body} onBack={back} />}
        {view.s === 'failed' && <Message title={view.message} onBack={back} />}
      </View>
    </ScrollView>
  );
}

function Message({ title, body, onBack }: { title: string; body?: string; onBack: () => void }) {
  return (
    <View style={{ width: '100%', alignItems: 'center', gap: 16 }}>
      <Text style={{ color: TEXT, fontSize: 30, fontWeight: '800', textAlign: 'center' }}>{title}</Text>
      {body ? <Text style={{ color: MUTED, fontSize: 17, textAlign: 'center' }}>{body}</Text> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to Rotawise"
        onPress={onBack}
        style={{ backgroundColor: PEACH, borderRadius: 16, paddingVertical: 18, paddingHorizontal: 24, width: '100%', alignItems: 'center', marginTop: 8 }}
      >
        <Text style={{ color: '#1E1424', fontSize: 20, fontWeight: '800' }}>Back to Rotawise</Text>
      </Pressable>
      <Text style={{ color: MUTED, fontSize: 14, textAlign: 'center' }}>Opened this on a computer? Go back to the app on your phone.</Text>
    </View>
  );
}
