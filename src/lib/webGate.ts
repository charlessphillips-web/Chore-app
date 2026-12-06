/**
 * rotawise.org is the landing page. Only these app pages still work in a browser:
 * the public legal pages (Apple needs them), the email-action page (/verify) and the owner's area. Anything else
 * goes to the landing page. Keep in step with the rewrites in firebase.json.
 */
export const PUBLIC_WEB_PATHS = ['/privacy', '/terms', '/verify'];
export const OWNER_WEB_PATHS = ['/owner', '/settings/dashboard', '/settings/inbox'];

/** "/owner/?a=1#b" → "/owner". */
export function normalizePath(p: string): string {
  const path = p.split(/[?#]/)[0] || '/';
  return path.length > 1 ? path.replace(/\/+$/, '') || '/' : path;
}

export function isOwnerWebPath(p: string): boolean {
  return OWNER_WEB_PATHS.includes(normalizePath(p));
}

export function isWebPathAllowed(p: string): boolean {
  const path = normalizePath(p);
  return PUBLIC_WEB_PATHS.includes(path) || OWNER_WEB_PATHS.includes(path);
}
