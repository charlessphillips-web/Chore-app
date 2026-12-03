/**
 * Dark / Light / Match my phone, remembered on this phone (a tiny
 * on-device key-value store). Read synchronously when the app starts.
 */
import Storage from 'expo-sqlite/kv-store';

export type AppearancePref = 'dark' | 'light' | 'system';
const KEY = 'rotawise.appearance';

export function readAppearance(): AppearancePref {
  try {
    const v = Storage.getItemSync(KEY);
    // Nothing picked yet: follow the phone's own light/dark setting.
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

/** Remember the choice (the theme switches live: see setAppearance in components/theme). */
export function saveAppearance(pref: AppearancePref): void {
  try { Storage.setItemSync(KEY, pref); } catch { /* keeps working for this session */ }
}
