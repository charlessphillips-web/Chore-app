export type EmailActionMode = 'verifyEmail' | 'resetPassword' | 'recoverEmail';
const MODES: string[] = ['verifyEmail', 'resetPassword', 'recoverEmail'];

/** Reads the link Firebase puts in its emails: "?mode=verifyEmail&oobCode=abc&apiKey=…". */
export function parseEmailAction(search: string): { mode: EmailActionMode | null; code: string | null } {
  const p = new URLSearchParams(search);
  const mode = p.get('mode');
  return {
    mode: mode && MODES.includes(mode) ? (mode as EmailActionMode) : null,
    code: p.get('oobCode') || null,
  };
}
