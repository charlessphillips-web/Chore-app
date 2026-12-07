import {
  collectionGroup, count, getAggregateFromServer, getCountFromServer, getDocs, sum, Timestamp,
  collection, deleteDoc, deleteField, doc, getDoc, increment, limit, onSnapshot, orderBy, query,
  arrayRemove, arrayUnion, runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch,
  type DocumentData, type FirestoreError,
} from 'firebase/firestore';
import { deleteUser, signOut } from 'firebase/auth';
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { auth, db } from './firebase';
import { generateHouseCode, normaliseHouseCode } from './houseCode';
import { bathroomUsers, choreKey, choreSize, cleanChoreName, DEFAULT_CHORES, type HouseChore } from './chores';
import { MAX_SUPPLY_PRICE, pickBuyer, supplyUsers, type Supply } from './supplies';
import { MAX_HELPERS, shareOf } from './together';
import { canJoin, MAX_CLAIMED, type Party, type PartyJob } from './party';
import { openTaskCounts, pickAssignee } from './assign';
import { awayDaysBetween, type Away } from './away';
import { afterChore, milestoneHit, seedStreak, type Streak } from './streak';
import { checksNeededFor, needsRedo } from './review';
import { DEFAULT_RESET_MONTHS, periodKey, toResetRule, type ResetRule } from './period';
import type { ChoreLog, ChoreOffer, ChoreRequest, House, Member, ProfileDetails, UserProfile } from './types';
import type { PayChoice } from './money';
import * as Push from './pushMessages';
import { binNightNow, logCreated } from './pushEvents';
import { cancelTonightsBinReminders } from './binsDoneTask';
import { notifyQuietly, sendBinsDone, sendNotifications, sendOwnerAlert, sendWake } from './notify';
import { cancelTurnReminders } from './reminders';
import { toAvatar, type Avatar } from './avatar';
import type { HouseArea } from './postcode';
import { PRIVACY_VERSION } from './legal';
import type { NotifyPrefs } from './notifyPrefs';
import type { BinSchedule } from './bins';
import { track } from './analytics';
import { STAKE_MAX, type Stake, type StakeKind } from './stakes';
import { MAX_BLOCKED, reportMessage, type ReportReason } from './block';

// Firestore stores server timestamps; the app works in millis.
const ms = (v: unknown): number | null =>
  v && typeof (v as Timestamp).toMillis === 'function' ? (v as Timestamp).toMillis() : null;

type OnError = (e: FirestoreError) => void;

const userRef = (uid: string) => doc(db, 'users', uid);
const houseRef = (houseId: string) => doc(db, 'houses', houseId);
const memberRef = (houseId: string, uid: string) => doc(db, 'houses', houseId, 'members', uid);
const codeRef = (code: string) => doc(db, 'houseCodes', code);
const wallpaperRef = (houseId: string) => doc(db, 'houses', houseId, 'wallpaper', 'current');

// ---------- Profile ----------

export async function createProfile(uid: string, p: ProfileDetails): Promise<void> {
  await setDoc(userRef(uid), {
    ...p, houseId: null, createdAt: serverTimestamp(),
    privacyVersion: PRIVACY_VERSION, privacyAcceptedAt: serverTimestamp(),
  });
  track('signup');
}

/** Records that you agreed to the current privacy policy. */
export async function acceptPrivacy(uid: string): Promise<void> {
  await updateDoc(userRef(uid), { privacyVersion: PRIVACY_VERSION, privacyAcceptedAt: serverTimestamp() });
}

/** Edits your details. Your housemates see your new username straight away. */
export async function updateProfile(uid: string, p: ProfileDetails, houseId: string | null): Promise<void> {
  const batch = writeBatch(db);
  batch.update(userRef(uid), { ...p, age: deleteField() });
  if (houseId) batch.update(memberRef(houseId, uid), { username: p.username });
  await batch.commit();
}

export function watchProfile(uid: string, cb: (p: UserProfile | null) => void) {
  // includeMetadataChanges: also tell us when the server confirms a write,
  // even if the data itself didn't change.
  return onSnapshot(userRef(uid), { includeMetadataChanges: true }, (snap) => {
    // Ignore the instant local copy of our own write: wait until the server
    // has confirmed it, otherwise we'd try to read a house before the server
    // knows we've joined it (and the security rules would refuse).
    if (snap.metadata.hasPendingWrites) return;
    if (!snap.exists()) return cb(null);
    const d = snap.data();
    cb({
      username: d.username,
      dob: d.dob ?? null,
      gender: d.gender,
      isStudent: d.isStudent,
      university: d.university ?? null,
      houseId: d.houseId ?? null,
      createdAt: ms(d.createdAt) ?? Date.now(),
      privacyVersion: typeof d.privacyVersion === 'string' ? d.privacyVersion : null,
    });
  });
}

// ---------- Houses ----------

// joinCode lets the security rules check you actually knew the house code.
function newMemberDoc(username: string, joinCode: string) {
  return {
    username,
    joinCode,
    stats: {},
    lastCompletedAt: null,
    joinedAt: serverTimestamp(),
    pushToken: null,
  };
}

/** Creates a house with a fresh unique code. The creator becomes its admin. */
export async function createHouse(uid: string, username: string, name: string, area: HouseArea | null = null): Promise<string> {
  const houseDoc = doc(collection(db, 'houses'));
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateHouseCode();
    const ok = await runTransaction(db, async (tx) => {
      if ((await tx.get(codeRef(code))).exists()) return false; // code taken, try another
      tx.set(houseDoc, {
        name: name.trim(), code, createdBy: uid, adminUid: uid, chores: DEFAULT_CHORES, resetMonths: DEFAULT_RESET_MONTHS, area, createdAt: serverTimestamp(),
      });
      tx.set(codeRef(code), { houseId: houseDoc.id });
      tx.set(memberRef(houseDoc.id, uid), newMemberDoc(username, code));
      tx.update(userRef(uid), { houseId: houseDoc.id });
      return true;
    });
    if (ok) {
      track('house_create');
      return houseDoc.id;
    }
  }
  throw new Error('Could not create a unique house code. Please try again.');
}

export async function joinHouse(uid: string, username: string, rawCode: string): Promise<string> {
  const code = normaliseHouseCode(rawCode);
  if (!code) throw new Error('House codes are 6 letters/numbers, e.g. K7MPQ2.');
  const codeSnap = await getDoc(codeRef(code));
  if (!codeSnap.exists()) throw new Error('No house found with that code. Double-check it with your housemate.');
  const houseId = codeSnap.data().houseId as string;

  const batch = writeBatch(db);
  batch.set(memberRef(houseId, uid), newMemberDoc(username, code));
  batch.update(userRef(uid), { houseId });
  await batch.commit();
  track('house_join');
  return houseId;
}

/** Who takes over as admin if `leavingUid` goes: whoever has been in the house longest. */
export function nextAdmin(members: Member[], leavingUid: string): string | null {
  const others = members.filter((m) => m.uid !== leavingUid).sort((a, b) => a.joinedAt - b.joinedAt);
  return others[0]?.uid ?? null;
}

export async function leaveHouse(uid: string, house: House, members: Member[]): Promise<void> {
  // Hand over admin first, while we're still allowed to.
  if (house.adminUid === uid) {
    const next = nextAdmin(members, uid);
    if (next) await updateDoc(houseRef(house.id), { adminUid: next });
  }
  // Clear the profile next so the app routes away before the house data
  // becomes unreadable.
  await updateDoc(userRef(uid), { houseId: null });
  await deleteDoc(memberRef(house.id, uid));
}

/** Deletes the user's profile and account completely. */
/**
 * Deletes your account. Call it straight after re-confirming it's you
 * (Firebase won't delete a login you signed in to a while ago), so the login
 * goes too, not just your details.
 */
export async function deleteAccount(uid: string, house: House | null, members: Member[]): Promise<void> {
  if (house) await leaveHouse(uid, house, members);
  await deleteDoc(userRef(uid));
  const u = auth.currentUser;
  if (!u) return;
  try {
    await deleteUser(u);
  } catch (e) {
    // A guest login (no email or Apple) can't re-confirm: it holds nothing now, so just sign it out.
    if (u.isAnonymous) await signOut(auth);
    else throw e;
  }
}

/** Clears your house if you were removed from it (your profile still pointed there). */
export async function clearRemovedHouse(uid: string): Promise<void> {
  await updateDoc(userRef(uid), { houseId: null });
}

// --- Admin-only ---

export async function removeMember(houseId: string, uid: string): Promise<void> {
  await deleteDoc(memberRef(houseId, uid));
}

export async function makeAdmin(houseId: string, uid: string): Promise<void> {
  await updateDoc(houseRef(houseId), { adminUid: uid });
}

export async function updateHouse(
  houseId: string,
  patch: { name?: string; chores?: HouseChore[]; area?: HouseArea | null; bins?: BinSchedule[]; stakes?: boolean },
): Promise<void> {
  await updateDoc(houseRef(houseId), patch);
}

/** Admin: how often the leaderboard resets. Stored as resetMonths (0 = custom dates). */
export async function setResetRule(houseId: string, rule: ResetRule): Promise<void> {
  await updateDoc(
    houseRef(houseId),
    typeof rule === 'object'
      ? { resetMonths: 0, customStart: rule.start, customEnd: rule.end }
      : { resetMonths: rule, customStart: deleteField(), customEnd: deleteField() },
  );
}

export async function setWallpaper(houseId: string, uid: string, data: string | null): Promise<void> {
  if (data) await setDoc(wallpaperRef(houseId), { data, updatedBy: uid, updatedAt: serverTimestamp() });
  else await deleteDoc(wallpaperRef(houseId));
}

// --- Live data ---

export function watchWallpaper(houseId: string, cb: (data: string | null) => void, onError?: OnError) {
  return onSnapshot(wallpaperRef(houseId), (s) => cb(s.exists() ? (s.data().data as string) : null), onError);
}

export function watchHouse(houseId: string, cb: (h: House | null) => void, onError?: OnError) {
  return onSnapshot(
    houseRef(houseId),
    (snap) => {
      if (!snap.exists()) return cb(null);
      const d = snap.data();
      cb({
        id: snap.id,
        name: d.name,
        code: d.code,
        createdBy: d.createdBy,
        // Houses made before admins existed: the creator is admin.
        adminUid: d.adminUid ?? d.createdBy,
        chores: Array.isArray(d.chores) ? d.chores : DEFAULT_CHORES,
        reset: toResetRule(d.resetMonths, d.customStart, d.customEnd),
        area: d.area && typeof d.area.outcode === 'string' ? (d.area as HouseArea) : null,
        bins: Array.isArray(d.bins) ? (d.bins as BinSchedule[]) : [],
        stakes: d.stakes === true,
        createdAt: ms(d.createdAt) ?? Date.now(),
      });
    },
    onError,
  );
}

/** Turns a member doc into scores for the given period (see periodKey). */
export const toMember = (id: string, d: DocumentData, period: string): Member => {
  const p = d.stats?.[period] ?? {};
  return {
    uid: id,
    username: d.username,
    totalCompleted: p.total ?? 0,
    // Older chores (before sizes) were worth 1 point each.
    points: p.points ?? p.total ?? 0,
    choreCounts: p.chores ?? {},
    lastCompletedAt: ms(d.lastCompletedAt),
    joinedAt: ms(d.joinedAt) ?? Date.now(),
    pushToken: typeof d.pushToken === 'string' ? d.pushToken : null,
    notifOn: d.notifOn === true || typeof d.pushToken === 'string',
    avatar: toAvatar(d.avatar),
    notifPrefs: d.notifPrefs && typeof d.notifPrefs === 'object' ? (d.notifPrefs as NotifyPrefs) : {},
    aways: Array.isArray(d.aways)
      ? (d.aways as unknown[]).filter((a): a is Away => !!a && typeof (a as Away).from === 'number' && typeof (a as Away).until === 'number')
      : [],
    streak: d.streak && typeof d.streak.weeks === 'number' && typeof d.streak.lastWeek === 'string'
      ? { weeks: d.streak.weeks, lastWeek: d.streak.lastWeek }
      : null,
    bathrooms: Array.isArray(d.bathrooms) ? (d.bathrooms as unknown[]).filter((b): b is string => typeof b === 'string') : null,
    blocked: Array.isArray(d.blocked) ? (d.blocked as unknown[]).filter((b): b is string => typeof b === 'string') : [],
  };
};

/** Raw member docs; turn them into scores with toMember (the period depends on the house's reset setting). */
export interface MemberDoc {
  id: string;
  data: DocumentData;
}

export function watchMembers(houseId: string, cb: (m: MemberDoc[]) => void, onError?: OnError) {
  return onSnapshot(
    collection(db, 'houses', houseId, 'members'),
    (snap) => cb(snap.docs.map((s) => ({ id: s.id, data: s.data() }))),
    onError,
  );
}

export function watchOpenRequests(houseId: string, cb: (r: ChoreRequest[]) => void, onError?: OnError) {
  const q = query(
    collection(db, 'houses', houseId, 'requests'),
    where('status', '==', 'open'),
    orderBy('createdAt', 'desc'),
  );
  return onSnapshot(
    q,
    (snap) =>
      cb(
        snap.docs.map((s) => {
          const d = s.data();
          return {
            ...(d as ChoreRequest),
            id: s.id,
            needs: d.needs ?? `${d.choreName} needs doing`,
            kind: d.kind === 'redo' ? 'redo' : 'needs',
            reason: d.reason ?? null,
            offerId: d.offerId ?? null,
            lastNudgedAt: ms(d.lastNudgedAt),
            createdAt: ms(d.createdAt) ?? Date.now(),
            completedAt: ms(d.completedAt),
          };
        }),
      ),
    onError,
  );
}

/** A log doc → ChoreLog. */
const toLog = (id: string, d: DocumentData): ChoreLog => ({
    id,
    choreKey: d.choreKey,
    choreName: d.choreName,
    userId: d.userId,
    username: d.username,
    at: ms(d.at) ?? Date.now(),
    period: d.period ?? null,
    requestId: d.requestId ?? null,
    photoThumb: d.photoThumb ?? null,
    status: d.status ?? 'pending',
    reviewedBy: d.reviewedBy ?? null,
    reviewedByName: d.reviewedByName ?? null,
    rejectReason: d.rejectReason ?? null,
    checks: Array.isArray(d.checks) ? d.checks : [],
    checkNames: Array.isArray(d.checkNames) ? d.checkNames : [],
    checksNeeded: typeof d.checksNeeded === 'number' ? d.checksNeeded : 1,
    checkReminderSent: d.checkReminderSent === true,
    photoDeleted: d.photoDeleted === true,
    offerId: d.offerId ?? null,
    creditTo: d.creditTo ?? null,
    creditToName: d.creditToName ?? null,
    points: typeof d.points === 'number' ? d.points : 1,
    reactions: d.reactions && typeof d.reactions === 'object' ? (d.reactions as Record<string, string>) : {},
    note: typeof d.note === 'string' && d.note.trim() ? d.note : null,
    beforePhoto: typeof d.beforePhoto === 'string' ? d.beforePhoto : null,
    doerCredited: d.doerCredited === true,
    with: Array.isArray(d.with) ? d.with : [],
    withNames: Array.isArray(d.withNames) ? d.withNames : [],
    withClaimed: Array.isArray(d.withClaimed) ? d.withClaimed : [],
    partyId: typeof d.partyId === 'string' ? d.partyId : null,
  });

export function watchRecentLogs(houseId: string, cb: (l: ChoreLog[]) => void, onError?: OnError) {
  const q = query(collection(db, 'houses', houseId, 'logs'), orderBy('at', 'desc'), limit(50));
  return onSnapshot(q, (snap) => cb(snap.docs.map((s) => toLog(s.id, s.data()))), onError);
}

/** Every chore logged since a time (for "This week" on Ranks). */
export function watchLogsSince(houseId: string, since: number, cb: (l: ChoreLog[]) => void, onError?: OnError) {
  const q = query(collection(db, 'houses', houseId, 'logs'), where('at', '>=', Timestamp.fromMillis(since)), orderBy('at', 'desc'), limit(500));
  return onSnapshot(q, (snap) => cb(snap.docs.map((s) => toLog(s.id, s.data()))), onError);
}

/**
 * Everything one housemate has done (newest first): chores they logged, and
 * ones they did with someone else ("Did it with…"). For their page on House.
 */
export function watchMemberLogs(houseId: string, uid: string, cb: (l: ChoreLog[]) => void, onError?: OnError) {
  const logs = collection(db, 'houses', houseId, 'logs');
  let own: ChoreLog[] = [];
  let helped: ChoreLog[] = [];
  const emit = () => {
    const all = [...own, ...helped.filter((h) => !own.some((o) => o.id === h.id))];
    cb(all.sort((x, y) => y.at - x.at));
  };
  const a = onSnapshot(query(logs, where('userId', '==', uid), orderBy('at', 'desc'), limit(100)),
    (snap) => { own = snap.docs.map((s) => toLog(s.id, s.data())); emit(); }, onError);
  const b = onSnapshot(query(logs, where('with', 'array-contains', uid), orderBy('at', 'desc'), limit(50)),
    (snap) => { helped = snap.docs.map((s) => toLog(s.id, s.data())); emit(); }, () => {});
  return () => { a(); b(); };
}

/**
 * Saves this phone's push address: on your housemate profile (so housemates'
 * phones can notify you), and privately in pushTokens/ for the Rotawise
 * server once it's switched on.
 */
let savedToken: string | null = null;
export async function setPushToken(houseId: string, uid: string, token: string | null, force = false) {
  const key = `${houseId}/${uid}/${token}`;
  if (!force && savedToken === key) return;
  if (token) await setDoc(doc(db, 'pushTokens', uid), { token, updatedAt: serverTimestamp() });
  else await deleteDoc(doc(db, 'pushTokens', uid)).catch(() => {});
  await updateDoc(memberRef(houseId, uid), { pushToken: token, notifOn: !!token });
  // The owner's phone also goes in ownerPush/ so bug-report alerts can reach it.
  try {
    if (await isAppOwner(uid)) {
      if (token) await setDoc(doc(db, 'ownerPush', uid), { token, updatedAt: serverTimestamp() });
      else await deleteDoc(doc(db, 'ownerPush', uid));
    }
  } catch { /* never block saving the push address */ }
  savedToken = key;
}

/** Which notifications you want (only your own). */
export async function setNotifPrefs(houseId: string, uid: string, prefs: NotifyPrefs) {
  await updateDoc(memberRef(houseId, uid), { notifPrefs: prefs });
}

/** Your profile picture (only you can change yours). null = back to your initial. */
/** Longest one-line note on a logged chore. */
export const NOTE_MAX = 80;

/** The emojis you can react with. */
export const REACTIONS = ['👏', '🔥', '💪', '❤️', '😂', '🫡', '👀', '😬', '👎'] as const;

/** React to a housemate's chore (tap the same emoji again to take it off). */
export async function reactToLog(houseId: string, log: ChoreLog, me: { uid: string; username: string }, emoji: string | null, members: Member[]) {
  await updateDoc(doc(db, 'houses', houseId, 'logs', log.id), { [`reactions.${me.uid}`]: emoji ?? deleteField() });
  if (emoji) {
    track('reaction');
    notifyQuietly(members, [{ to: [log.userId], msg: Push.reacted({ who: me.username, emoji, chore: log.choreName }) }]);
  }
}

/** Save your trips away (see lib/away). */
export async function setAways(houseId: string, uid: string, aways: Away[]) {
  await updateDoc(memberRef(houseId, uid), { aways: aways.map((a) => ({ from: a.from, until: a.until })) });
  track('away_set');
}

/** The bathrooms you use (Settings → Your bathrooms, or the prompt on Home). */
export async function setMyBathrooms(houseId: string, uid: string, groups: string[]) {
  await updateDoc(memberRef(houseId, uid), { bathrooms: groups.slice(0, 20) });
  track('bathrooms_set');
}

/**
 * Admin: the house's bathrooms (as chores) and who uses which, saved together.
 * `picks` holds only the people whose bathrooms change; null = not picked (uses all).
 */
export async function saveBathrooms(houseId: string, chores: HouseChore[], picks: Record<string, string[] | null>) {
  const b = writeBatch(db);
  b.update(houseRef(houseId), { chores });
  for (const [uid, groups] of Object.entries(picks)) {
    b.update(memberRef(houseId, uid), { bathrooms: groups ? groups.slice(0, 20) : null });
  }
  await b.commit();
}

/** Block or unblock a housemate (only on your own member doc; see lib/block). */
export async function setBlocked(houseId: string, uid: string, blocked: string[]) {
  await updateDoc(memberRef(houseId, uid), { blocked: blocked.slice(0, MAX_BLOCKED) });
  track('blocked_set');
}

export async function setAvatar(houseId: string, uid: string, avatar: Avatar | null) {
  await updateDoc(memberRef(houseId, uid), { avatar });
  if (avatar) track('avatar_set');
}

// ---------- Chores ----------

/**
 * "Done it." Saves the photo, adds to the activity log and bumps the user's
 * score for this 2-month period. Closes the request if it was one, and lets
 * everyone else know there's a photo to check.
 */
/** Your streak once this chore is logged (and a milestone like 4 if you just hit one). */
export function streakAfterLog(me: Member | undefined): { streak: Streak; milestone: number | null } {
  const before = seedStreak(me?.streak, me?.lastCompletedAt);
  const streak = afterChore(before, Date.now(), (a, b) => awayDaysBetween(me?.aways, a, b));
  return { streak, milestone: milestoneHit(before, streak) };
}

export async function logChore(opts: {
  house: House;
  members: Member[];
  uid: string;
  username: string;
  chore: { key: string; name: string };
  photo: { thumb: string; full: string };
  requestId?: string | null;
  /** Doing it for someone who's paying (an agreed offer): they get the point. */
  offer?: ChoreOffer | null;
  /** Optional one line about what was done. */
  note?: string | null;
  /** Optional "before" photo (small base64 JPEG). */
  before?: string | null;
  /** A money offer for this chore that someone else had taken on, or nobody yet (closed if you do it instead). */
  openOffer?: ChoreOffer | null;
  /** Did it with these housemates: the points are shared (see lib/together). */
  with?: { uid: string; username: string }[];
  /** A party clean-up job (fixed size), see lib/party. */
  party?: { id: string; jobId: string; points: number } | null;
}): Promise<{ streak: Streak; milestone: number | null; share: number }> {
  const { house, uid, username, photo } = opts;
  const { streak, milestone } = streakAfterLog(opts.members.find((m) => m.uid === uid));
  const offer = opts.offer && opts.offer.doerUid === uid ? opts.offer : null;
  const requestId = opts.requestId ?? null;
  const name = cleanChoreName(opts.chore.name);
  const key = opts.chore.key || choreKey(name);
  if (!key) throw new Error('Pick a chore.');
  if (!photo?.thumb || !photo?.full) throw new Error('Take a photo of the finished chore first.');
  const period = periodKey(new Date(), house.reset);
  const fullPoints = opts.party?.points ?? choreSize(house.chores.find((c) => c.key === key) ?? { key });
  // Paid-for chores can't be shared (the payer gets the points).
  const helpers = offer ? [] : (opts.with ?? []).filter((h) => h.uid !== uid).slice(0, MAX_HELPERS);
  const points = shareOf(fullPoints, helpers.length + 1);

  const batch = writeBatch(db);
  const logRef = doc(collection(db, 'houses', house.id, 'logs'));
  batch.set(logRef, {
    choreKey: key, choreName: name, userId: uid, username, at: serverTimestamp(), period, requestId,
    photoThumb: photo.thumb, status: 'pending', reviewedBy: null, reviewedByName: null,
    checks: [], checkNames: [], checksNeeded: checksNeededFor(opts.members.length), points,
    offerId: offer?.id ?? null, creditTo: offer?.fromUid ?? null, creditToName: offer?.fromName ?? null,
    note: opts.note?.trim().slice(0, NOTE_MAX) || null,
    beforePhoto: opts.before ?? null,
    // Done for someone who's paying: you keep the points until they pay (then they move to them).
    doerCredited: !!offer,
    ...(helpers.length ? { with: helpers.map((h) => h.uid), withNames: helpers.map((h) => h.username), withClaimed: [], fullPoints } : {}),
    ...(opts.party ? { partyId: opts.party.id } : {}),
  });
  if (opts.party) batch.update(doc(db, 'houses', house.id, 'parties', opts.party.id), { [`jobs.${opts.party.jobId}.logId`]: logRef.id, [`jobs.${opts.party.jobId}.by`]: uid, [`jobs.${opts.party.jobId}.byName`]: username });
  batch.set(doc(db, 'houses', house.id, 'photos', logRef.id), { userId: uid, data: photo.full });
  if (offer) batch.update(doc(db, 'houses', house.id, 'offers', offer.id), { status: 'done', logId: logRef.id });
  // Someone had offered money for this chore (maybe someone even agreed to do it) but you just did it:
  // the deal closes, so nobody's owed money for a chore that's already done.
  if (opts.openOffer && (opts.openOffer.status === 'open' || (opts.openOffer.status === 'agreed' && opts.openOffer.doerUid !== uid))
    && requestId && opts.openOffer.id === requestId) {
    batch.update(doc(db, 'houses', house.id, 'offers', opts.openOffer.id), { status: 'cancelled', closed: true });
  }
  {
    // Dot-paths so only this period's / this chore's counters change.
    batch.update(memberRef(house.id, uid), {
      currentPeriod: period,
      [`stats.${period}.total`]: increment(1),
      // Set (not increment) so chores from before points existed count as 1 each.
      [`stats.${period}.points`]: (opts.members.find((m) => m.uid === uid)?.points ?? 0) + points,
      [`stats.${period}.chores.${key}`]: increment(1),
      lastCompletedAt: serverTimestamp(),
      streak,
    });
  }
  if (requestId) {
    batch.update(doc(db, 'houses', house.id, 'requests', requestId), {
      status: 'done', completedBy: uid, completedAt: serverTimestamp(),
    });
  }
  await batch.commit();
  track('chore_log');
  if (!offer && !opts.members.find((m) => m.uid === uid)?.lastCompletedAt) track('first_chore');

  if (requestId) stopTurnReminders(opts.members, uid, requestId);
  // On bin night: stop everyone's bin reminders (this phone's now, others' via an invisible push).
  if (key === Push.BIG_BINS_KEY && binNightNow(house.bins, new Date()).length) {
    cancelTonightsBinReminders().catch(() => {});
    sendBinsDone(opts.members, opts.members.map((m) => m.uid).filter((u) => u !== uid)).catch(() => {});
  }
  // Tell housemates there's a photo to check (or, on bin night, that the bins are out).
  notifyQuietly(opts.members, logCreated(
    { userId: uid, username, choreKey: key, choreName: name, creditToName: offer?.fromName ?? null },
    logRef.id, house, opts.members.map((m) => m.uid), new Date(),
  ));
  if (helpers.length) {
    notifyQuietly(opts.members, [{ to: helpers.map((h) => h.uid), msg: Push.helped({ who: username, chore: name, share: points }) }]);
  }
  return { streak, milestone, share: points };
}

/** A helper claims their share of a chore someone logged "with" them. */
export async function claimHelp(house: House, log: ChoreLog, me: Member) {
  const period = periodKey(new Date(), house.reset);
  if (log.period !== period) throw new Error('That was last period, so it can’t be claimed now.');
  // Everyone gets the same share as whoever logged it.
  const share = log.points;
  const batch = writeBatch(db);
  batch.update(doc(db, 'houses', house.id, 'logs', log.id), { withClaimed: arrayUnion(me.uid) });
  batch.update(memberRef(house.id, me.uid), {
    currentPeriod: period,
    [`stats.${period}.total`]: increment(1),
    [`stats.${period}.points`]: (me.points ?? 0) + share,
    [`stats.${period}.chores.${log.choreKey}`]: increment(1),
  });
  await batch.commit();
  track('help_claimed');
  return share;
}

/** Loads the full-size photo for one chore. */
export async function getChorePhoto(houseId: string, logId: string): Promise<string | null> {
  const snap = await getDoc(doc(db, 'houses', houseId, 'photos', logId));
  return snap.exists() ? (snap.data().data as string) : null;
}

/**
 * Deletes a checked chore's full-size photo (keeps the small thumbnail), so
 * the free database doesn't fill up. Safe to call more than once.
 */
export async function clearFullPhoto(houseId: string, logId: string) {
  const b = writeBatch(db);
  b.update(doc(db, 'houses', houseId, 'logs', logId), { photoDeleted: true });
  b.delete(doc(db, 'houses', houseId, 'photos', logId));
  await b.commit();
}

export const CHECK_REMINDER_MS = 12 * 60 * 60 * 1000;

/**
 * 12 hours after a chore is logged, if it still isn't fully checked, remind
 * everyone who hasn't checked it yet. Whichever phone opens the app first
 * sends it; the rules make sure it only goes out once.
 */
export async function sendCheckReminder(houseId: string, log: ChoreLog, members: Member[]) {
  await updateDoc(doc(db, 'houses', houseId, 'logs', log.id), { checkReminderSent: true });
  const to = members.filter((m) => m.uid !== log.userId && !log.checks.includes(m.uid)).map((m) => m.uid);
  notifyQuietly(members, [{ to, msg: Push.stillToCheck({ who: log.username, chore: log.choreName, logId: log.id }) }]);
}

/** One housemate verifies a chore photo. */
/**
 * One housemate verifies a chore photo. It's fully verified once enough
 * people have (2, or 1 in a 2-person house). Returns how many have checked.
 */
export async function verifyChore(houseId: string, logId: string, reviewer: { uid: string; username: string }) {
  const logRef = doc(db, 'houses', houseId, 'logs', logId);
  const result = await runTransaction(db, async (tx) => {
    const snap = await tx.get(logRef);
    if (!snap.exists()) throw new Error('That chore no longer exists.');
    const log = snap.data();
    if (log.userId === reviewer.uid) throw new Error("You can't check your own chore.");
    if (log.status !== 'pending') throw new Error('This one has already been checked.');
    const checks: string[] = Array.isArray(log.checks) ? log.checks : [];
    const names: string[] = Array.isArray(log.checkNames) ? log.checkNames : [];
    if (checks.includes(reviewer.uid)) throw new Error('You’ve already checked this one.');
    const needed = typeof log.checksNeeded === 'number' ? log.checksNeeded : 1;
    const nextChecks = [...checks, reviewer.uid];
    const nextNames = [...names, reviewer.username];
    if (nextChecks.length >= needed) {
      tx.update(logRef, {
        checks: nextChecks, checkNames: nextNames, status: 'verified', reviewedBy: reviewer.uid,
        reviewedByName: nextNames.join(' and '), reviewedAt: serverTimestamp(), rejectReason: null,
      });
    } else {
      tx.update(logRef, { checks: nextChecks, checkNames: nextNames });
    }
    return { done: nextChecks.length, needed };
  });
  track('chore_verify');
  return result;
}

/**
 * One housemate sends a chore back: it comes off the chore-doer's score
 * (in the same write, so the two can't get out of step) and goes back to
 * them as "Redo" in their "Your turn" list.
 */
export async function sendBackChore(
  house: House,
  logId: string,
  reviewer: { uid: string; username: string },
  reason: string,
  members: Member[],
) {
  const log = await reviewChore(house.id, logId, reviewer, reason);
  track('chore_sendback');
  notifyQuietly(members, [{
    to: [log.userId],
    msg: needsRedo(reason) ? Push.redo({ chore: log.choreName, reason, by: reviewer.username }) : Push.notCounted({ chore: log.choreName }),
  }]);
}

/** reason null = verify; a reason = send back. Returns the chore. */
async function reviewChore(
  houseId: string,
  logId: string,
  reviewer: { uid: string; username: string },
  reason: string | null,
): Promise<{ userId: string; choreName: string }> {
  const logRef = doc(db, 'houses', houseId, 'logs', logId);
  return runTransaction(db, async (tx) => {
    // Transactions must do all reads before any writes.
    const snap = await tx.get(logRef);
    if (!snap.exists()) throw new Error('That chore no longer exists.');
    const log = snap.data();
    if (log.userId === reviewer.uid) throw new Error("You can't check your own chore.");
    if (log.status !== 'pending') throw new Error('Someone has already checked this one.');
    const ownerRef = memberRef(houseId, log.userId);
    const owner = await tx.get(ownerRef);

    tx.update(logRef, {
      status: reason ? 'rejected' : 'verified',
      reviewedBy: reviewer.uid,
      reviewedByName: reviewer.username,
      reviewedAt: serverTimestamp(),
      rejectReason: reason,
    });
    if (reason && owner.exists()) {
      // Paid-for chores never added to the doer's score, so nothing to take off.
      if (log.period && (!log.creditTo || log.doerCredited)) {
        const was = owner.data().stats?.[log.period] ?? {};
        tx.update(ownerRef, {
          [`stats.${log.period}.total`]: increment(-1),
          [`stats.${log.period}.points`]: (was.points ?? was.total ?? 0) - (log.points ?? 1),
          [`stats.${log.period}.chores.${log.choreKey}`]: increment(-1),
          lastReviewAdjust: logId,
        });
      }
      // Back on their list to redo (not if it was just logged twice).
      if (needsRedo(reason)) tx.set(doc(collection(db, 'houses', houseId, 'requests')), {
        kind: 'redo',
        reason,
        logId,
        choreKey: log.choreKey,
        choreName: log.choreName,
        needs: `Redo: ${log.choreName}`,
        mode: 'overall',
        requestedBy: reviewer.uid,
        requestedByName: reviewer.username,
        assignedTo: log.userId,
        assignedToName: owner.data().username ?? log.username,
        status: 'open',
        createdAt: serverTimestamp(),
        completedBy: null,
        completedAt: null,
        offerId: log.offerId ?? null,
      });
    }
    return { userId: log.userId as string, choreName: log.choreName as string };
  });
}

export { NUDGE_EVERY_MS } from './nudge';

/** Reminds whoever's turn it is (every 30 minutes at most, never overnight). */
export async function nudgeChore(houseId: string, request: ChoreRequest, from: { uid: string; username: string }, members: Member[]) {
  await updateDoc(doc(db, 'houses', houseId, 'requests', request.id), { lastNudgedAt: serverTimestamp(), lastNudgedBy: from.uid });
  track('chore_nudge');
  notifyQuietly(members, [{ to: [request.assignedTo], msg: Push.nudge({ from: from.username, needs: request.needs, choreKey: request.choreKey }) }]);
}

/**
 * Closes a request without doing it: e.g. a redo that was a mistake, or a
 * "needs doing" that's no longer needed. Allowed for whoever it's for (redos
 * only), whoever made it, and the house admin.
 */
export async function cancelRequest(houseId: string, requestId: string, uid: string, members: Member[] = []) {
  await updateDoc(doc(db, 'houses', houseId, 'requests', requestId), {
    status: 'cancelled', completedBy: uid, completedAt: serverTimestamp(),
  });
  stopTurnReminders(members, uid, requestId);
}

/** A chore's done or no longer needed: stop its follow-up reminders on everyone's phone. */
function stopTurnReminders(members: Member[], me: string, requestId: string) {
  cancelTurnReminders(requestId).catch(() => {});
  sendWake(members, members.map((m) => m.uid).filter((u) => u !== me), { turnDone: requestId }).catch(() => {});
}

/**
 * "Bins are full." Picks whoever has done the fewest chores this period,
 * records the request, and pings them.
 */
export async function requestChore(opts: {
  house: House;
  requester: { uid: string; username: string };
  members: Member[];
  chore: HouseChore;
  /** Open chores, so whoever's already holding one isn't given another. */
  openRequests?: ChoreRequest[];
}): Promise<{ assignee: Member; notified: boolean }> {
  const { house, chore } = opts;
  // Bathrooms: only the people who use it (they pick their own; see bathroomUsers).
  const only = chore.group ? bathroomUsers(chore.group, house.chores, opts.members) : chore.users;
  const assignee = pickAssignee(opts.members, opts.requester.uid, 'overall', chore.key, only, openTaskCounts(opts.openRequests ?? [])) as Member | null;
  if (!assignee) {
    throw new Error(opts.members.length > 1
      ? 'Nobody else can be asked right now: everyone else is away or doesn’t use this one.'
      : "You're the only one in the house so far. Share your house code first.");
  }

  const reqRef = doc(collection(db, 'houses', house.id, 'requests'));
  await setDoc(reqRef, {
    choreKey: chore.key,
    choreName: chore.name,
    needs: chore.needs,
    kind: 'needs',
    reason: null,
    mode: 'overall',
    requestedBy: opts.requester.uid,
    requestedByName: opts.requester.username,
    assignedTo: assignee.uid,
    assignedToName: assignee.username,
    status: 'open',
    createdAt: serverTimestamp(),
    completedBy: null,
    completedAt: null,
  });
  track('chore_flag');

  const notified = await sendNotifications(opts.members, [{ to: [assignee.uid], msg: Push.yourTurn({ name: assignee.username, needs: chore.needs, choreKey: chore.key, turn: { id: reqRef.id, createdAt: Date.now(), choreName: chore.name } }) }]);
  return { assignee, notified };
}

// ---------- Feedback (bug reports + suggestions) ----------

export type FeedbackType = 'bug' | 'suggestion' | 'report';

/**
 * Sends a bug report or suggestion to feedback/{id}. Only the app owner can
 * read these (Firebase console, or scripts/export-feedback.mjs).
 */
export async function submitFeedback(opts: {
  type: FeedbackType;
  uid: string;
  username: string | null;
  houseId: string | null;
  message: string;
  screenshot: string | null;
}): Promise<void> {
  const message = opts.message.trim();
  if (message.length < 5) throw new Error('Tell us a bit more.');
  await setDoc(doc(collection(db, 'feedback')), {
    type: opts.type,
    userId: opts.uid,
    username: opts.username,
    houseId: opts.houseId,
    message,
    screenshot: opts.screenshot,
    device: {
      os: Platform.OS,
      osVersion: String(Platform.Version ?? ''),
      model: Device.modelName ?? null,
      appVersion: Constants.expoConfig?.version ?? null,
    },
    createdAt: serverTimestamp(),
  });
  track('feedback_sent');
  notifyOwners(Push.feedbackAlert(opts.type, message));
}

/** Fire and forget: alert the owner's phone(s). Never throws, never waits. */
function notifyOwners(alert: { title: string; body: string; url: string }) {
  (async () => {
    const snap = await getDocs(collection(db, 'ownerPush'));
    const tokens = snap.docs.map((d) => d.data().token).filter((t): t is string => typeof t === 'string');
    await sendOwnerAlert(alert, tokens);
  })().catch(() => {});
}

/**
 * Report a housemate or one of their photos to the Rotawise team. Goes to the
 * owner inbox like a bug report (with the photo attached), and alerts the owner.
 */
export async function reportContent(opts: {
  uid: string;
  username: string | null;
  houseId: string;
  about: { uid: string; name: string };
  reason: ReportReason;
  details: string;
  logId: string | null;
  photo: string | null;
}): Promise<void> {
  const message = reportMessage(opts.about.name, opts.reason, opts.details, opts.logId || opts.photo ? 'photo' : 'person');
  await setDoc(doc(collection(db, 'feedback')), {
    type: 'report',
    userId: opts.uid,
    username: opts.username,
    houseId: opts.houseId,
    message,
    screenshot: opts.photo,
    reportedUid: opts.about.uid,
    logId: opts.logId,
    device: {
      os: Platform.OS,
      osVersion: String(Platform.Version ?? ''),
      model: Device.modelName ?? null,
      appVersion: Constants.expoConfig?.version ?? null,
    },
    createdAt: serverTimestamp(),
  });
  track('report_sent');
  notifyOwners(Push.feedbackAlert('report', message));
}

// ---------- Feedback inbox (app owners only) ----------

export interface FeedbackItem {
  id: string;
  type: FeedbackType;
  username: string | null;
  message: string;
  screenshot: string | null;
  phone: string;
  appVersion: string | null;
  createdAt: number;
  done: boolean;
}

/** True if this account is listed in "owners" (set up in the Firebase console). */
export async function isAppOwner(uid: string): Promise<boolean> {
  try {
    return (await getDoc(doc(db, 'owners', uid))).exists();
  } catch {
    return false;
  }
}

/** The 40 most recent reports, newest first. */
export function watchFeedback(cb: (items: FeedbackItem[]) => void, onError: (e: FirestoreError) => void) {
  return onSnapshot(
    query(collection(db, 'feedback'), orderBy('createdAt', 'desc'), limit(40)),
    (snap) =>
      cb(snap.docs.map((d) => {
        const r = d.data();
        return {
          id: d.id,
          type: r.type === 'suggestion' || r.type === 'report' ? r.type : 'bug',
          username: r.username ?? null,
          message: r.message ?? '',
          screenshot: r.screenshot ?? null,
          phone: [r.device?.model, r.device?.os === 'ios' ? 'iOS' : r.device?.os, r.device?.osVersion].filter(Boolean).join(' '),
          appVersion: r.device?.appVersion ?? null,
          createdAt: (r.createdAt as Timestamp | null)?.toMillis() ?? Date.now(),
          done: r.done === true,
        };
      })),
    onError,
  );
}

export async function setFeedbackDone(id: string, done: boolean): Promise<void> {
  await updateDoc(doc(db, 'feedback', id), { done });
}

// ---------- Chore offers ("I'll pay £3 for someone to do this") ----------

const offerRef = (houseId: string, id: string) => doc(db, 'houses', houseId, 'offers', id);

/** Offers still in progress (not cancelled or paid). */
function toOffer(id: string, d: DocumentData): ChoreOffer {
  return {
    id,
    requestId: d.requestId,
    choreKey: d.choreKey,
    choreName: d.choreName,
    fromUid: d.fromUid,
    fromName: d.fromName,
    price: d.price,
    status: d.status,
    counters: d.counters ?? {},
    declined: d.declined ?? [],
    doerUid: d.doerUid ?? null,
    doerName: d.doerName ?? null,
    agreedPrice: d.agreedPrice ?? null,
    doerPay: d.doerPay ?? null,
    remindedAt: ms(d.remindedAt),
    logId: d.logId ?? null,
    paid: d.paid === true,
    paidAt: ms(d.paidAt),
    createdAt: ms(d.createdAt) ?? Date.now(),
  };
}

export function watchOffers(houseId: string, cb: (o: ChoreOffer[]) => void, onError?: OnError) {
  return onSnapshot(
    query(collection(db, 'houses', houseId, 'offers'), where('closed', '==', false)),
    (snap) => cb(snap.docs.map((s) => toOffer(s.id, s.data())).sort((a, b) => b.createdAt - a.createdAt)),
    onError,
  );
}

/** Paid deals (for the earned / spent totals on Pay). */
export function watchPaidOffers(houseId: string, cb: (o: ChoreOffer[]) => void, onError?: OnError) {
  return onSnapshot(
    query(collection(db, 'houses', houseId, 'offers'), where('paid', '==', true)),
    (snap) => cb(snap.docs.map((s) => toOffer(s.id, s.data()))),
    onError,
  );
}


/** Offer your chore (a "needs doing" assigned to you) to housemates for a price. */
export async function createOffer(opts: {
  house: House;
  members: Member[];
  request: ChoreRequest;
  from: { uid: string; username: string };
  price: number;
}) {
  const { house, request, from, price } = opts;
  await setDoc(offerRef(house.id, request.id), {
    requestId: request.id,
    choreKey: request.choreKey,
    choreName: request.choreName,
    fromUid: from.uid,
    fromName: from.username,
    price,
    status: 'open',
    counters: {},
    declined: [],
    doerUid: null,
    doerName: null,
    agreedPrice: null,
    doerPay: null,
    logId: null,
    paid: false,
    closed: false,
    createdAt: serverTimestamp(),
  });
  track('offer_create');
  notifyQuietly(opts.members, [{ to: opts.members.filter((m) => m.uid !== from.uid).map((m) => m.uid), msg: Push.offerMade({ from: from.username, chore: request.choreName, price, offerId: request.id }) }]);
}

/** A housemate takes the offer at its price. */
export async function acceptOffer(
  houseId: string, offer: ChoreOffer, me: { uid: string; username: string }, pay: PayChoice, members: Member[],
) {
  await updateDoc(offerRef(houseId, offer.id), {
    status: 'agreed', doerUid: me.uid, doerName: me.username, agreedPrice: offer.price, doerPay: pay, agreedAt: serverTimestamp(),
  });
  track('offer_accept');
  notifyQuietly(members, [{ to: [offer.fromUid], msg: Push.offerTaken({ who: me.username, chore: offer.choreName, price: offer.price, offerId: offer.id }) }]);
}

/** A housemate's one counter offer. */
export async function counterOffer(
  houseId: string, offer: ChoreOffer, me: { uid: string; username: string }, price: number, pay: PayChoice, members: Member[],
) {
  if (offer.counters[me.uid]) throw new Error('You can only make one counter offer.');
  await updateDoc(offerRef(houseId, offer.id), { [`counters.${me.uid}`]: { name: me.username, price, pay } });
  track('offer_counter');
  notifyQuietly(members, [{ to: [offer.fromUid], msg: Push.counterMade({ who: me.username, chore: offer.choreName, price, offerId: offer.id }) }]);
}

export async function declineCounter(houseId: string, offer: ChoreOffer, uid: string, members: Member[]) {
  await updateDoc(offerRef(houseId, offer.id), { declined: [...offer.declined, uid] });
  const c = offer.counters[uid];
  if (c) notifyQuietly(members, [{ to: [uid], msg: Push.counterDeclined({ who: offer.fromName, price: c.price, offerId: offer.id }) }]);
}

export async function acceptCounter(houseId: string, offer: ChoreOffer, uid: string, members: Member[]) {
  const c = offer.counters[uid];
  if (!c) throw new Error('That counter offer no longer exists.');
  await updateDoc(offerRef(houseId, offer.id), {
    status: 'agreed', doerUid: uid, doerName: c.name, agreedPrice: c.price, doerPay: c.pay ?? null, agreedAt: serverTimestamp(),
  });
  track('offer_accept');
  notifyQuietly(members, [{ to: [uid], msg: Push.counterAccepted({ chore: offer.choreName, price: c.price, offerId: offer.id }) }]);
}

/** The doer nudges the payer (at most once a day). */
export async function remindPayer(houseId: string, offer: ChoreOffer, members: Member[]) {
  await updateDoc(offerRef(houseId, offer.id), { remindedAt: serverTimestamp() });
  notifyQuietly(members, [{ to: [offer.fromUid], msg: Push.payReminder({ who: offer.doerName ?? 'Your housemate', chore: offer.choreName, price: offer.agreedPrice ?? offer.price, offerId: offer.id }) }]);
}

/** An offer whose chore is already done or no longer needed: close it (anyone can). */
export async function closeStaleOffer(houseId: string, offerId: string) {
  await updateDoc(offerRef(houseId, offerId), { status: 'cancelled', closed: true });
}

/** The offerer withdraws (only before anyone's agreed). */
export async function cancelOffer(houseId: string, offer: ChoreOffer) {
  await updateDoc(offerRef(houseId, offer.id), { status: 'cancelled', closed: true });
}

/**
 * The offerer has paid the doer (outside the app). Closes the offer and
 * gives the offerer the point for this chore.
 */
export async function markOfferPaid(house: House, offer: ChoreOffer, members: Member[]) {
  const period = periodKey(new Date(), house.reset);
  const batch = writeBatch(db);
  batch.update(offerRef(house.id, offer.id), { paid: true, paidAt: serverTimestamp(), closed: true });
  // The doer kept the points until now; they move to the payer.
  if (offer.logId && offer.doerUid) {
    const log = (await getDoc(doc(db, 'houses', house.id, 'logs', offer.logId))).data();
    if (log?.doerCredited && log.status !== 'rejected' && log.period) {
      const doer = (await getDoc(memberRef(house.id, offer.doerUid))).data();
      const was = doer?.stats?.[log.period] ?? {};
      batch.update(memberRef(house.id, offer.doerUid), {
        [`stats.${log.period}.total`]: increment(-1),
        [`stats.${log.period}.points`]: (was.points ?? was.total ?? 0) - (log.points ?? 1),
        [`stats.${log.period}.chores.${log.choreKey}`]: increment(-1),
        lastPaidOffer: offer.id,
      });
    }
  }
  batch.update(memberRef(house.id, offer.fromUid), {
    currentPeriod: period,
    [`stats.${period}.total`]: increment(1),
    [`stats.${period}.points`]: (members.find((m) => m.uid === offer.fromUid)?.points ?? 0)
      + choreSize(house.chores.find((c) => c.key === offer.choreKey) ?? { key: offer.choreKey }),
    [`stats.${period}.chores.${offer.choreKey}`]: increment(1),
    lastCompletedAt: serverTimestamp(),
  });
  await batch.commit();
  track('offer_paid');
  if (offer.doerUid && offer.agreedPrice) {
    notifyQuietly(members, [{ to: [offer.doerUid], msg: Push.paid({ who: offer.fromName, price: offer.agreedPrice, offerId: offer.id }) }]);
  }
}

// ---------- Owner dashboard ----------

/** Marks you as active (for the dashboard's "active" numbers). At most every few hours. */
export async function touchLastSeen(houseId: string, uid: string) {
  await updateDoc(memberRef(houseId, uid), { lastSeenAt: serverTimestamp() });
}

export interface DashboardData {
  users: { dob: string | null; gender: string | null; isStudent: boolean | null; university: string | null; createdAt: number | null; houseId: string | null; agreed: boolean }[];
  houses: { id: string; createdAt: number | null; area: HouseArea | null }[];
  /** null = not available yet (e.g. Firebase is still building an index). */
  members: number | null;
  active1d: number | null;
  active7d: number | null;
  chores: number | null;
  chores7d: number | null;
  sentBack: number | null;
  deals: number | null;
  dealPence: number | null;
  /** Anonymous usage counters for the last 30 days. */
  usage: { day: string; event: string; n: number }[];
  /** Some numbers couldn't load yet. */
  partial: boolean;
}

/**
 * Everything the owner dashboard shows. Profiles and houses are read in
 * full (they're small); everything else uses server-side counts, so it
 * stays cheap as the app grows.
 */
export async function loadDashboard(): Promise<DashboardData> {
  const ago = (days: number) => Timestamp.fromMillis(Date.now() - days * 86_400_000);
  let partial = false;
  // One number not being ready (e.g. index still building) shouldn't hide the rest.
  const n = async (q: Parameters<typeof getCountFromServer>[0]) => {
    try {
      return (await getCountFromServer(q)).data().count;
    } catch {
      partial = true;
      return null;
    }
  };
  const members = collectionGroup(db, 'members');
  const logs = collectionGroup(db, 'logs');
  const since = new Date(Date.now() - 30 * 86_400_000);
  const sinceDay = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, '0')}-${String(since.getDate()).padStart(2, '0')}`;
  const usageSnap = await getDocs(query(collection(db, 'analytics'), where('day', '>=', sinceDay))).catch(() => {
    partial = true;
    return null;
  });
  const [usersSnap, housesSnap, memberCount, active1d, active7d, chores, chores7d, sentBack, deals] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDocs(collection(db, 'houses')),
    n(members),
    n(query(members, where('lastSeenAt', '>=', ago(1)))),
    n(query(members, where('lastSeenAt', '>=', ago(7)))),
    n(logs),
    n(query(logs, where('at', '>=', ago(7)))),
    n(query(logs, where('status', '==', 'rejected'))),
    getAggregateFromServer(query(collectionGroup(db, 'offers'), where('paid', '==', true)), { deals: count(), pence: sum('agreedPrice') })
      .then((a) => a.data())
      .catch(() => {
        partial = true;
        return null;
      }),
  ]);
  return {
    users: usersSnap.docs.map((d) => {
      const u = d.data();
      return {
        dob: u.dob ?? null, gender: u.gender ?? null, isStudent: typeof u.isStudent === 'boolean' ? u.isStudent : null,
        university: u.university ?? null, createdAt: ms(u.createdAt), houseId: u.houseId ?? null, agreed: !!u.privacyVersion,
      };
    }),
    houses: housesSnap.docs.map((d) => ({ id: d.id, createdAt: ms(d.data().createdAt), area: d.data().area ?? null })),
    members: memberCount,
    active1d,
    active7d,
    chores,
    chores7d,
    sentBack,
    deals: deals?.deals ?? null,
    dealPence: deals ? deals.pence ?? 0 : null,
    usage: usageSnap ? usageSnap.docs.map((d) => d.data() as { day: string; event: string; n: number }) : [],
    partial,
  };
}

// ---- House stakes: suggestions for a prize / forfeit, voted on by the house.

const stakesCol = (houseId: string) => collection(db, 'houses', houseId, 'stakes');

/** This period's and last period's suggestions, live. */
export function watchStakes(houseId: string, periods: string[], cb: (s: Stake[]) => void, onError?: OnError) {
  return onSnapshot(
    query(stakesCol(houseId), where('period', 'in', periods)),
    (snap) =>
      cb(
        snap.docs.map((s) => {
          const d = s.data();
          return {
            id: s.id,
            kind: d.kind,
            text: d.text,
            period: d.period,
            byUid: d.byUid,
            byName: d.byName,
            votes: Array.isArray(d.votes) ? d.votes : [],
            createdAt: ms(d.createdAt) ?? 0,
          } as Stake;
        }),
      ),
    onError,
  );
}

/** One vote per kind: take my vote off any other suggestion of the same kind. */
function moveMyVote(batch: ReturnType<typeof writeBatch>, houseId: string, uid: string, all: Stake[], kind: StakeKind, period: string, keepId: string | null) {
  for (const s of all) {
    if (s.kind === kind && s.period === period && s.id !== keepId && s.votes.includes(uid)) {
      batch.update(doc(db, 'houses', houseId, 'stakes', s.id), { votes: arrayRemove(uid) });
    }
  }
}

/** Suggest a prize or forfeit. Suggesting it counts as your vote. */
export async function suggestStake(houseId: string, me: Member, kind: StakeKind, rawText: string, period: string, all: Stake[]) {
  const text = rawText.trim().replace(/\s+/g, ' ');
  if (!text) throw new Error(kind === 'prize' ? 'Write a prize first.' : 'Write a forfeit first.');
  if (text.length > STAKE_MAX) throw new Error(`Keep it under ${STAKE_MAX} characters.`);
  if (all.some((s) => s.kind === kind && s.period === period && s.text.toLowerCase() === text.toLowerCase())) {
    throw new Error('Someone already suggested that. Vote for it instead.');
  }
  const batch = writeBatch(db);
  const ref = doc(stakesCol(houseId));
  moveMyVote(batch, houseId, me.uid, all, kind, period, ref.id);
  batch.set(ref, { kind, text, period, byUid: me.uid, byName: me.username, votes: [me.uid], createdAt: serverTimestamp() });
  await batch.commit();
}

/** Vote for a suggestion (or take your vote back). */
export async function voteStake(houseId: string, uid: string, stake: Stake, all: Stake[]) {
  const batch = writeBatch(db);
  const ref = doc(db, 'houses', houseId, 'stakes', stake.id);
  if (stake.votes.includes(uid)) {
    batch.update(ref, { votes: arrayRemove(uid) });
  } else {
    moveMyVote(batch, houseId, uid, all, stake.kind, stake.period, stake.id);
    batch.update(ref, { votes: arrayUnion(uid) });
  }
  await batch.commit();
}

export async function deleteStake(houseId: string, id: string) {
  await deleteDoc(doc(db, 'houses', houseId, 'stakes', id));
}

// ---------- Bonus points (admin) ----------

export interface Bonus { id: string; to: string; toName: string; by: string; byName: string; points: number; reason: string; at: number }

export const BONUS_MAX = 20;

/**
 * The admin gives a housemate bonus points for this period (e.g. for chores
 * done before the house started using Rotawise). Shows in the house feed.
 */
export async function giveBonus(house: House, by: { uid: string; username: string }, to: Member, points: number, reason: string) {
  const n = Math.round(points);
  if (!(n >= 1 && n <= BONUS_MAX)) throw new Error(`Pick between 1 and ${BONUS_MAX} points.`);
  const period = periodKey(new Date(), house.reset);
  const ref = doc(collection(db, 'houses', house.id, 'bonuses'));
  const batch = writeBatch(db);
  batch.set(ref, {
    to: to.uid, toName: to.username, by: by.uid, byName: by.username, points: n,
    reason: reason.trim().slice(0, 80), period, at: serverTimestamp(),
  });
  batch.update(memberRef(house.id, to.uid), {
    currentPeriod: period,
    [`stats.${period}.points`]: (to.points ?? to.totalCompleted) + n,
    lastBonus: ref.id,
  });
  await batch.commit();
  track('bonus_given');
}

/** Recent bonuses in the house (newest first). */
export function watchBonuses(houseId: string, cb: (b: Bonus[]) => void, onError?: OnError) {
  return onSnapshot(
    query(collection(db, 'houses', houseId, 'bonuses'), orderBy('at', 'desc'), limit(10)),
    (snap) => cb(snap.docs.map((s) => {
      const d = s.data();
      return { id: s.id, to: d.to, toName: d.toName, by: d.by, byName: d.byName, points: d.points, reason: d.reason ?? '', at: ms(d.at) ?? Date.now() };
    })),
    onError,
  );
}

// ---------- Toilet roll rota (see lib/supplies) ----------

const supplyRef = (houseId: string, id: string) => doc(db, 'houses', houseId, 'supplies', id);

export function watchSupplies(houseId: string, cb: (s: Supply[]) => void, onError?: OnError) {
  return onSnapshot(collection(db, 'houses', houseId, 'supplies'), (snap) => cb(snap.docs.map((s) => {
    const d = s.data();
    const last = d.last && typeof d.last.uid === 'string'
      ? { uid: d.last.uid, name: d.last.name ?? '', at: ms(d.last.at) ?? Date.now(), price: typeof d.last.price === 'number' ? d.last.price : null, photo: typeof d.last.photo === 'string' ? d.last.photo : null }
      : null;
    return {
      id: s.id, name: d.name ?? '', group: typeof d.group === 'string' ? d.group : null, status: d.status === 'out' ? 'out' : 'ok',
      outAt: ms(d.outAt), outByName: d.outByName ?? null, turnUid: d.turnUid ?? null, turnName: d.turnName ?? null,
      buys: d.buys ?? {}, spent: d.spent ?? {}, last,
    } as Supply;
  })), onError);
}

const newSupplyDoc = (name: string, group: string | null) => ({
  name, group, status: 'ok', outAt: null, outBy: null, outByName: null, turnUid: null, turnName: null, buys: {}, spent: {}, last: null, createdAt: serverTimestamp(),
});

/** "We're out": it becomes the turn of whoever's bought it least, and they get a notification. */
export async function markSupplyOut(opts: { house: House; me: { uid: string; username: string }; members: Member[]; supply: Supply }) {
  const { house, me, members, supply } = opts;
  const buyer = pickBuyer(supply, supplyUsers(supply, house.chores, members), members);
  if (!buyer) throw new Error('Nobody uses this one yet.');
  const ref = supplyRef(house.id, supply.id);
  const out = { status: 'out', outAt: serverTimestamp(), outBy: me.uid, outByName: me.username, turnUid: buyer.uid, turnName: buyer.username };
  if ((await getDoc(ref)).exists()) await updateDoc(ref, out);
  else await setDoc(ref, { ...newSupplyDoc(supply.name, supply.group), ...out });
  track('supply_out');
  if (buyer.uid !== me.uid) {
    notifyQuietly(members, [{ to: [buyer.uid], msg: Push.buyTurn({ name: buyer.username, item: supply.name, where: supply.group, by: me.username, supplyId: supply.id }) }]);
  }
  return buyer;
}

/** "I bought it": counts towards your buys (and what you spent, if you said). */
export async function markSupplyBought(opts: { houseId: string; me: { uid: string; username: string }; supply: Supply; price: number | null; photo: string }) {
  const { houseId, me, supply, price, photo } = opts;
  if (!photo) throw new Error('Take a photo of it first.');
  if (price !== null && !(Number.isInteger(price) && price >= 0 && price <= MAX_SUPPLY_PRICE)) throw new Error('That price doesn’t look right.');
  const ref = supplyRef(houseId, supply.id);
  const done = {
    status: 'ok', outAt: null, outBy: null, outByName: null, turnUid: null, turnName: null,
    [`buys.${me.uid}`]: increment(1),
    ...(price ? { [`spent.${me.uid}`]: increment(price) } : {}),
    last: { uid: me.uid, name: me.username, at: serverTimestamp(), price, photo },
  };
  if (!(await getDoc(ref)).exists()) await setDoc(ref, newSupplyDoc(supply.name, supply.group));
  await updateDoc(ref, done);
  track('supply_bought');
}

// ---------- Party clean-up (see lib/party) ----------

const partyRef = (houseId: string, id: string) => doc(db, 'houses', houseId, 'parties', id);

const toParty = (id: string, d: DocumentData): Party => ({
  id, name: d.name ?? 'Party clean-up', createdBy: d.createdBy, createdByName: d.createdByName ?? '', createdAt: ms(d.createdAt) ?? Date.now(),
  hosts: Array.isArray(d.hosts) ? d.hosts : [], hostsOnly: d.hostsOnly === true, open: d.open !== false,
  jobs: Object.entries((d.jobs ?? {}) as Record<string, Partial<PartyJob>>).map(([jid, j]) => ({
    id: jid, name: j.name ?? jid, size: j.size === 1 || j.size === 3 ? j.size : 2, by: j.by ?? null, byName: j.byName ?? null, logId: j.logId ?? null,
  })),
});

/** Party clean-ups still going (newest first). */
export function watchParties(houseId: string, cb: (p: Party[]) => void, onError?: OnError) {
  return onSnapshot(
    query(collection(db, 'houses', houseId, 'parties'), where('open', '==', true), limit(5)),
    (snap) => cb(snap.docs.map((s) => toParty(s.id, s.data())).sort((a, b) => b.createdAt - a.createdAt)),
    onError,
  );
}

export function watchParty(houseId: string, id: string, cb: (p: Party | null) => void, onError?: OnError) {
  return onSnapshot(partyRef(houseId, id), (s) => cb(s.exists() ? toParty(s.id, s.data()) : null), onError);
}

export async function createParty(opts: {
  house: House; me: { uid: string; username: string }; members: Member[];
  name: string; jobs: { id: string; name: string; size: number }[]; hosts: string[]; hostsOnly: boolean;
}) {
  const { house, me } = opts;
  if (opts.jobs.length === 0) throw new Error('Pick at least one job.');
  if (opts.hostsOnly && opts.hosts.length === 0) throw new Error('Pick who hosted, or switch off "Hosts only".');
  const ref = doc(collection(db, 'houses', house.id, 'parties'));
  const jobs: Record<string, object> = {};
  for (const j of opts.jobs.slice(0, 20)) jobs[j.id] = { name: j.name, size: j.size, by: null, byName: null, logId: null };
  await setDoc(ref, {
    name: cleanChoreName(opts.name).slice(0, 40) || 'Party clean-up', createdBy: me.uid, createdByName: me.username, createdAt: serverTimestamp(),
    hosts: opts.hosts, hostsOnly: opts.hostsOnly, open: true, jobs,
  });
  track('party_started');
  const to = (opts.hostsOnly ? opts.hosts : opts.members.map((m) => m.uid)).filter((u) => u !== me.uid);
  notifyQuietly(opts.members, [{ to, msg: Push.partyStarted({ who: me.username, jobs: opts.jobs.length, partyId: ref.id, hostsOnly: opts.hostsOnly }) }]);
  return ref.id;
}

/** Claim a free job (or let go of yours). At most MAX_CLAIMED unfinished jobs each. */
export async function setPartyJob(houseId: string, partyId: string, jobId: string, me: { uid: string; username: string }, claim: boolean) {
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(partyRef(houseId, partyId));
    if (!snap.exists()) throw new Error('That clean-up has gone.');
    const p = toParty(snap.id, snap.data());
    const j = p.jobs.find((x) => x.id === jobId);
    if (!j) throw new Error('That job has gone.');
    if (j.logId) throw new Error('That one’s already done.');
    if (claim) {
      if (!canJoin(p, me.uid)) throw new Error('Only the hosts can do jobs at this one.');
      if (j.by && j.by !== me.uid) throw new Error(`${j.byName} has already got that one.`);
      if (p.jobs.filter((x) => x.by === me.uid && !x.logId).length >= MAX_CLAIMED) throw new Error(`Finish one of your ${MAX_CLAIMED} jobs first.`);
      tx.update(partyRef(houseId, partyId), { [`jobs.${jobId}.by`]: me.uid, [`jobs.${jobId}.byName`]: me.username });
    } else {
      if (j.by !== me.uid) return;
      tx.update(partyRef(houseId, partyId), { [`jobs.${jobId}.by`]: null, [`jobs.${jobId}.byName`]: null });
    }
  });
  if (claim) track('party_job_claimed');
}

/** Whoever started it (or the admin) finishes the clean-up. Jobs not done just drop off. */
export async function closeParty(houseId: string, partyId: string) {
  await updateDoc(partyRef(houseId, partyId), { open: false });
}
