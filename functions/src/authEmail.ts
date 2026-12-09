/**
 * Sends our own account emails through Resend (Firebase's templates are locked
 * for this project). The phone calls this; if it fails, the phone falls back to
 * Firebase's built-in email, so nobody is ever left without one.
 *
 * Deploy ONLY this function (npm run deploy:email): the other functions in
 * index.ts would send push notifications that phones already send themselves.
 */
import { createHash } from 'node:crypto';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { authEmail, ourLink, type AuthEmailKind } from '../../src/lib/authEmails.ts';

const RESEND_API_KEY = defineSecret('RESEND_API_KEY');
const FROM = 'Rotawise <noreply@rotawise.org>';
const GAP_MS = 60_000; // one email per address per minute
const PER_DAY = 10; // and at most 10 a day

/** Stops anyone using the reset form to flood someone's inbox. */
async function allowed(email: string): Promise<boolean> {
  const ref = getFirestore().collection('mailLimits').doc(createHash('sha256').update(email).digest('hex'));
  const now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10);
  return getFirestore().runTransaction(async (t) => {
    const d = (await t.get(ref)).data() as { last?: number; day?: string; count?: number } | undefined;
    if (d?.last && now - d.last < GAP_MS) return false;
    const count = d?.day === day ? (d.count ?? 0) : 0;
    if (count >= PER_DAY) return false;
    t.set(ref, { last: now, day, count: count + 1, at: FieldValue.serverTimestamp() });
    return true;
  });
}

export const authEmailSend = onCall({ region: 'europe-west2', secrets: [RESEND_API_KEY], maxInstances: 5 }, async (req) => {
  const kind = req.data?.kind as AuthEmailKind;
  if (kind !== 'verify' && kind !== 'reset') throw new HttpsError('invalid-argument', 'Unknown email.');

  // Confirm-your-email goes to the signed-in person's own address; a reset goes to the address typed in.
  const email = String(kind === 'verify' ? (req.auth?.token.email ?? '') : (req.data?.email ?? '')).trim().toLowerCase();
  if (kind === 'verify' && !req.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpsError('invalid-argument', 'That email address doesn’t look right.');
  if (!(await allowed(email))) throw new HttpsError('resource-exhausted', 'We just sent one. Wait a minute, and check your Junk folder too.');

  // Check the account exists first: with Firebase's email-enumeration protection on, an unknown
  // address doesn't fail, it just comes back without a link (auth/internal-error).
  try {
    await getAuth().getUserByEmail(email);
  } catch (e) {
    if ((e as { code?: string }).code === 'auth/user-not-found') return { sent: true };
    throw e;
  }

  let link: string;
  try {
    link = ourLink(kind === 'verify' ? await getAuth().generateEmailVerificationLink(email) : await getAuth().generatePasswordResetLink(email));
  } catch (e) {
    // No account with that email: say nothing (so the form can't be used to find out who has one).
    if ((e as { code?: string }).code === 'auth/user-not-found' || (e as { code?: string }).code === 'auth/email-not-found') return { sent: true };
    throw e;
  }
  const name = typeof req.data?.name === 'string' ? req.data.name.slice(0, 40) : null;
  const mail = authEmail(kind, link, kind === 'verify' ? name : null);

  // Keys are re_ plus letters/digits/underscores; strip anything a terminal paste may have added.
  const key = RESEND_API_KEY.value().replace(/[^A-Za-z0-9_]/g, '');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'User-Agent': 'rotawise-functions/1.0', 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [email], subject: mail.subject, html: mail.html, text: mail.text }),
  });
  if (!res.ok) {
    console.error('RESEND REFUSED', res.status, (await res.text()).slice(0, 300), `key looks ok: ${key.startsWith('re_')}, length ${key.length}, raw length ${RESEND_API_KEY.value().length}`);
    throw new HttpsError('unavailable', `Resend ${res.status}`);
  }
  return { sent: true };
});
