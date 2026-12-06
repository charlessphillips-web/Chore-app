import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { haptics } from '../lib/haptics';
import { track } from '../lib/analytics';
import { Icon, Logo } from './ui';
import { fonts, TOP_GLOW } from './theme';

/**
 * The intro: always dark (whatever the phone's mode), each slide shows a real
 * bit of Rotawise with one short line. Swipe or tap Next; Skip jumps to the
 * end. The last slide is "hold to get started": the circle grows until the
 * whole screen is the purple from the top of Home.
 */

// Fixed dark colours, so the intro looks the same in Light mode.
const C = {
  bg: '#000000', text: '#F1EDF7', muted: '#9C93AB', card: '#16121C', raised: '#211A2C', iconBg: '#24212A',
  peach: '#FFB38A', peachText: '#1E1424', green: '#8FD9A8', greenBg: '#173324', line: '#2A2236', flame: '#FFA06B',
};
const native = Platform.OS !== 'web';
const SLIDES = 5;
type Mdi = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export function StoryIntro({ onFinish, onClose, finishLabel = 'Hold to\nget started', showWelcome = true, finish: finishMode = 'hold' }: {
  onFinish: () => void;
  /** Shows a close (X) at the top left, e.g. when re-reading it from Settings. */
  onClose?: () => void;
  finishLabel?: string;
  /** First slide is the ROTAWISE welcome (off when re-reading it from Settings). */
  showWelcome?: boolean;
  /** 'hold': the last slide is the hold-to-start button (first run). 'tap': a normal "Done" button (replay). */
  finish?: 'hold' | 'tap';
}) {
  const first = showWelcome ? 0 : 1;
  const [i, setI] = useState(first);
  const [dir, setDir] = useState(1);
  const [anim] = useState(() => new Animated.Value(1));
  const last = i === SLIDES - 1;
  useEffect(() => {
    if (showWelcome) track('intro_start');
  }, [showWelcome]);
  useEffect(() => {
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [i, anim]);

  const go = (d: number) => {
    const n = Math.max(first, Math.min(SLIDES - 1, i + d));
    if (n === i) return;
    haptics.tap();
    setDir(d);
    setI(n);
  };
  const goRef = useRef(go);
  useEffect(() => {
    goRef.current = go;
  });
  // The handler only reads the ref when a finger lifts, not while rendering.
  // eslint-disable-next-line react-hooks/refs
  const [swipe] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderRelease: (_, g) => {
        if (g.dx < -50) goRef.current(1);
        else if (g.dx > 50) goRef.current(-1);
      },
    }),
  );
  const signIn = () => { haptics.tap(); router.push('/sign-in'); };
  // "Hold to get started": the fill lives behind everything, centred on the button.
  const { width, height } = useWindowDimensions();
  const [grow] = useState(() => new Animated.Value(0));
  const [finished, setFinished] = useState(false);
  const [centre, setCentre] = useState<{ x: number; y: number } | null>(null);
  const finish = () => {
    setFinished(true);
    if (showWelcome) track('intro_finish');
    setTimeout(onFinish, 1500);
  };
  const slideIn = anim.interpolate({ inputRange: [0, 1], outputRange: [28 * dir, 0] });

  return (
    <View style={[s.root, noSelect]}>
      <LinearGradient colors={TOP_GLOW} locations={[0, 0.3, 0.72, 1]} style={s.glow} pointerEvents="none" />
      {last && centre && <HoldFill grow={grow} centre={centre} cover={Math.hypot(width, height) * 2.2} />}
      <SafeAreaView style={{ flex: 1 }}>
        <View style={s.topRow}>
          {onClose && (
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} style={s.close}
              onPress={() => { haptics.tap(); onClose(); }}>
              <Icon name="close" size={26} color={C.text} />
            </Pressable>
          )}
          {last ? (
            <View style={s.holdHead}>
              <Text style={s.holdWord}>ROTAWISE</Text>
            </View>
          ) : i > 0 ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Skip" hitSlop={12}
              onPress={() => { haptics.tap(); if (showWelcome) track('intro_skip'); setDir(1); setI(SLIDES - 1); }}>
              <Text style={s.skip}>Skip</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={{ flex: 1 }} {...swipe.panHandlers}>
          <Animated.View key={i} style={[s.body, { opacity: anim, transform: [{ translateX: slideIn }] }]}>
            {i === 0 ? <Welcome /> : (
              <>
                <View style={s.stage}>
                  {i === 1 && <WhoseTurn />}
                  {i === 2 && <SnapCheck />}
                  {i === 3 && <FairShare />}
                  {i === 4 && <HouseLife />}
                </View>
                <Text style={s.title}>{TITLES[i]}</Text>
                <Text style={s.line}>{LINES[i]}</Text>
              </>
            )}
          </Animated.View>
        </View>

        <View style={s.dots} accessibilityLabel={`Step ${i + 1} of ${SLIDES}`}>
          {Array.from({ length: SLIDES - first }, (_, n) => (
            <View key={n} style={[s.dot, n + first === i && s.dotOn]} />
          ))}
        </View>
        {last && finishMode === 'tap' ? (
          <View style={s.footer}>
            <Pressable accessibilityRole="button" onPress={onFinish} style={({ pressed }) => [s.btn, pressed && { opacity: 0.9 }]}>
              <Text style={s.btnText}>Done</Text>
            </Pressable>
            <View style={s.linkSpace} />
          </View>
        ) : last ? (
          <>
            <HoldButton label={finishLabel} grow={grow} onCentre={setCentre} onDone={finish} />
            {showWelcome && (
              <Pressable accessibilityRole="button" accessibilityLabel="Already have an account? Sign in" onPress={signIn} hitSlop={10} style={s.link}>
                <Text style={s.linkText}>Already have an account? <Text style={s.linkBold}>Sign in</Text></Text>
              </Pressable>
            )}
          </>
        ) : (
          <View style={s.footer}>
            <Pressable accessibilityRole="button" onPress={() => go(1)} style={({ pressed }) => [s.btn, pressed && { opacity: 0.9 }]}>
              <Text style={s.btnText}>{i === 0 ? 'Get started' : 'Next'}</Text>
            </Pressable>
            {i === 0 && showWelcome ? (
              <Pressable accessibilityRole="button" onPress={signIn} hitSlop={8} style={s.link}>
                <Text style={s.linkText}>I already have an account</Text>
              </Pressable>
            ) : <View style={s.linkSpace} />}
          </View>
        )}
      </SafeAreaView>
      {finished && <Finale />}
    </View>
  );
}

const TITLES: Record<number, string> = {
  1: 'Whose turn?\nRotawise knows.',
  2: 'Snap it.\nThey check it.',
  3: 'Do your share.',
  4: 'And the rest of\nhouse life.',
};
const LINES: Record<number, string> = {
  1: 'Flag a chore and whoever’s done the least gets the notification.',
  2: 'Every chore gets a photo, so nobody fakes it.',
  3: 'See who’s carrying the house, and who isn’t.',
  4: 'Bins, toilet roll, parties and who owes who.',
};

/** Starts at 0 and runs 0 → 1 once, after `delay` ms (for the little demos). */
function useRun(duration: number, delay = 350, easing = Easing.out(Easing.cubic)) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const a = Animated.timing(v, { toValue: 1, duration, delay, easing, useNativeDriver: native });
    a.start();
    return () => a.stop();
  }, [v, duration, delay, easing]);
  return v;
}

/** Little buzzes timed to each demo (ms after the slide appears), so the intro feels physical. */
type Buzz = 'select' | 'tap' | 'heavy' | 'success';
function useBuzz(pattern: [number, Buzz][]) {
  const [p] = useState(pattern);
  useEffect(() => {
    const t = p.map(([ms, kind]) => setTimeout(() => haptics[kind](), ms));
    return () => t.forEach(clearTimeout);
  }, [p]);
}

function Welcome() {
  useBuzz([[250, 'tap']]);
  return (
    <View style={{ alignItems: 'center', gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Logo size={44} />
        <Text style={s.wordmark}>ROTAWISE</Text>
      </View>
      <Text style={s.tagline}>Fair chores. No arguments.</Text>
    </View>
  );
}

/** Slide 2: the table, then a notification drops in for whoever's lowest. */
function WhoseTurn() {
  // Sam's row lights up, then the notification lands with a buzz.
  useBuzz([[480, 'select'], [760, 'heavy'], [880, 'tap']]);
  const drop = useRun(520, 700, Easing.out(Easing.back(1.4)));
  const glow = useRun(400, 450);
  const people = [
    { name: 'Fillip', pts: 21, share: 0.9 },
    { name: 'You', pts: 14, share: 0.6 },
    { name: 'Sam', pts: 6, share: 0.25, low: true },
  ];
  return (
    <View style={{ width: '100%' }}>
      <Animated.View style={[s.notif, { opacity: drop, transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-36, 0] }) }] }]}>
        <Logo size={30} />
        <View style={{ flex: 1 }}>
          <Text style={s.notifTop}>ROTAWISE <Text style={{ color: C.muted, fontWeight: '400' }}>· now</Text></Text>
          <Text style={s.notifText}>Sam, your turn: bins are full</Text>
        </View>
      </Animated.View>
      <View style={s.panel}>
        {people.map((p, n) => (
          <View key={p.name} style={[s.person, n > 0 && s.divider]}>
            <View style={s.initial}><Text style={s.initialText}>{p.name[0]}</Text></View>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={s.personName}>{p.name}</Text>
              <View style={s.track}><View style={[s.trackFill, { width: `${p.share * 100}%`, backgroundColor: p.low ? C.peach : C.muted }]} /></View>
            </View>
            <Text style={s.pts}>{p.pts}</Text>
            {p.low && <Animated.View style={[s.lowRing, { opacity: glow }]} pointerEvents="none" />}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Slide 3: a chore photo, then "Looks good" taps itself and goes green. */
function SnapCheck() {
  useBuzz([[1100, 'tap'], [1320, 'success']]);
  const tap = useRun(260, 1100);
  return (
    <View style={{ width: '100%', gap: 10 }}>
      <View style={s.photo}>
        <LinearGradient colors={['#5B5560', '#2E2833']} style={StyleSheet.absoluteFill} />
        <MaterialCommunityIcons name="vacuum-outline" size={64} color="rgba(255,255,255,0.35)" />
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.6)']} style={s.photoShade} />
        <View style={s.photoText}>
          <Text style={s.photoTitle}>Hoovering</Text>
          <Text style={s.photoSub}>Fillip · 2h ago</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={[s.pill, { backgroundColor: C.raised }]}>
          <Icon name="arrow-undo" size={15} color={C.text} />
          <Text style={[s.pillText, { color: C.text }]}>Send back</Text>
        </View>
        <Animated.View style={[s.pill, { backgroundColor: C.raised, transform: [{ scale: tap.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.94, 1] }) }] }]}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.greenBg, borderRadius: 22, opacity: tap }]} />
          <Icon name="checkmark" size={16} color={C.green} />
          <Text style={[s.pillText, { color: C.green }]}>Looks good</Text>
        </Animated.View>
      </View>
    </View>
  );
}

/** Slide 4: your share fills up to just past the fair-share line. */
function FairShare() {
  // Ticks as the bar fills, a tap as it passes the fair-share line.
  useBuzz([[380, 'select'], [560, 'select'], [740, 'select'], [900, 'tap'], [1150, 'select']]);
  const fill = useRun(900, 300);
  return (
    <View style={{ width: '100%', gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text style={s.big}>28%</Text>
        <Text style={s.bigSub}>of chores so far</Text>
      </View>
      <View style={s.bar}>
        <Animated.View style={[s.barFill, { transform: [{ scaleX: fill }] }]} />
        <View style={s.fairMark} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={s.meta}>Fair share 25%</Text>
        <Text style={[s.meta, { color: C.flame, fontWeight: '700' }]}>3-week streak</Text>
      </View>
    </View>
  );
}

/** Slide 5: the other things Rotawise sorts, popping in one by one. */
function HouseLife() {
  useBuzz([[260, 'select'], [390, 'select'], [520, 'select'], [650, 'select']]);
  const items: { icon: Mdi; name: string; sub: string }[] = [
    { icon: 'trash-can-outline', name: 'Bin night', sub: 'Reminders till done' },
    { icon: 'paper-roll-outline', name: 'Toilet roll', sub: 'Your turn to buy' },
    { icon: 'party-popper', name: 'Party clean-up', sub: '4 of 10 done' },
    { icon: 'cash-multiple', name: 'Settle up', sub: '2 payments' },
  ];
  const pop = useRun(700, 200);
  return (
    <View style={s.grid}>
      {items.map((t, n) => {
        const o = pop.interpolate({ inputRange: [n * 0.18, n * 0.18 + 0.4, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' });
        return (
          <Animated.View key={t.name} style={[s.tile, { opacity: o, transform: [{ translateY: o.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>
            <View style={s.tileIcon}><MaterialCommunityIcons name={t.icon} size={17} color={C.text} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.tileName} numberOfLines={1}>{t.name}</Text>
              <Text style={s.tileSub} numberOfLines={1}>{t.sub}</Text>
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

const HOLD_MS = 1600;
/** On the web: no text selection or "Copy" pop-up when holding. */
const noSelect = (Platform.OS === 'web'
  ? { userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', touchAction: 'none' }
  : {}) as object;
const SIZE = 76;
/** The ring round the button that fills up as you hold. */
const RING = 112;
const RING_R = (RING - 4) / 2;
const RING_LEN = 2 * Math.PI * RING_R;
/** Where the fill ends up: a lighter Rotawise purple. */
const FILL_DARK = '#0C0914';
const FILL_PURPLE = '#6B53B8';
const RING_COLOUR = '#B9A8EC';

/**
 * The fill behind the screen: a circle grows out of the button like a rising
 * dome, starting black and turning lighter purple as you hold, the same way the
 * background fades from black to purple.
 */
function HoldFill({ grow, centre, cover }: { grow: Animated.Value; centre: { x: number; y: number }; cover: number }) {
  const scale = grow.interpolate({ inputRange: [0, 0.08, 1], outputRange: [0.001, 1.25, cover / SIZE] });
  const purple = grow.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.1, 1] });
  const at = { left: centre.x - SIZE / 2, top: centre.y - SIZE / 2 };
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[s.fillCircle, at, { backgroundColor: FILL_DARK, transform: [{ scale }] }]} />
      <Animated.View style={[s.fillCircle, at, { backgroundColor: FILL_PURPLE, opacity: purple, transform: [{ scale }] }]} />
    </View>
  );
}

/** Press and hold the small logo button; let go early and the fill sinks back. */
function HoldButton({ label, grow, onDone, onCentre }: {
  label: string;
  grow: Animated.Value;
  onDone: () => void;
  onCentre: (c: { x: number; y: number }) => void;
}) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const anim = useRef<Animated.CompositeAnimation | null>(null);
  const done = useRef(false);
  const ticks = useRef<ReturnType<typeof setInterval> | null>(null);
  const [press] = useState(() => new Animated.Value(0));
  const stopTicks = () => {
    if (ticks.current) clearInterval(ticks.current);
    ticks.current = null;
  };
  useEffect(() => stopTicks, []);

  // The ring (drawn with SVG, so it runs on the JS side, alongside `grow`).
  const [ring] = useState(() => new Animated.Value(0));
  const ringAnim = useRef<Animated.CompositeAnimation | null>(null);
  const [holding, setHolding] = useState(false);
  // How far round the ring is (0 to 1), copied from the animation so a plain SVG circle can draw it.
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const id = ring.addListener(({ value }) => setProgress(value));
    return () => ring.removeListener(id);
  }, [ring]);
  // Until you try: a soft ring breathes out from the button, so it's clearly the thing to press.
  const [breathe] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(breathe, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: native }));
    loop.start();
    return () => loop.stop();
  }, [breathe]);

  const start = () => {
    if (done.current) return;
    haptics.tap();
    setHolding(true);
    ringAnim.current?.stop();
    ringAnim.current = Animated.timing(ring, { toValue: 1, duration: HOLD_MS, easing: Easing.linear, useNativeDriver: false });
    ringAnim.current.start();
    stopTicks();
    ticks.current = setInterval(() => haptics.select(), 160);
    Animated.spring(press, { toValue: 1, useNativeDriver: native, speed: 30 }).start();
    anim.current?.stop();
    anim.current = Animated.timing(grow, { toValue: 1, duration: HOLD_MS, easing: Easing.in(Easing.cubic), useNativeDriver: native });
    anim.current.start(({ finished }) => {
      stopTicks();
      if (finished && !done.current) {
        done.current = true;
        haptics.success();
        onDone();
      }
    });
  };
  const cancel = () => {
    if (done.current) return;
    stopTicks();
    setHolding(false);
    ringAnim.current?.stop();
    ringAnim.current = Animated.timing(ring, { toValue: 0, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: false });
    ringAnim.current.start();
    Animated.spring(press, { toValue: 0, useNativeDriver: native }).start();
    anim.current?.stop();
    anim.current = Animated.timing(grow, { toValue: 0, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: native });
    anim.current.start();
  };

  return (
    <View style={s.holdWrap}>
      <Pressable
        ref={ref}
        onLayout={() => ref.current?.measureInWindow((x, y, w, h) => w && onCentre({ x: x + w / 2, y: y + h / 2 }))}
        accessibilityRole="button"
        accessibilityLabel={label.replace('\n', ' ')}
        accessibilityHint="Press and hold"
        onPressIn={start}
        onPressOut={cancel}
        delayLongPress={60_000}
        style={noSelect}
      >
        <View style={s.ringBox}>
          {!holding && (
            <Animated.View pointerEvents="none" style={[s.breathe, {
              opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
              transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.25] }) }],
            }]} />
          )}
          <Svg width={RING} height={RING} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Circle cx={RING / 2} cy={RING / 2} r={RING_R} stroke="rgba(255,255,255,0.18)" strokeWidth={2} fill="none" />
            <Circle
              cx={RING / 2} cy={RING / 2} r={RING_R} stroke={RING_COLOUR} strokeWidth={4} fill="none" strokeLinecap="round"
              strokeDasharray={`${RING_LEN} ${RING_LEN}`}
              strokeDashoffset={RING_LEN * (1 - progress)}
              opacity={progress > 0.001 ? 1 : 0}
              transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
            />
          </Svg>
          <Animated.View style={[s.hold, { transform: [{ scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] }) }] }]}>
            <Logo size={40} />
          </Animated.View>
        </View>
      </Pressable>
      <Text style={s.holdLabel} accessibilityElementsHidden importantForAccessibility="no">{holding ? 'Keep holding' : label.replace('\n', ' ')}</Text>
    </View>
  );
}

/** After the hold: the logo pops in with a ring, "Fair chores start now." */
function Finale() {
  useBuzz([[60, 'heavy'], [300, 'tap'], [520, 'select']]);
  const pop = useRun(520, 0, Easing.out(Easing.back(1.8)));
  const ring = useRun(900, 120);
  const words = useRun(400, 450);
  return (
    <View style={[StyleSheet.absoluteFill, s.finale]} pointerEvents="none">
      <View style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[s.ring, { opacity: ring.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.9, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.6] }) }] }]} />
        <Animated.View style={{ transform: [{ scale: pop }] }}><Logo size={84} /></Animated.View>
      </View>
      <Animated.Text style={[s.finaleText, { opacity: words, transform: [{ translateY: words.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
        Fair chores start now.
      </Animated.Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 560 },
  topRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 24, paddingTop: 12, minHeight: 40 },
  close: { position: 'absolute', left: 20, top: 10, zIndex: 2 },
  skip: { fontSize: 16, color: C.muted, fontWeight: '500' },
  body: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 24, paddingBottom: 12 },
  stage: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 34, fontWeight: '800', color: C.text, letterSpacing: -1, lineHeight: 38 },
  line: { fontSize: 17, lineHeight: 23, color: C.muted, marginTop: 8 },
  wordmark: { fontFamily: fonts.display, fontSize: 54, color: C.text, letterSpacing: 0.5, includeFontPadding: false },
  tagline: { fontSize: 18, color: C.muted },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7, paddingVertical: 16 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.line },
  dotOn: { width: 22, backgroundColor: C.text },
  footer: { paddingHorizontal: 24, paddingBottom: 8 },
  btn: { height: 54, borderRadius: 27, borderCurve: 'continuous', backgroundColor: C.peach, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 17, fontWeight: '700', color: C.peachText },
  link: { alignSelf: 'center', paddingVertical: 14 },
  linkSpace: { height: 48 },
  linkText: { fontSize: 15, color: C.muted },
  linkBold: { color: C.text, fontWeight: '600', textDecorationLine: 'underline' },
  // Slide 2
  notif: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 18, borderCurve: 'continuous',
    backgroundColor: 'rgba(60,52,74,0.92)', marginBottom: 14,
  },
  notifTop: { fontSize: 12, fontWeight: '700', color: C.text, letterSpacing: 0.3 },
  notifText: { fontSize: 15, fontWeight: '600', color: C.text, marginTop: 1 },
  panel: { backgroundColor: C.card, borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden' },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  initial: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.iconBg, alignItems: 'center', justifyContent: 'center' },
  initialText: { color: C.text, fontWeight: '700' },
  personName: { fontSize: 15, fontWeight: '600', color: C.text },
  track: { height: 5, borderRadius: 3, backgroundColor: C.line, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 3 },
  pts: { fontSize: 15, fontWeight: '700', color: C.text, width: 26, textAlign: 'right' },
  lowRing: { position: 'absolute', top: 4, bottom: 4, left: 4, right: 4, borderRadius: 14, borderWidth: 1.5, borderColor: C.peach },
  // Slide 3
  photo: { height: 220, borderRadius: 20, borderCurve: 'continuous', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  photoShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 90 },
  photoText: { position: 'absolute', left: 14, bottom: 12 },
  photoTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  photoSub: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 1 },
  pill: { flex: 1, height: 44, borderRadius: 22, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, overflow: 'hidden' },
  pillText: { fontSize: 15, fontWeight: '700' },
  // Slide 4
  big: { fontSize: 64, fontWeight: '800', color: C.text, letterSpacing: -2.5, lineHeight: 70 },
  bigSub: { fontSize: 17, color: C.muted },
  bar: { height: 7, borderRadius: 4, backgroundColor: C.line, justifyContent: 'center' },
  barFill: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '62%', borderRadius: 4, backgroundColor: C.peach, transformOrigin: 'left' },
  fairMark: { position: 'absolute', left: '55%', width: 2, height: 16, borderRadius: 1, backgroundColor: C.text },
  meta: { fontSize: 14, color: C.muted },
  // Slide 5
  grid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  tile: { width: '48.8%', height: 58, borderRadius: 16, borderCurve: 'continuous', backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 10 },
  tileIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.iconBg, alignItems: 'center', justifyContent: 'center' },
  tileName: { fontSize: 14, fontWeight: '600', color: C.text },
  tileSub: { fontSize: 12, color: C.muted, marginTop: 1 },
  // Hold
  holdHead: { flex: 1, alignItems: 'center', gap: 2 },
  holdWord: { fontFamily: fonts.display, fontSize: 22, color: C.text, letterSpacing: 0.5 },
  holdWrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: 6, gap: 10 },
  ringBox: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  breathe: { position: 'absolute', width: RING, height: RING, borderRadius: RING / 2, borderWidth: 2, borderColor: RING_COLOUR },
  holdLabel: { fontSize: 17, fontWeight: '700', color: C.text },
  hold: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  fillCircle: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: SIZE / 2 },
  finale: { backgroundColor: FILL_PURPLE, alignItems: 'center', justifyContent: 'center', gap: 22 },
  ring: { position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: '#FFFFFF' },
  finaleText: { fontSize: 26, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.6 },
});
