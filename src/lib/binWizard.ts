import type { BinSchedule } from './bins.ts';

/** "Add a bin" runs one question at a time. */
export type BinStep = 'which' | 'often' | 'next' | 'confirm';

const ORDER: BinStep[] = ['which', 'often', 'next', 'confirm'];

/** What's been picked so far. Nothing is pre-picked: name '' / every null / anchor ''. */
export interface BinDraft extends Pick<BinSchedule, 'name' | 'anchor'> {
  every: BinSchedule['every'] | null;
  /** True when "Other" was chosen and `name` is typed in. */
  other: boolean;
}

export const emptyBinDraft = (): BinDraft => ({ name: '', other: false, every: null, anchor: '' });

export const nextStep = (s: BinStep): BinStep => ORDER[Math.min(ORDER.indexOf(s) + 1, ORDER.length - 1)];
export const prevStep = (s: BinStep): BinStep => ORDER[Math.max(ORDER.indexOf(s) - 1, 0)];

/** A custom name needs 2+ letters (same rule as before). */
const nameOk = (d: BinDraft) => (d.other ? d.name.trim().length >= 2 : d.name !== '');

export function canContinue(step: BinStep, d: BinDraft): boolean {
  switch (step) {
    case 'which': return nameOk(d);
    case 'often': return d.every !== null;
    case 'next': return d.anchor !== '';
    case 'confirm': return nameOk(d) && d.every !== null && d.anchor !== '';
  }
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Recycling · every 2 weeks · next Tue 8 Dec" */
export function binSummary(d: BinDraft): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.anchor);
  const date = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  const when = date ? `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}` : '–';
  return `${d.name.trim()} · ${d.every === 2 ? 'every 2 weeks' : 'every week'} · next ${when}`;
}
