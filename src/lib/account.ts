/**
 * Optional email + password login. Everyone starts with an anonymous
 * account (no login needed). "Save your account" upgrades it in place —
 * same account, same house and scores — so you can sign in on another
 * phone or browser later.
 */
import {
  EmailAuthProvider, linkWithCredential, reauthenticateWithCredential, updatePassword, reload, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type User,
} from 'firebase/auth';
import { auth } from './firebase';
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

/** Emails a "confirm it's you" link. */
export async function sendVerification(): Promise<void> {
  if (auth.currentUser && !auth.currentUser.isAnonymous) await sendEmailVerification(auth.currentUser);
}

/** Re-checks with Firebase whether the email has been confirmed. */
export async function isEmailVerified(): Promise<boolean> {
  if (!auth.currentUser) return false;
  await reload(auth.currentUser);
  return auth.currentUser.emailVerified;
}

export async function resetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, cleanEmail(email));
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
