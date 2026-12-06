import { fallbackError } from './errors.ts';

export const MIN_PASSWORD = 8;

/** Friendly message for a Firebase sign-in error. */
export function authError(e: unknown, what = 'do that'): string {
  const code = (e as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-email': return 'That email address doesn’t look right.';
    case 'auth/email-already-in-use':
    case 'auth/credential-already-in-use': return 'That email already has a Rotawise login. Sign in with it instead.';
    case 'auth/weak-password': return `Use a password of at least ${MIN_PASSWORD} characters.`;
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return 'Email or password is wrong.';
    case 'auth/too-many-requests': return 'Too many tries. Wait about 10 minutes and try again.';
    case 'auth/network-request-failed': return 'No connection. Check your internet and try again.';
    case 'auth/requires-recent-login': return 'For safety, sign out and back in, then try again.';
    case 'auth/operation-not-allowed': return 'Email login isn’t switched on yet (Firebase → Authentication → Sign-in method → Email/Password).';
    default: return code ? fallbackError(what, code) : (e instanceof Error && e.message) || fallbackError(what, '');
  }
}
