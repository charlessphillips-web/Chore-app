import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState as RNAppState } from 'react-native';
import { isLockedWebsite } from '../lib/website';
import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import type { FirestoreError } from 'firebase/firestore';
import { auth, isFirebaseConfigured } from '../lib/firebase';
import {
  CHECK_REMINDER_MS, clearFullPhoto, closeStaleOffer, clearRemovedHouse, sendCheckReminder, setPushToken, toMember, touchLastSeen, watchHouse, watchMembers, watchOpenRequests, watchProfile,
  watchOffers, watchRecentLogs, watchWallpaper, type MemberDoc, watchStakes,
} from '../lib/db';
import { periodEnd, periodKey, periodStart, previousPeriodKey } from '../lib/period';
import { isAway, presentWeight } from '../lib/away';
import { AWAY_UNTIL_KEY } from '../lib/homeAway';
import type { Stake } from '../lib/stakes';
import { scheduleReminders } from '../lib/reminders';
import { BIG_BINS_KEY } from '../lib/pushMessages';
import { openDebts } from '../lib/debts';
import { effectiveStatus } from '../lib/review';
import { track } from '../lib/analytics';
import { getNotificationStatus, registerForPushNotifications, type NotificationStatus } from '../lib/notifications';
import { jpegUri } from '../lib/photos';
import { hideForMe } from '../lib/block';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { applyYouColor, YOU_COLORS } from '../components/theme';
import type { ChoreLog, ChoreOffer, ChoreRequest, House, Member, UserProfile } from '../lib/types';

interface AppState {
  ready: boolean;
  error: string | null;
  /** A one-off message, e.g. "You were removed from the house". */
  notice: string | null;
  clearNotice: () => void;
  user: User | null;
  profile: UserProfile | null;
  house: House | null;
  isAdmin: boolean;
  members: Member[];
  openRequests: ChoreRequest[];
  logs: ChoreLog[];
  /** Chore offers still in progress. */
  offers: ChoreOffer[];
  /** Everything about the house has arrived (so screens can show it all at once, not bit by bit). */
  houseLoaded: boolean;
  /** House wallpaper as a data URI, if the admin set one. */
  wallpaper: string | null;
  /** House stakes suggestions for this period and the last one. */
  stakes: Stake[];
  /** Everyone's scores in another period (e.g. the last one). */
  membersIn: (period: string) => Member[];
  /** Whether this phone has notifications on. */
  notifStatus: NotificationStatus | null;
  /** Shows the phone's "allow notifications" pop-up and saves the token. */
  enableNotifications: () => Promise<NotificationStatus>;
  /** Your "you" colour (Settings → Your colour). Saved on this phone. */
  youColor: string;
  setYouColor: (hex: string) => void;
  /** Housemates you've blocked (their photos are hidden and they can't notify you). */
  blocked: string[];
  /** Photos you reported (hidden for you, saved on this phone). */
  reported: string[];
  /** Hide a photo you reported (saved on this phone). */
  markReported: (logId: string) => void;
}

const AppContext = createContext<AppState | null>(null);
const REPORTED_KEY = 'rotawise.reportedLogs';
/** One shared empty list, so "nothing yet" doesn't count as a change on every render. */
const EMPTY: never[] = [];
const allLoadedHouse = (h: HouseData | null) => !!h && ['house', 'openRequests', 'offers'].every((k) => h.got.includes(k));

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be inside <AppProvider>');
  return ctx;
}

/** Data tagged with the house it belongs to, so stale data is never shown after switching. */
interface HouseData {
  houseId: string;
  house: House | null;
  members: MemberDoc[];
  openRequests: ChoreRequest[];
  logs: ChoreLog[];
  offers: ChoreOffer[];
  wallpaper: string | null;
  /** Which of the live lists have arrived at least once. */
  got: string[];
}

const MAX_RETRIES = 5;

const YOU_KEY = 'rotawise.youColor';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  // "You" colour: load the saved one, and re-render everything when it changes.
  // Stored and passed around as the colour's id (its Dark-mode hex); colors.you is the shade in use.
  const [youColor, setYouState] = useState<string>(YOU_COLORS[0].hex);
  useEffect(() => {
    AsyncStorage.getItem(YOU_KEY).then((v) => {
      if (v && YOU_COLORS.some((c) => c.hex === v)) { applyYouColor(v); setYouState(v); }
    }).catch(() => {});
  }, []);
  const setYouColor = useCallback((hex: string) => {
    applyYouColor(hex);
    setYouState(hex);
    AsyncStorage.setItem(YOU_KEY, hex).catch(() => {});
  }, []);
  // The profile, tagged with whose it is (undefined = not loaded yet).
  const [profileState, setProfileState] = useState<{ uid: string; profile: UserProfile | null }>();
  const [houseData, setHouseData] = useState<HouseData | null>(null);
  // Retry counter for loading house data, tagged with the house.
  const [retry, setRetry] = useState<{ houseId: string; n: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [notifStatus, setNotifStatus] = useState<NotificationStatus | null>(null);
  const [error, setError] = useState<string | null>(
    isFirebaseConfigured ? null : 'Firebase is not configured. Copy .env.example to .env.local and fill it in.',
  );

  const [authChecked, setAuthChecked] = useState(false);

  // 1. Sign in silently. Each phone gets an anonymous account, kept between launches.
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthChecked(true);
      // The website is only the legal pages and the owner's area: no silent accounts there.
      if (!u && !isLockedWebsite) signInAnonymously(auth).catch((e) => setError(`Sign-in failed: ${e.message}`));
    });
  }, []);

  // 2. Their profile (demographics + which house they're in).
  useEffect(() => {
    if (!user) return;
    return watchProfile(user.uid, (profile) => setProfileState({ uid: user.uid, profile }));
  }, [user]);

  const profileReady = !!user && profileState?.uid === user.uid;
  const profile = profileReady ? profileState!.profile : null;
  const houseId = profile?.houseId ?? null;
  const attempt = retry && retry.houseId === houseId ? retry.n : 0;
  const uid = user?.uid ?? null;

  // 3. Everything about their house, live.
  useEffect(() => {
    if (!houseId || !uid) return;
    const update = (patch: Partial<HouseData>) =>
      setHouseData((prev) => {
        const base: HouseData = prev?.houseId === houseId
          ? prev
          : { houseId, house: null, members: [], openRequests: [], logs: [], offers: [], wallpaper: null, got: [] };
        const keys = Object.keys(patch);
        const got = keys.every((k) => base.got.includes(k)) ? base.got : [...new Set([...base.got, ...keys])];
        return { ...base, ...patch, got };
      });
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let failed = false;
    const onError = (e: FirestoreError) => {
      if (failed) return;
      failed = true;
      if (e.code !== 'permission-denied') {
        setError(`Couldn't load your house: ${e.message}`);
      } else if (attempt < MAX_RETRIES) {
        // Straight after joining, the server can briefly refuse reads until
        // it sees our membership. Retry a few times before giving up.
        retryTimer = setTimeout(() => setRetry({ houseId, n: attempt + 1 }), 500 * (attempt + 1));
      } else {
        // Still refused: the admin removed us from this house.
        setNotice('You were removed from your house by its admin. You can join another house with a code.');
        clearRemovedHouse(uid).catch((err) => setError(err.message));
      }
    };
    const unsubs = [
      watchHouse(houseId, (house) => update({ house }), onError),
      watchMembers(houseId, (members) => update({ members }), onError),
      watchOpenRequests(houseId, (openRequests) => update({ openRequests }), onError),
      watchRecentLogs(houseId, (logs) => update({ logs }), onError),
      watchOffers(houseId, (offers) => update({ offers }), onError),
      watchWallpaper(houseId, (w) => update({ wallpaper: w ? jpegUri(w) : null }), onError),
    ];
    return () => {
      clearTimeout(retryTimer);
      unsubs.forEach((u) => u());
    };
  }, [houseId, uid, attempt]);

  // 3a. Count app opens (anonymous).
  useEffect(() => {
    if (uid) track('app_open');
  }, [uid]);

  // 3b. Once per app open: mark yourself active (for the owner's dashboard).
  useEffect(() => {
    if (!houseId || !uid) return;
    const t = setTimeout(() => touchLastSeen(houseId, uid).catch(() => {}), 3000);
    return () => clearTimeout(t);
  }, [houseId, uid]);

  // 4. Once in a house: if notifications are allowed, save this phone's
  // token. (If not, Home explains why and asks — see NotificationCard.)
  // Checked again whenever the app comes back to the front, e.g. after the
  // user turned notifications on in their phone's Settings.
  useEffect(() => {
    if (!houseId || !uid) return;
    let cancelled = false;
    const check = () =>
      getNotificationStatus().then((status) => {
        if (cancelled) return;
        setNotifStatus(status);
        if (status === 'granted') {
          registerForPushNotifications({ ask: false }).then((token) => {
            if (!cancelled && token) setPushToken(houseId, uid, token).catch(() => {});
          });
        }
      });
    check();
    const sub = RNAppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [houseId, uid]);

  const enableNotifications = useCallback(async (): Promise<NotificationStatus> => {
    const token = await registerForPushNotifications({ ask: true });
    if (token && houseId && uid) await setPushToken(houseId, uid, token).catch(() => {});
    const status = await getNotificationStatus();
    setNotifStatus(status);
    return status;
  }, [houseId, uid]);

  const current = houseData && houseData.houseId === houseId ? houseData : null;
  const house = current?.house ?? null;

  // 3b. House stakes for this period and the last one (only if switched on).
  const stakePeriods = house?.stakes ? [periodKey(new Date(), house.reset), previousPeriodKey(new Date(), house.reset)].join(',') : '';
  const [stakesData, setStakesData] = useState<{ key: string; stakes: Stake[] } | null>(null);
  useEffect(() => {
    if (!stakePeriods || !houseId) return;
    const key = `${houseId}|${stakePeriods}`;
    return watchStakes(houseId, stakePeriods.split(','), (stakes) => setStakesData({ key, stakes }), () => {});
  }, [houseId, stakePeriods]);
  const stakes = stakesData && stakesData.key === `${houseId}|${stakePeriods}` ? stakesData.stakes : (EMPTY as Stake[]);

  // 4b. Chores logged 12+ hours ago that still need checks: remind the people
  // who haven't checked (once per chore, whichever phone gets there first).
  const remindIds = (current?.logs ?? [])
    .filter((l) => l.status === 'pending' && !l.checkReminderSent && l.checks.length < l.checksNeeded)
    .filter((l) => { const age = new Date().getTime() - l.at; return age > CHECK_REMINDER_MS && age < 24 * 3_600_000; })
    .map((l) => l.id)
    .join(',');
  useEffect(() => {
    if (!remindIds || !houseId || !current) return;
    for (const id of remindIds.split(',')) {
      const log = current.logs.find((l) => l.id === id);
      const members = current.members.map((m) => toMember(m.id, m.data, ''));
      if (log) sendCheckReminder(houseId, log, members).catch(() => {});
    }
    // Only re-run when the set of chores needing a reminder changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remindIds]);

  // 4c. Checked (or 24h-old) chores: delete the full photo, keep the thumbnail.
  const clearIds = (current?.logs ?? [])
    .filter((l) => !l.photoDeleted && (l.status !== 'pending' || new Date().getTime() - l.at > 24 * 3_600_000))
    .map((l) => l.id)
    .join(',');
  useEffect(() => {
    if (!clearIds || !houseId) return;
    for (const id of clearIds.split(',')) clearFullPhoto(houseId, id).catch(() => {});
  }, [clearIds, houseId]);

  // 4b. Tidy up: an open money offer whose chore has since been done (or cancelled) closes.
  const staleOffers = allLoadedHouse(current)
    ? current!.offers.filter((o) => (o.status === 'open' || o.status === 'agreed') && !current!.openRequests.some((r) => r.id === o.id)).map((o) => o.id).join(',')
    : '';
  useEffect(() => {
    if (!staleOffers || !houseId) return;
    for (const id of staleOffers.split(',')) closeStaleOffer(houseId, id).catch(() => {});
  }, [staleOffers, houseId]);

  // 5. Phone reminders (bin night, leaderboard reset, Sunday summary), redone whenever they change:
  // e.g. someone logs the bins (tonight's reminders stop) or they're given to someone.
  const myDoc = current?.members.find((m) => m.id === uid)?.data;
  const binLogs = (current?.logs ?? []).filter((l) => l.choreKey === BIG_BINS_KEY && l.status !== 'rejected').map((l) => l.at);
  const binReq = (current?.openRequests ?? []).find((r) => r.choreKey === BIG_BINS_KEY && r.kind === 'needs');
  // Chores you've been given and not done yet: your phone keeps reminding you.
  const myTurns = (current?.openRequests ?? [])
    .filter((r) => r.assignedTo === uid && r.status === 'open')
    .map((r) => ({ id: r.id, kind: r.kind, needs: r.needs, choreKey: r.choreKey, choreName: r.choreName, createdAt: r.createdAt }));
  // Money you owe for chore deals (checked, not paid): reminded every evening.
  const owed = openDebts(current?.offers ?? [], (o) => {
    const l = (current?.logs ?? []).find((x) => x.id === o.logId);
    if (!l) return { at: o.createdAt, checked: true };
    const st = effectiveStatus(l);
    return { at: l.at, checked: st === 'verified' || st === 'auto_verified' };
  }).filter((d) => d.from === uid);
  const owing = owed.length
    ? { names: [...new Set(owed.map((d) => d.toName))], total: owed.reduce((n, d) => n + d.amount, 0), since: Math.min(...owed.map((d) => d.since)) }
    : null;
  // Only once everything's loaded, so a half-loaded house doesn't wipe reminders.
  const allLoaded = !!current && ['house', 'members', 'openRequests', 'logs'].every((k) => current.got.includes(k));
  const reminderKey = house && uid && notifStatus === 'granted' && allLoaded
    ? JSON.stringify({
      bins: house.bins, prefs: myDoc?.notifPrefs ?? {}, end: periodEnd(new Date(), house.reset).getTime(), binLogs,
      turn: binReq ? { uid: binReq.assignedTo, name: binReq.assignedToName } : null, me: uid, aways: myDoc?.aways ?? [], turns: myTurns, owing,
    })
    : null;
  useEffect(() => {
    if (!reminderKey) return;
    const r = JSON.parse(reminderKey);
    scheduleReminders({
      binNight: { bins: r.bins, binLogs: r.binLogs, turn: r.turn, me: r.me, aways: r.aways },
      prefs: r.prefs,
      periodEnd: new Date(r.end),
      turns: r.turns,
      owing: r.owing,
    }).catch(() => {});
  }, [reminderKey]);
  // Scores for the current period, using the house's reset setting.
  const period = periodKey(new Date(), house?.reset);
  // Away days shrink your fair share for this period; away now = not asked to do chores.
  // Recalculated at most once a minute (and whenever the data changes), so screens don't redraw for nothing.
  const minute = Math.floor(new Date().getTime() / 60_000);
  const reset = house?.reset;
  const resetKey = JSON.stringify(reset ?? null);
  const myAways = (current?.members ?? []).find((m) => m.id === uid)?.data.aways;
  const awayUntilNote = JSON.stringify(myAways ?? []);
  useEffect(() => {
    const trips = JSON.parse(awayUntilNote) as { from: number; until: number }[];
    const t = Date.now();
    const on = trips.find((a) => a.from <= t && t < a.until);
    AsyncStorage.setItem(AWAY_UNTIL_KEY, String(on?.until ?? 0)).catch(() => {});
  }, [awayUntilNote]);
  // Report and block (lib/block): what you've blocked is on your member doc; photos you reported are on this phone.
  const [reported, setReported] = useState<string[]>([]);
  useEffect(() => {
    AsyncStorage.getItem(REPORTED_KEY).then((v) => {
      const a: unknown = JSON.parse(v ?? '[]');
      if (Array.isArray(a)) setReported((r) => [...new Set([...a.filter((x): x is string => typeof x === 'string'), ...r])]);
    }).catch(() => {});
  }, []);
  const markReported = useCallback((logId: string) => {
    setReported((r) => {
      const next = [...r.filter((x) => x !== logId), logId].slice(-200);
      AsyncStorage.setItem(REPORTED_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);
  const myBlocked = (current?.members ?? []).find((m) => m.id === uid)?.data.blocked;
  const blockedKey = JSON.stringify(Array.isArray(myBlocked) ? myBlocked.filter((b: unknown) => typeof b === 'string') : []);
  const blocked: string[] = useMemo(() => JSON.parse(blockedKey), [blockedKey]);
  const rawLogs = current?.logs;
  const logs = useMemo(() => hideForMe(rawLogs ?? EMPTY, blocked, reported), [rawLogs, blocked, reported]);
  const rawMembers = current?.members;
  const members: Member[] = useMemo(() => {
    const nowMs = Math.max(minute * 60_000, new Date().getTime());
    const r = JSON.parse(resetKey) as typeof reset;
    const pStart = periodStart(new Date(nowMs), r ?? undefined).getTime();
    const pEnd = periodEnd(new Date(nowMs), r ?? undefined).getTime();
    return (rawMembers ?? []).map((m) => {
      const x = toMember(m.id, m.data, period);
      // A blocked housemate's photo (as their picture) is hidden too; drawn characters stay.
      if (blocked.includes(x.uid) && x.avatar?.kind === 'photo') x.avatar = null;
      return { ...x, weight: presentWeight(x.aways, pStart, pEnd), away: isAway(x.aways, nowMs) };
    });
  }, [rawMembers, period, minute, resetKey, blocked]);
  const membersIn = useCallback((p: string) => (rawMembers ?? []).map((m) => {
    const x = toMember(m.id, m.data, p);
    if (blocked.includes(x.uid) && x.avatar?.kind === 'photo') x.avatar = null;
    return x;
  }), [rawMembers, blocked]);
  const clearNotice = useCallback(() => setNotice(null), []);
  const value: AppState = useMemo(() => ({
    // On the website nobody is signed in until the owner signs in, and that's "ready" too.
    ready: profileReady || (isLockedWebsite && authChecked && !user),
    error,
    notice,
    clearNotice,
    user,
    profile,
    house,
    isAdmin: !!house && !!uid && house.adminUid === uid,
    members,
    openRequests: current?.openRequests ?? EMPTY,
    logs,
    offers: current?.offers ?? EMPTY,
    wallpaper: current?.wallpaper ?? null,
    houseLoaded: !!current && ['house', 'members', 'openRequests', 'logs', 'offers'].every((k) => current.got.includes(k)),
    stakes,
    membersIn,
    notifStatus,
    enableNotifications,
    youColor,
    setYouColor,
    blocked,
    reported,
    markReported,
  }), [blocked, reported, markReported, logs, profileReady, authChecked, error, notice, clearNotice, user, profile, house, uid, members, current, stakes, membersIn, notifStatus, enableNotifications, youColor, setYouColor]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
