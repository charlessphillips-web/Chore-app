import { useEffect, useState, useSyncExternalStore } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '../../context/AppContext';
import { haptics } from '../../lib/haptics';
import { nextIndex, TOUR_STEPS, tourKey } from '../../lib/tour';
import { colors, isLight, themed } from '../theme';
import { clearBox, getBox, requestMeasure, subscribe, type Box } from './targets';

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
  if (currentUid) AsyncStorage.setItem(tourKey(currentUid), '1').catch(() => {});
  setState({ ...state, running: false, index: 0 });
  router.dismissTo('/home');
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
  const { user } = useApp();
  const uid = user?.uid ?? null;
  const pathname = usePathname();
  const { running, index, run } = useSyncExternalStore(subscribeState, () => state, () => state);
  useEffect(() => {
    // A different user (or logout) never inherits a running tour. A remount
    // with the same user (light/dark switch) carries on from module state.
    if (currentUid !== uid) stopTour();
    currentUid = uid;
  }, [uid]);

  // First time on this phone: start from Home after a short pause.
  const onHome = pathname === '/home' || pathname === '/';
  useEffect(() => {
    if (!uid || !onHome || state.running) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    AsyncStorage.getItem(tourKey(uid)).then((v) => {
      if (!live || v) return;
      timer = setTimeout(() => { if (live && !state.running) startTour(); }, 900);
    }).catch(() => {});
    return () => { live = false; if (timer) clearTimeout(timer); };
  }, [uid, onHome]);

  const step = running ? TOUR_STEPS[index] : undefined;
  const [ready, setReady] = useState<{ run: number; index: number; box: Box } | null>(null);

  // Go to the step's tab and wait for its target to be measured.
  useEffect(() => {
    if (!running || !step) return;
    let done = false;
    const finish = (box: Box) => {
      if (done) return;
      done = true;
      cleanup();
      setReady({ run, index, box });
    };
    const check = () => { const b = getBox(step.target); if (b && fullyVisible(b)) finish(b); };
    const unsub = subscribe(check);
    const giveUp = setTimeout(() => {
      if (done) return;
      done = true;
      cleanup();
      skipped.add(step.target);
      const next = nextIndex(index, skipped);
      if (next >= TOUR_STEPS.length) endTour();
      else setState({ ...state, running: true, index: next });
    }, GIVE_UP_MS);
    const cleanup = () => { unsub(); clearTimeout(giveUp); clearTimeout(remeasure); };
    // Re-measure once the tab has switched and settled.
    clearBox(step.target);
    router.navigate(`/${step.tab}`);
    requestMeasure();
    const remeasure = setTimeout(requestMeasure, 350);
    return () => { done = true; cleanup(); };
  }, [running, index, step, run]);

  if (!running || !step || !ready || ready.index !== index || ready.run !== run) return null;
  return <Overlay box={ready.box} index={index} />;
}

/** A box that is off screen (scrolled away) counts as not measured. */
function fullyVisible(b: Box): boolean {
  const { height } = Dimensions.get('window');
  return b.y >= 0 && b.y + b.height <= height && b.x >= 0;
}

function Overlay({ box, index }: { box: Box; index: number }) {
  const { width: W, height: H } = useWindowDimensions();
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
  const cardPos = placeAbove
    ? { left: MARGIN, right: MARGIN, bottom: Math.max(MARGIN, H - hole.y + GAP) }
    : { left: MARGIN, right: MARGIN, top: Math.min(hole.y + hole.h + GAP, H - 200) };
  const shown = TOUR_STEPS.filter((s) => !skipped.has(s.target) || s === step);
  const pos = shown.indexOf(step);
  const swallow = () => {};

  return (
    <View style={styles.root} pointerEvents="box-none">
      <Pressable accessible={false} onPress={swallow} style={[styles.dim, { left: 0, top: 0, width: W, height: hole.y }]} />
      <Pressable accessible={false} onPress={swallow} style={[styles.dim, { left: 0, top: hole.y + hole.h, width: W, height: Math.max(0, H - hole.y - hole.h) }]} />
      <Pressable accessible={false} onPress={swallow} style={[styles.dim, { left: 0, top: hole.y, width: hole.x, height: hole.h }]} />
      <Pressable accessible={false} onPress={swallow} style={[styles.dim, { left: hole.x + hole.w, top: hole.y, width: Math.max(0, W - hole.x - hole.w), height: hole.h }]} />
      <Pressable accessible={false} onPress={swallow} style={{ position: 'absolute', left: hole.x, top: hole.y, width: hole.w, height: hole.h }} />
      <View pointerEvents="none" style={[styles.ring, { left: hole.x, top: hole.y, width: hole.w, height: hole.h }]} />
      <View style={[styles.card, cardPos]} accessibilityViewIsModal>
        <Text style={styles.title} accessibilityRole="header">{step.title}</Text>
        <Text style={styles.text}>{step.text}</Text>
        <View style={styles.footer}>
          <View style={styles.dots}>
            {shown.map((s, i) => <View key={s.target + i} style={[styles.dot, i === pos && styles.dotOn]} />)}
          </View>
          <View style={styles.actions}>
            {!last && (
              <Pressable accessibilityRole="button" accessibilityLabel="Skip tour" hitSlop={8} onPress={skipAll} style={styles.skip}>
                <Text style={styles.skipText}>Skip</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" onPress={advance} style={styles.next}>
              <Text style={styles.nextText}>{last ? 'Got it' : 'Next'}</Text>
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
  text: { fontSize: 15.5, lineHeight: 22, color: colors.text, marginTop: 6 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.line },
  dotOn: { backgroundColor: colors.primary },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  skip: { paddingHorizontal: 14, paddingVertical: 10 },
  skipText: { fontSize: 15, fontWeight: '600', color: colors.muted },
  next: { paddingHorizontal: 22, paddingVertical: 11, borderRadius: 22, backgroundColor: colors.primary },
  nextText: { fontSize: 15, fontWeight: '700', color: colors.primaryText },
}));
