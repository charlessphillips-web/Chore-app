import { Platform } from 'react-native';

/**
 * True for the real website (rotawise.org): only the legal pages and the owner's
 * area work there (see webGate.ts). For testing the whole app in a browser, build or
 * start it with EXPO_PUBLIC_WEB_FULL_APP=1 and everything works as before.
 */
export const isLockedWebsite = Platform.OS === 'web' && process.env.EXPO_PUBLIC_WEB_FULL_APP !== '1';
