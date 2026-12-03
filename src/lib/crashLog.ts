/**
 * Remembers the last error that crashed the app's code, synchronously (so it
 * survives the crash), for the update report in Settings (tap the version).
 * When an instant update crashes on start, the phone silently goes back to the
 * built-in version; this is how we find out why.
 * Imported first in app/_layout.tsx so it's in place before anything else runs.
 */
import { Platform } from 'react-native';

const KEY = 'rotawise.lastCrash';
type Crash = { at: number; message: string; fatal: boolean; update: string | null };

function store() {
  if (Platform.OS === 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('expo-sqlite/kv-store') as typeof import('expo-sqlite/kv-store')).default;
  } catch {
    return null;
  }
}

function currentUpdate(): string | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const U = require('expo-updates') as typeof import('expo-updates');
    return U.isEmbeddedLaunch ? 'built-in' : U.updateId;
  } catch {
    return null;
  }
}

type Handler = (e: unknown, fatal?: boolean) => void;
const g = globalThis as unknown as { ErrorUtils?: { getGlobalHandler: () => Handler; setGlobalHandler: (h: Handler) => void } };
if (g.ErrorUtils) {
  const previous = g.ErrorUtils.getGlobalHandler();
  g.ErrorUtils.setGlobalHandler((e, fatal) => {
    try {
      const err = e as Error;
      const c: Crash = { at: Date.now(), message: `${err?.name ?? 'Error'}: ${err?.message ?? String(e)}\n${(err?.stack ?? '').split('\n').slice(0, 6).join('\n')}`.slice(0, 1500), fatal: !!fatal, update: currentUpdate() };
      store()?.setItemSync(KEY, JSON.stringify(c));
    } catch { /* never make a crash worse */ }
    previous(e, fatal);
  });
}

export function lastCrash(): Crash | null {
  try {
    const v = store()?.getItemSync(KEY);
    return v ? (JSON.parse(v) as Crash) : null;
  } catch {
    return null;
  }
}
