/**
 * Rotawise look.
 *   Dark: graded. Rotawise purple at the top of each main screen, fading to
 *   black by the chores (see Screen's TopGlow). Plum-black tiles, peach for
 *   "you" and the main buttons.
 *   Light: lavender paper. White tiles on a pale lilac-grey page, #523C94
 *   for "you" and the main buttons.
 * Picked once when the app starts (Settings → Appearance).
 */
import { Appearance, Platform } from 'react-native';
import { readAppearance, type AppearancePref } from '../lib/appearance';

/** The Rotawise purple. */
export const PURPLE = '#523C94';

const DARK = {
  bg: '#000000',
  card: '#16121C',
  cardRaised: '#211A2C',
  border: '#1F1828',
  /** Hairlines between list rows and around inputs. */
  line: '#2A2236',
  text: '#F1EDF7',
  muted: '#9C93AB',
  faint: '#837A92',
  /** Text on filled (primary / "you") buttons and tiles. */
  inverse: '#1E1424',
  /** Main buttons. */
  primary: '#FFB38A',
  primaryBright: '#FFB38A',
  outline: '#2A2236',
  primaryText: '#1E1424',
  /** "You" (your tiles, your bar, your name). Peach unless you pick another in Settings → Your colour. */
  you: '#FFB38A',
  /** Links and highlights: the same peach as everything else in Dark. */
  brand: '#FFB38A',
  /** Circle behind a chore's icon on a tile, and the icon itself. */
  iconBg: '#24212A',
  iconFg: '#F1EDF7',
  success: '#4ADE80',
  danger: '#FF5A5A',
  warning: '#FFA06B',
};

const LIGHT: typeof DARK = {
  bg: '#F2F0F6',
  card: '#FFFFFF',
  cardRaised: '#EEEBF5',
  border: '#E6E2EE',
  line: '#E2DEEA',
  text: '#1B1726',
  muted: '#6B6479',
  faint: '#857E93',
  inverse: '#FFFFFF',
  primary: PURPLE,
  primaryBright: PURPLE,
  outline: '#E2DEEA',
  primaryText: '#FFFFFF',
  you: PURPLE,
  brand: PURPLE,
  iconBg: '#F0EDF6',
  iconFg: PURPLE,
  success: '#16A34A',
  danger: '#DC2626',
  warning: '#B4532A',
};

/** Dark mode's purple fade at the top of main screens (top → black). */
export const TOP_GLOW = ['#33255E', '#241A3C', '#120E19', '#000000'] as const;

/*
 * Live theme. Everything below is updated IN PLACE when the mode changes
 * (phone switches light/dark, or Settings → Appearance), then the app
 * repaints without restarting: styles are made with themed() and the root
 * layout remounts the screens (navigation is kept).
 */
const supportsOverride = () => Platform.OS !== 'web' && typeof Appearance.setColorScheme === 'function';
const phoneIsLight = () => Appearance.getColorScheme() === 'light';
/** Sign-up (intro, account, joining a house) is always dark, so it looks the same for everyone. */
let signUpDark = false;
const lightFor = (pref: AppearancePref) => !signUpDark && (pref === 'system' ? phoneIsLight() : pref === 'light');

/** Dark / Light / Match my phone (Settings → Appearance). */
export let appearance: AppearancePref = readAppearance();
// Native bits (keyboard, alerts, tab bar glass) follow the app's choice too.
if (supportsOverride()) Appearance.setColorScheme(appearance === 'system' ? 'unspecified' : appearance);
/** Is the app in Light mode right now? */
export let isLight = lightFor(appearance);

export const colors = { ...(isLight ? LIGHT : DARK) };

/** Each tab's colour (tab bar, page title): one accent everywhere, so the app reads as one thing. */
export const tabColors = { home: colors.primary, checks: colors.primary, leaderboard: colors.primary, pay: colors.primary, house: colors.primary, settings: colors.muted };
export type TabName = keyof typeof tabColors;

/** Streak orange. */
export let streakColor = isLight ? '#C36A00' : '#FFA06B';

/**
 * Colours you can pick for "you" (Settings → Your colour). `hex` is the saved
 * id; `dark` and `light` are what's shown in each mode. The first is the
 * Rotawise default (peach in Dark, purple in Light).
 */
export const YOU_COLORS = [
  { name: 'Rotawise', hex: '#9381F2', dark: '#FFB38A', light: PURPLE },
  { name: 'Blue', hex: '#5B9BFF', dark: '#5B9BFF', light: '#2F6FEB' },
  { name: 'Green', hex: '#3DD6B0', dark: '#3DD6B0', light: '#0E9A76' },
  { name: 'Orange', hex: '#F5A524', dark: '#F5A524', light: '#C36A00' },
  { name: 'Pink', hex: '#FF7AB6', dark: '#FF7AB6', light: '#D63F80' },
  { name: 'Red', hex: '#FF5C5C', dark: '#FF5C5C', light: '#D63434' },
] as const;

let youId: string | null = null;
/** Set the "you" colour from its id. AppContext calls this, then re-renders everything. */
export function applyYouColor(hex: string) {
  youId = hex;
  const c = YOU_COLORS.find((x) => x.hex === hex);
  if (c) colors.you = isLight ? c.light : c.dark;
}

/** Your colour at full brightness (the Dark-mode shade), whatever the mode: Wrapped uses it as its background. */
export const youVivid = () => (YOU_COLORS.find((x) => x.hex === youId) ?? YOU_COLORS[0]).dark;

/** A swatch's colour as shown in the current mode. */
export const swatch = (c: (typeof YOU_COLORS)[number]) => (isLight ? c.light : c.dark);

/** A soft background in a colour (selected chips): dark tint in Dark mode, pale tint in Light. */
export function soft(hex: string): string {
  return isLight ? tint(hex, 0.85) : shade(hex, 0.75);
}

/** Mix a colour with white (amount 0–1), e.g. for lighter confetti. */
export function tint(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount).toString(16).padStart(2, '0');
  return `#${mix((n >> 16) & 255)}${mix((n >> 8) & 255)}${mix(n & 255)}`;
}

/** Mix a colour with black (amount 0–1), e.g. for a dark selected chip. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c * (1 - amount)).toString(16).padStart(2, '0');
  return `#${mix((n >> 16) & 255)}${mix((n >> 8) & 255)}${mix(n & 255)}`;
}

/** Font names (loaded in app/_layout.tsx). */
export const fonts = {
  mono: 'SpaceMono_400Regular',
  monoBold: 'SpaceMono_700Bold',
  /** Condensed bold for the ROTAWISE wordmark. */
  display: 'BarlowCondensed_700Bold',
};

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = 14;

export const type = {
  title: { fontSize: 30, fontWeight: '700' as const, color: colors.text, letterSpacing: -1 },
  heading: { fontSize: 18, fontWeight: '600' as const, color: colors.text, letterSpacing: -0.3 },
  body: { fontSize: 16, color: colors.text },
  small: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  /** Small grey label above a list or field. */
  label: { fontSize: 13, fontWeight: '600' as const, color: colors.muted },
  /** Section heading on a main screen ("Today", "Chores"). */
  section: { fontSize: 21, fontWeight: '700' as const, color: colors.text, letterSpacing: -0.4 },
  /** Big bold numbers (scores, prices). */
  number: { fontWeight: '700' as const, color: colors.text, letterSpacing: -2 },
};

/** Header style for stack screens. */
export const darkHeader = {
  headerStyle: { backgroundColor: colors.bg },
  headerTintColor: colors.text,
  headerTitleStyle: { fontSize: 17, fontWeight: '600' as const },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.bg },
};

// ---------- Switching live ----------

let version = 0;
const listeners = new Set<(v: number) => void>();
/** Goes up by one each time the colours change. */
export const themeVersion = () => version;
export function onThemeChange(cb: (v: number) => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

/** Re-check light/dark (call when the phone's setting changes). */
export function syncTheme() {
  const light = lightFor(appearance);
  if (light === isLight) return;
  isLight = light;
  Object.assign(colors, isLight ? LIGHT : DARK);
  if (youId) applyYouColor(youId);
  for (const k of Object.keys(tabColors) as TabName[]) tabColors[k] = k === 'settings' ? colors.muted : colors.primary;
  streakColor = isLight ? '#C36A00' : '#FFA06B';
  for (const t of Object.values(type)) if ('color' in t) t.color = t === type.small || t === type.label ? colors.muted : colors.text;
  darkHeader.headerStyle.backgroundColor = colors.bg;
  darkHeader.headerTintColor = colors.text;
  darkHeader.contentStyle.backgroundColor = colors.bg;
  version += 1;
  listeners.forEach((l) => l(version));
}

/** Dark while someone's signing up (not in a house yet); their own choice once they're in. */
export function setSignUpDark(on: boolean) {
  if (signUpDark === on) return;
  signUpDark = on;
  syncTheme();
}

/** Settings → Appearance: switch now, no restart. */
export function setAppearance(pref: AppearancePref) {
  appearance = pref;
  if (supportsOverride()) Appearance.setColorScheme(pref === 'system' ? 'unspecified' : pref);
  syncTheme();
  // Same mode as before (e.g. "Match my phone" while the phone is dark): still repaint the ticks.
  version += 1;
  listeners.forEach((l) => l(version));
}

/**
 * StyleSheet that follows the live theme: `const styles = themed(() => StyleSheet.create({...}))`.
 * Rebuilt the first time it's read after the mode changes.
 */
export function themed<T extends object>(make: () => T): T {
  let made: T | null = null;
  let at = -1;
  const current = () => {
    if (at !== version || !made) { made = make(); at = version; }
    return made;
  };
  return new Proxy({} as T, { get: (_t, k) => (current() as Record<string | symbol, unknown>)[k] });
}
