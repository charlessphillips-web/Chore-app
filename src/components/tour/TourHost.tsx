import { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Dimensions, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useIsFocused, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { introDone, subscribeIntro } from '../IntroSplash';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '../../context/AppContext';
import { haptics } from '../../lib/haptics';
import { nextIndex, TOUR_STEPS, tourKey } from '../../lib/tour';
import { colors, isLight, themed } from '../theme';
import { clearBox, getBox, requestMeasure, scrollBy, subscribe, type Box } from './targets';

const DIM = 'rgba(12,8,20,0.66)';
const PAD = 6;
const GAP = 12;
const MARGIN = 20;
const GIVE_UP_MS = 1500;

// Tour state lives here (not in a component) so it survives screens remounting.
type State = { running: boolean; index: number; run: number };
let state: State = { running: false, index: 0, run: 0 };
const skipped = new Set<string>();
const stateListeners = new Set<() => void>();
let currentUid: string | null = null;
// Users who finished this session, in case saving to storage fails.
const finishedUids = new Set<string>();

function setState(s: State) {
  state = s;
  stateListeners.forEach((l) => l());
}
function subscribeState(cb: () => void) {
  stateListeners.add(cb);
  return () => { stateListeners.delete(cb); };
}

export function startTour(): void {
  skipped.clear();
  setState({ running: true, index: 0, run: state.run + 1 });
}

function stopTour() {
  if (state.running) setState({ ...state, running: false, index: 0 });
}

function endTour() {
  if (currentUid) finishedUids.add(currentUid);
  if (currentUid) AsyncStorage.setItem(tourKey(currentUid), '1').catch(() => {});
  setState({ ...state, running: false, index: 0 });
  router.dismissTo('/home');
  // Put Home back at the top (the tour may have scrolled it).
  scrollBy('home', -100000);
}

function advance() {
  const next = nextIndex(state.index, skipped);
  if (next >= TOUR_STEPS.length) {
    haptics.success();
    endTour();
  } else {
    haptics.tap();
    setState({ ...state, running: true, index: next });
  }
}

function skipAll() {
  haptics.tap();
  endTour();
}

export function TourHost() {
  const { user, house } = useApp();
  const uid = user?.uid ?? null;
  const pathname = usePathname();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const introOver = useSyncExternalStore(subscribeIntro, introDone, introDone);
  const { running, index, run } = useSyncExternalStore(subscribeState, () => state, () => state);
  useEffect(() => {
    // A different user (or logout) never inherits a running tour. A remount
    // with the same user (light/dark switch) carries on from module state.
    // (Only when a different user was seen before: startTour can run before this first effect.)
    if (!uid) stopTour();
    else if (currentUid && currentUid !== uid) stopTour();
    if (uid) currentUid = uid;
  }, [uid]);

  // First time on this phone: start from Home after a short pause.
  const onHome = pathname === '/home';
  const houseReady = !!house;
  useEffect(() => {
    if (!uid || !onHome || !focused || !introOver || !houseReady || state.running || finishedUids.has(uid)) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    AsyncStorage.getItem(tourKey(uid)).then((v) => {
      if (!live || v || finishedUids.has(uid)) return;
      timer = setTimeout(() => { if (live && !state.running) startTour(); }, 900);
    }).catch(() => {});
    return () => { live = false; if (timer) clearTimeout(timer); };
  }, [uid, onHome, focused, introOver, houseReady]);

  const step = running ? TOUR_STEPS[index] : undefined;
  const [ready, setReady] = useState<{ run: number; index: number; box: Box } | null>(null);

  // Go to the step's tab and wait for its target to be measured.
  useEffect(() => {
    if (!running || !step || !focused) return;
    let done = false;
    const finish = (box: Box) => {
      if (done) return;
      done = true;
      cleanup();
      setReady({ run, index, box });
    };
    let scrolled = false;
    const check = () => {
      const b = getBox(step.target);
      if (!b) return;
      if (fullyVisible(b, step.target, insets.top)) { finish(b); return; }
      // On Home, scroll the target into view once, then measure again.
      if (step.tab === 'home' && !scrolled && !step.target.startsWith('tab-')) {
        const { height } = Dimensions.get('window');
        const barTop = getBox('tab-bar')?.y ?? height;
        const dy = b.y < insets.top ? b.y - (insets.top + 24) : b.y + b.height - (barTop - 24);
        scrolled = true;
        clearBox(step.target);
        scrollBy('home', dy);
        clearTimeout(giveUp);
        giveUp = setTimeout(onGiveUp, 2000);
        remeasure2 = setTimeout(requestMeasure, 400);
      }
    };
    const unsub = subscribe(check);
    const onGiveUp = () => {
      if (done) return;
      done = true;
      cleanup();
      skipped.add(step.target);
      const next = nextIndex(index, skipped);
      if (next >= TOUR_STEPS.length) endTour();
      else setState({ ...state, running: true, index: next });
    };
    let giveUp = setTimeout(onGiveUp, GIVE_UP_MS);
    let remeasure2: ReturnType<typeof setTimeout> | undefined;
    const cleanup = () => { unsub(); clearTimeout(giveUp); clearTimeout(remeasure); clearTimeout(remeasure2); };
    // Re-measure once the tab has switched and settled.
    clearBox(step.target);
    router.navigate(`/${step.tab}`);
    requestMeasure();
    const remeasure = setTimeout(requestMeasure, 350);
    return () => { done = true; cleanup(); };
  }, [running, index, step, run, focused, insets.top]);

  if (!running || !focused) return null;
  // While waiting for the target, nothing underneath can be tapped.
  if (!step || !ready || ready.index !== index || ready.run !== run) {
    return <View style={styles.root}><Pressable accessible={false} onPress={() => {}} style={[StyleSheet.absoluteFill, { backgroundColor: DIM }]} /></View>;
  }
  return <Overlay box={ready.box} index={index} />;
}

/** A box that is off screen, under the status bar or behind the tab bar counts as not measured. */
function fullyVisible(b: Box, target: string, topInset: number): boolean {
  const { height } = Dimensions.get('window');
  const bar = getBox('tab-bar');
  const limit = target.startsWith('tab-') ? height : bar ? bar.y : height;
  return b.y >= topInset && b.y + b.height <= limit && b.x >= 0;
}

function Overlay({ box, index }: { box: Box; index: number }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const step = TOUR_STEPS[index];
  const last = nextIndex(index, skipped) >= TOUR_STEPS.length;
  const hole = {
    x: Math.max(0, box.x - PAD),
    y: Math.max(0, box.y - PAD),
    w: box.width + PAD * 2,
    h: box.height + PAD * 2,
  };
  const below = H - (hole.y + hole.h);
  const placeAbove = hole.y > below;
  const maxBottom = H - insets.bottom - MARGIN;
  const roomBelow = maxBottom - (hole.y + hole.h + GAP);
  const roomAbove = hole.y - GAP - insets.top;
  let cardPos: object;
  if (placeAbove) {
    cardPos = { left: MARGIN, right: MARGIN, bottom: H - hole.y + GAP, maxHeight: Math.max(160, roomAbove) };
  } else if (roomBelow >= 200) {
    cardPos = { left: MARGIN, right: MARGIN, top: hole.y + hole.h + GAP, maxHeight: roomBelow };
  } else {
    // Not enough room under the hole: pin to the bottom edge.
    cardPos = { left: MARGIN, right: MARGIN, bottom: insets.bottom + MARGIN, maxHeight: H * 0.6 };
  }
  const shown = TOUR_STEPS.filter((s) => !skipped.has(s.target) || s === step);
  const pos = shown.indexOf(step);
  const swallow = () => {};
  useEffect(() => { AccessibilityInfo.announceForAccessibility(step.title); }, [step.title]);

  return (
    <View style={styles.root} pointerEvents="box-none" accessibilityViewIsModal>
      <Pressable accessible={false} onPress={swallow} style={[styles.dim, { left: 0, top: 0, width: W, height: hole.y }]} />
      <Pressable accessible={false} onPress={swallow} style={[styles.dim, { left: 0, top: hole.y + hole.h, width: W, height: Math.max(0, H - hole.y - hole.h) }]} />
      <Pressable accessible={false} onPress={swallow} style={[styles.dim, { left: 0, top: hole.y, width: hole.x, height: hole.h }]} />
      <Pressable accessible={false} onPress={swallow} style={[styles.dim, { left: hole.x + hole.w, top: hole.y, width: Math.max(0, W - hole.x - hole.w), height: hole.h }]} />
      <Pressable accessible={false} onPress={swallow} style={{ position: 'absolute', left: hole.x, top: hole.y, width: hole.w, height: hole.h }} />
      <View pointerEvents="none" style={[styles.ring, { left: hole.x, top: hole.y, width: hole.w, height: hole.h }]} />
      <View style={[styles.card, cardPos]}>
        <Text style={styles.title} maxFontSizeMultiplier={1.5} accessibilityRole="header">{step.title}</Text>
        <ScrollView style={styles.body} bounces={false}>
          <Text style={styles.text} maxFontSizeMultiplier={1.5}>{step.text}</Text>
        </ScrollView>
        <View style={styles.footer}>
          <View style={styles.dots}>
            {shown.map((s, i) => <View key={s.target + i} style={[styles.dot, i === pos && styles.dotOn]} />)}
          </View>
          <View style={styles.actions}>
            {!last && (
              <Pressable accessibilityRole="button" accessibilityLabel="Skip tour" hitSlop={8} onPress={skipAll} style={styles.skip}>
                <Text style={styles.skipText} maxFontSizeMultiplier={1.5}>Skip</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" onPress={advance} style={styles.next}>
              <Text style={styles.nextText} maxFontSizeMultiplier={1.5}>{last ? 'Got it' : 'Next'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, zIndex: 1000, elevation: 1000 },
  dim: { position: 'absolute', backgroundColor: DIM },
  ring: { position: 'absolute', borderWidth: 2, borderColor: '#FFFFFF', borderRadius: 18, borderCurve: 'continuous' },
  card: {
    position: 'absolute', padding: 18, borderRadius: 22, borderCurve: 'continuous',
    backgroundColor: isLight ? '#FFFFFF' : colors.cardRaised,
    boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
  },
  title: { fontSize: 19, fontWeight: '800', color: colors.text },
  body: { flexGrow: 0, flexShrink: 1 },
  text: { fontSize: 15.5, lineHeight: 22, color: colors.text, marginTop: 6 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', rowGap: 10, marginTop: 16 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.line },
  dotOn: { backgroundColor: colors.primary },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  skip: { paddingHorizontal: 14, paddingVertical: 10 },
  skipText: { fontSize: 15, fontWeight: '600', color: colors.muted },
  next: { paddingHorizontal: 22, paddingVertical: 11, borderRadius: 22, backgroundColor: colors.primary },
  nextText: { fontSize: 15, fontWeight: '700', color: colors.primaryText },
}));
