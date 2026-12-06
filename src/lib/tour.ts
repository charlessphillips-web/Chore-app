export type TourTab = 'home' | 'checks' | 'leaderboard' | 'pay' | 'house';

export interface TourStep {
  target: string;
  tab: TourTab;
  title: string;
  text: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    target: 'chore-tile',
    tab: 'home',
    title: 'Your chores',
    text: 'Each room has its own page. Tap a chore there when you’ve done it and snap a photo. You can also ask someone, or pay them to do it.',
  },
  {
    target: 'tab-checks',
    tab: 'checks',
    title: 'Checks',
    text: 'Housemates’ photos land here. Tick if it’s done, or send it back.',
  },
  {
    target: 'tab-leaderboard',
    tab: 'leaderboard',
    title: 'Ranks',
    text: 'Who’s doing their fair share this period.',
  },
  {
    target: 'tab-pay',
    tab: 'pay',
    title: 'Pay',
    text: 'When a chore’s given to you, you can pay a housemate to do it instead. Set a price here, they do it, you pay them, and the points are yours. You can also earn money doing theirs.',
  },
  {
    target: 'tab-house',
    tab: 'house',
    title: 'House',
    text: 'Your housemates. Tap a name to see what they’ve done. The house code invites people.',
  },
  {
    target: 'bell',
    tab: 'home',
    title: 'Notifications',
    text: 'Whose turn it is, photos to check and who’s paid you.',
  },
  {
    target: 'avatar',
    tab: 'home',
    title: 'You and Settings',
    text: 'Your picture opens Settings: profile, bin days, light or dark mode.',
  },
];

/**
 * Index of the next step after `from` whose target is not in `skip`.
 * Returns TOUR_STEPS.length when there are no more steps to show.
 */
export function nextIndex(from: number, skip: ReadonlySet<string>): number {
  for (let i = from + 1; i < TOUR_STEPS.length; i++) {
    if (!skip.has(TOUR_STEPS[i].target)) return i;
  }
  return TOUR_STEPS.length;
}

export function tourKey(uid: string): string {
  return `tour-done:${uid}`;
}
