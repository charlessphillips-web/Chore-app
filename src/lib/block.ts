/**
 * Report and block (Apple asks for both when people share photos).
 * Blocking a housemate = you stop seeing their photos, notes, picture and
 * reactions, and their phone stops sending you notifications. Chores still
 * rotate as normal. Reporting sends it to the Rotawise team (owner inbox).
 */

/** Most people one person can block (a house is small). */
export const MAX_BLOCKED = 50;

export const REPORT_REASONS = ['Rude or sexual photo', 'Bullying or harassment', 'Spam or fake', 'Something else'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_DETAILS_MAX = 300;

/** True if this housemate has blocked the sender (so the sender's phone doesn't notify them). */
export function mutedBy(m: { blocked?: string[] | null }, sender: string | null | undefined): boolean {
  return !!sender && (m.blocked ?? []).includes(sender);
}

/** Your new blocked list after blocking/unblocking someone. */
export function toggleBlocked(list: string[], uid: string, block: boolean): string[] {
  const rest = list.filter((u) => u !== uid);
  return block ? [...rest, uid].slice(-MAX_BLOCKED) : rest;
}

interface LogLike {
  id: string;
  userId: string;
  photoThumb: string | null;
  beforePhoto: string | null;
  note: string | null;
  reactions: Record<string, string>;
  hidden?: boolean;
}

/**
 * What you see of the house's chores: logs by people you've blocked, or that
 * you reported, lose their photos and note (hidden: true); reactions from
 * people you've blocked are dropped. Everything else is untouched.
 */
export function hideForMe<T extends LogLike>(logs: T[], blocked: string[], reported: string[]): T[] {
  if (!blocked.length && !reported.length) return logs;
  return logs.map((l) => {
    const hide = blocked.includes(l.userId) || reported.includes(l.id);
    const reacts = Object.entries(l.reactions ?? {});
    const kept = reacts.filter(([who]) => !blocked.includes(who));
    if (!hide && kept.length === reacts.length) return l;
    const out = { ...l, reactions: Object.fromEntries(kept) };
    return hide ? { ...out, photoThumb: null, beforePhoto: null, note: null, hidden: true } : out;
  });
}

/** The report's text for the owner inbox, e.g. "Report about Sam: Spam or fake. They keep..." */
export function reportMessage(name: string, reason: ReportReason, details: string, what: 'photo' | 'person'): string {
  const extra = details.trim().slice(0, REPORT_DETAILS_MAX);
  return `Report about ${name} (${what === 'photo' ? 'a photo' : 'the person'}): ${reason}.${extra ? ` ${extra}` : ''}`;
}
