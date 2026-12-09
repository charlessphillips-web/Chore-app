/**
 * Optional email + password login. Everyone starts with an anonymous
 * account (no login needed). "Save your account" upgrades it in place —
 * same account, same house and scores — so you can sign in on another
 * phone or browser later.
 */
import {
  EmailAuthProvider, linkWithCredential, reauthenticateWithCredential, updatePassword, reload, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type User,
} from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { auth, functions, usingEmulator } from './firebase';
import { cleanEmail, emailProblem } from './emailCheck';
import { authError, MIN_PASSWORD } from './authError';

export { MIN_PASSWORD, authError };

export function checkLogin(email: string, password: string): string | null {
  const bad = emailProblem(email);
  if (bad) return bad;
  if (password.length < MIN_PASSWORD) return `Use a password of at least ${MIN_PASSWORD} characters.`;
  return null;
}

/** Adds an email + password to the account you're using now (keeps everything). */
export async function saveAccount(email: string, password: string): Promise<User> {
  const u = auth.currentUser;
  if (!u) throw new Error('Still connecting. Try again in a second.');
  const res = await linkWithCredential(u, EmailAuthProvider.credential(cleanEmail(email), password));
  return res.user;
}

/** Signs in to an existing saved account (replaces the anonymous one on this phone). */
export async function signIn(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(auth, cleanEmail(email), password);
}

/**
 * Asks our server to send one of our own account emails (via Resend, with links to
 * rotawise.org/verify). Returns false if the server can't, so the caller can use
 * Firebase's built-in email instead. "Wait a minute" errors are passed on as they are.
 */
async function ourEmail(data: { kind: 'verify' | 'reset'; email?: string }): Promise<boolean> {
  if (usingEmulator) return false;
  try {
    await httpsCallable(functions, 'authEmailSend')(data);
    return true;
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    if (code === 'functions/resource-exhausted' || code === 'functions/invalid-argument') {
      throw new Error((e as Error).message);
    }
    return false;
  }
}

/** Emails a "confirm it's you" link. */
export async function sendVerification(): Promise<void> {
  const u = auth.currentUser;
  if (!u || u.isAnonymous) return;
  // A brand-new login's pass may not carry its email yet: refresh it so the server sees it.
  await u.getIdToken(true).catch(() => {});
  if (!(await ourEmail({ kind: 'verify' }))) await sendEmailVerification(u);
}

/** Re-checks with Firebase whether the email has been confirmed. */
export async function isEmailVerified(): Promise<boolean> {
  if (!auth.currentUser) return false;
  await reload(auth.currentUser);
  return auth.currentUser.emailVerified;
}

/** Emails a "choose a new password" link (says nothing about whether the account exists). */
export async function resetPassword(email: string): Promise<void> {
  if (!(await ourEmail({ kind: 'reset', email: cleanEmail(email) }))) await sendPasswordResetEmail(auth, cleanEmail(email));
}

/** Only for saved accounts: afterwards a fresh anonymous account starts. */
export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

/** Prove it's you again with your password (Firebase asks before deleting an account). */
export async function reconfirmPassword(password: string): Promise<void> {
  const u = auth.currentUser;
  if (!u || !u.email) throw new Error('Sign in first.');
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, password));
}

/** Change your password while signed in (asks for the current one first, as Firebase requires). */
export async function changePassword(current: string, next: string): Promise<void> {
  const u = auth.currentUser;
  if (!u || !u.email) throw new Error('Sign in first.');
  if (next.length < MIN_PASSWORD) throw new Error(`Use a password of at least ${MIN_PASSWORD} characters.`);
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, current));
  await updatePassword(u, next);
}
