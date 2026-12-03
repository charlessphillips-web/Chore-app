/** Website version of lib/crashLog: instant updates don't apply to the website, so nothing to record. */
export function lastCrash(): { at: number; message: string; fatal: boolean; update: string | null } | null {
  return null;
}
