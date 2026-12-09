/**
 * Our own account emails (confirm your email, reset your password), sent by the
 * server through Resend instead of Firebase's locked templates. The links open
 * our dark page at rotawise.org/verify instead of Firebase's plain one.
 */

export const VERIFY_PAGE = 'https://rotawise.org/verify';
export type AuthEmailKind = 'verify' | 'reset';

/** Firebase's action link → the same code on our page (the API key isn't needed there). */
export function ourLink(firebaseLink: string): string {
  const p = new URL(firebaseLink).searchParams;
  const mode = p.get('mode');
  const code = p.get('oobCode');
  if (!mode || !code) throw new Error('That link has no code in it.');
  return `${VERIFY_PAGE}?${new URLSearchParams({ mode, oobCode: code }).toString()}`;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const WORDS: Record<AuthEmailKind, { subject: string; intro: string; button: string; ignore: string }> = {
  verify: {
    subject: 'Confirm your email for Rotawise',
    intro: 'Thanks for joining Rotawise. Tap the button to confirm this is your email address, so you can always get back into your account.',
    button: 'Confirm my email',
    ignore: 'If you didn’t make a Rotawise account, you can ignore this email.',
  },
  reset: {
    subject: 'Reset your Rotawise password',
    intro: 'Someone (hopefully you) asked to reset the password for this Rotawise account. Tap the button to choose a new one.',
    button: 'Choose a new password',
    ignore: 'If you didn’t ask for this, you can ignore this email. Your password stays the same.',
  },
};

/** The email for `kind`: subject, HTML (works in Mail, Gmail and Outlook) and a plain-text copy. */
export function authEmail(kind: AuthEmailKind, link: string, name?: string | null): { subject: string; html: string; text: string } {
  const w = WORDS[kind];
  const hi = `Hi ${name?.trim() ? name.trim() : 'there'},`;
  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#f4f2f8;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2f8;padding:32px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:20px;padding:32px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1b1a24;">
<tr><td style="font-size:22px;font-weight:800;letter-spacing:0.5px;color:#523C94;padding-bottom:24px;">ROTAWISE</td></tr>
<tr><td style="font-size:17px;line-height:1.5;padding-bottom:12px;">${esc(hi)}</td></tr>
<tr><td style="font-size:17px;line-height:1.5;padding-bottom:28px;">${esc(w.intro)}</td></tr>
<tr><td style="padding-bottom:28px;">
<a href="${esc(link)}" style="display:inline-block;background:#523C94;color:#ffffff;text-decoration:none;font-weight:700;font-size:17px;padding:15px 28px;border-radius:14px;">${esc(w.button)}</a>
</td></tr>
<tr><td style="font-size:14px;line-height:1.5;color:#6b6a78;padding-bottom:8px;">${esc(w.ignore)}</td></tr>
<tr><td style="font-size:13px;line-height:1.5;color:#6b6a78;padding-bottom:24px;">Button not working? Copy this link into your browser:<br><a href="${esc(link)}" style="color:#523C94;word-break:break-all;">${esc(link)}</a></td></tr>
<tr><td style="font-size:13px;color:#6b6a78;border-top:1px solid #ece9f2;padding-top:16px;">Rotawise · Fair chores for student houses · <a href="https://rotawise.org" style="color:#6b6a78;">rotawise.org</a></td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = `${hi}\n\n${w.intro}\n\n${w.button}: ${link}\n\n${w.ignore}\n\nRotawise · rotawise.org\n`;
  return { subject: w.subject, html, text };
}
