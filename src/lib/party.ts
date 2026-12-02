/**
 * Party clean-up: a checklist of jobs with fixed sizes (Quick 1, Medium 2,
 * Big 3). People claim a job, do it, and log it with a photo like any chore
 * (checked as normal). "Did it with…" shares a job's points. A party can be
 * "hosts only": only the people who threw it can claim jobs.
 */
import type { ChoreSize } from './chores.ts';

export interface PartyJob {
  id: string;
  name: string;
  size: ChoreSize;
  /** Who's claimed (or done) it. */
  by: string | null;
  byName: string | null;
  /** Set when it's been logged with a photo. */
  logId: string | null;
}

export interface Party {
  id: string;
  name: string;
  createdBy: string;
  createdByName: string;
  createdAt: number;
  hosts: string[];
  hostsOnly: boolean;
  open: boolean;
  jobs: PartyJob[];
}

/** The ready-made list. `on` = ticked by default. */
export const PARTY_JOBS: { id: string; name: string; size: ChoreSize; on: boolean }[] = [
  { id: 'cans', name: 'Collect cans and bottles', size: 1, on: true },
  { id: 'binbags', name: 'Bag up rubbish and take it out', size: 1, on: true },
  { id: 'tables', name: 'Wipe tables and sides', size: 1, on: true },
  { id: 'furniture', name: 'Put furniture back', size: 1, on: true },
  { id: 'glasses', name: 'Wash glasses and cups', size: 2, on: true },
  { id: 'hoover', name: 'Hoover', size: 2, on: true },
  { id: 'recycling', name: 'Sort the recycling', size: 2, on: true },
  { id: 'kitchen', name: 'Clean the kitchen', size: 2, on: true },
  { id: 'toilet', name: 'Clean the toilet', size: 2, on: true },
  { id: 'floors', name: 'Mop sticky floors', size: 3, on: true },
  { id: 'garden', name: 'Clear the garden', size: 3, on: false },
  { id: 'bathroom', name: 'Full bathroom clean', size: 3, on: false },
  { id: 'sick', name: 'Clean up sick', size: 3, on: false },
];

/** The chore key a party job is logged under (so it counts in the scores). */
export const partyChoreKey = (jobId: string) => `party ${jobId}`;

/** Can this person claim jobs at this party? */
export const canJoin = (p: Party, uid: string) => p.open && (!p.hostsOnly || p.hosts.includes(uid));

export function partyProgress(p: Party): { done: number; claimed: number; total: number; points: number; pointsDone: number } {
  const done = p.jobs.filter((j) => j.logId).length;
  return {
    done,
    claimed: p.jobs.filter((j) => j.by && !j.logId).length,
    total: p.jobs.length,
    points: p.jobs.reduce((n, j) => n + j.size, 0),
    pointsDone: p.jobs.filter((j) => j.logId).reduce((n, j) => n + j.size, 0),
  };
}

/** Jobs in the order to show: yours first, then free ones (big first), then others', then done. */
export function sortJobs(jobs: PartyJob[], uid: string): PartyJob[] {
  const rank = (j: PartyJob) => (j.logId ? 3 : j.by === uid ? 0 : !j.by ? 1 : 2);
  return [...jobs].sort((a, b) => rank(a) - rank(b) || b.size - a.size || a.name.localeCompare(b.name));
}

/** Most jobs one person can hold (claimed, not done) at once, so nobody hogs the easy ones. */
export const MAX_CLAIMED = 2;
