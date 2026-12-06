import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Animated, Easing, Image, ImageBackground, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View,
  type TextInputProps, type ViewStyle,
} from 'react-native';
import { isLockedWebsite } from '../lib/website';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, isLight, radius, soft, space, TOP_GLOW, type, themed } from './theme';
import { haptics } from '../lib/haptics';
import { Tap } from './Tap';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * A scrollable page. On iOS the content moves up when the keyboard opens and
 * there's extra room at the bottom, so you can always scroll the box you're
 * typing in into view.
 */
export function Screen({
  children,
  edges = ['top', 'left', 'right'],
  background,
  registerScroller,
}: {
  children: React.ReactNode;
  edges?: ('top' | 'left' | 'right' | 'bottom')[];
  /** Hands the caller a function that scrolls the page by dy points (the home tour uses it). */
  registerScroller?: (scrollBy: (dy: number) => void) => (() => void) | void;
  /** Optional wallpaper (data URI), shown faintly behind the page. */
  background?: string | null;
}) {
  // Dark mode: main screens fade from Rotawise purple at the top to black.
  // The fade scrolls away with the page, so long lists stay plain black.
  const scrollRef = useRef<React.ComponentRef<typeof Animated.ScrollView>>(null);
  const [offset] = useState({ y: 0 });
  useEffect(() => {
    if (!registerScroller) return;
    return registerScroller((dy) => {
      const y = Math.max(0, offset.y + dy);
      scrollRef.current?.scrollTo({ y, animated: true });
    }) || undefined;
  }, [registerScroller, offset]);
  const [trackY] = useState(() => (e: { nativeEvent: { contentOffset: { y: number } } }) => { offset.y = e.nativeEvent.contentOffset.y; });
  const glow = !isLight && !background && edges.includes('top');
  const [scrollY] = useState(() => new Animated.Value(0));
  const [glowY] = useState(() => scrollY.interpolate({ inputRange: [0, 600], outputRange: [0, -600], extrapolate: 'clamp' }));
  const content = (
    <SafeAreaView style={styles.screen} edges={edges}>
      <FadeIn>
      <Animated.ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.screenInner}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        scrollEventThrottle={16}
        onScroll={glow ? Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true, listener: trackY as never }) : trackY}
      >
        {children}
      </Animated.ScrollView>
      </FadeIn>
    </SafeAreaView>
  );
  if (!background) {
    return (
      <View style={styles.root}>
        {glow && (
          <Animated.View
            pointerEvents="none"
            style={[styles.glow, { transform: [{ translateY: glowY }] }]}
          >
            <LinearGradient colors={TOP_GLOW} locations={[0, 0.3, 0.72, 1]} style={StyleSheet.absoluteFill} />
          </Animated.View>
        )}
        {content}
      </View>
    );
  }
  return (
    <ImageBackground source={{ uri: background }} style={styles.root} imageStyle={{ opacity: 0.28 }} resizeMode="cover">
      {content}
    </ImageBackground>
  );
}

/** "‹ Back" for page headers. Goes back, or to Home when there's nothing to go back to. */
/** Nothing to go back to: Home on a phone, the landing page on the website. */
function leaveToStart() {
  if (isLockedWebsite) window.location.assign('/');
  else router.replace('/home');
}

export function HeaderBack({ onPress }: { onPress?: () => void } = {}) {
  return (
    <Pressable onPress={() => { haptics.tap(); if (onPress) onPress(); else if (router.canGoBack()) router.back(); else leaveToStart(); }}
      accessibilityRole="button" accessibilityLabel="Back" hitSlop={12}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, minWidth: 44, paddingHorizontal: 8, justifyContent: 'center', backgroundColor: colors.card, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border }}>
      <Ionicons name="chevron-back" size={24} color={colors.text} />
      <Text style={{ color: colors.text, fontSize: 16 }}>Back</Text>
    </Pressable>
  );
}

/**
 * Header options for a page with our own Back. `unstable_headerLeftItems` (iPhone, iOS 26) lets the
 * button drop the shared glass background so its own pill stays visible in dark mode; `headerLeft`
 * covers web and Android.
 */
export function backHeader(onPress?: () => void) {
  return {
    headerLeft: () => <HeaderBack onPress={onPress} />,
    unstable_headerLeftItems: () => [{ type: 'custom' as const, element: <HeaderBack onPress={onPress} />, hidesSharedBackground: true }],
  };
}

/** "‹ Back" at the top left of a page (the iPhone spot for it). `onPress` defaults to going back, or Home. */
export function BackLink({ label = 'Back', onPress }: { label?: string; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label === 'Back' ? 'Back' : `Back to ${label}`} hitSlop={12}
      onPress={() => {
        haptics.tap();
        if (onPress) onPress();
        else if (router.canGoBack()) router.back();
        else leaveToStart();
      }}
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', marginLeft: -6 }, pressed && { opacity: 0.6 }]}>
      <Ionicons name="chevron-back" size={24} color={colors.text} />
      <Text style={{ color: colors.text, fontSize: 16, fontWeight: '500' }}>{label}</Text>
    </Pressable>
  );
}

/** Big page title. `accent` colours it (tab pages use their tab's colour). */
export function Title({ children, accent }: { children: React.ReactNode; accent?: string }) {
  return <Text style={[type.title, accent ? { color: accent } : null]}>{children}</Text>;
}

/** Title at the top of a main page ("CHECKS", "RANKS"): the same bold condensed lettering as ROTAWISE on Home. */
export function PageTitle({ children }: { children: string }) {
  return <Text style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 40, color: colors.text, letterSpacing: 0.5 }} accessibilityRole="header">{children.toUpperCase()}</Text>;
}

/** Text size for a house name: smaller the longer it is, so it always fits. */
export function houseNameSize(name: string): number {
  const n = name.length;
  if (n <= 10) return 28;
  if (n <= 16) return 24;
  if (n <= 24) return 20;
  return 17;
}

/** The house name, shrinking to fit (up to 2 lines) so it's never cut off. */
export function HouseName({ name, accent }: { name: string; accent?: string }) {
  return (
    <Text
      style={[type.title, { fontSize: houseNameSize(name), lineHeight: houseNameSize(name) * 1.2 }, accent ? { color: accent } : null]}
      numberOfLines={2}
      adjustsFontSizeToFit
      minimumFontScale={0.6}
    >
      {name}
    </Text>
  );
}

export function Subtitle({ children }: { children: React.ReactNode }) {
  return <Text style={[type.small, { fontSize: 15, lineHeight: 21 }]}>{children}</Text>;
}

/** Heading for a part of a main screen ("Today", "Chores"). */
export function Section({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: space.md }}>
      <Text style={type.section} accessibilityRole="header">{children}</Text>
      {right}
    </View>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return <Text style={[type.label, { marginTop: space.sm }]}>{children}</Text>;
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Icon({ name, size = 20, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} />;
}

export function Button({
  title, onPress, variant = 'primary', loading, disabled, style, icon,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'success';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  icon?: IconName;
}) {
  const filled = variant === 'primary';
  // Solid accent = the main action; soft = everything else (plain grey in Dark); red = destructive;
  // soft green = approve (Checks: "Looks good").
  const fg = filled ? colors.primaryText
    : variant === 'danger' ? colors.danger
      : variant === 'success' ? (isLight ? '#1F7A45' : '#8FD9A8')
        : variant === 'secondary' && !isLight ? colors.text : colors.brand;
  const off = disabled || loading;
  return (
    <Tap
      scaleTo={0.96}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!off }}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      disabled={off}
      style={({ pressed }) => [
        styles.button,
        filled && { backgroundColor: colors.primary },
        variant === 'secondary' && { backgroundColor: isLight ? soft(colors.brand) : colors.cardRaised },
        variant === 'success' && { backgroundColor: isLight ? '#E3F4E8' : '#173324' },
        variant === 'danger' && { backgroundColor: soft(colors.danger) },
        { opacity: off ? 0.4 : pressed ? 0.9 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.buttonInner}>
          {icon && <Icon name={icon} size={16} color={fg} />}
          <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
        </View>
      )}
    </Tap>
  );
}

/** A tappable row, e.g. a setting or "needs doing". */
export function RowButton({
  title, subtitle, onPress, icon, right, testID, highlight,
}: {
  title: string;
  subtitle?: string;
  onPress: () => void;
  icon?: IconName;
  right?: React.ReactNode;
  testID?: string;
  /** Small white dot: something needs you. */
  highlight?: boolean;
}) {
  return (
    <Tap
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={title}
      testID={testID}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.cardRaised }]}
    >
      {icon && <Icon name={icon} size={19} color={colors.text} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={type.small}>{subtitle}</Text> : null}
      </View>
      {highlight && <View style={styles.dot} />}
      {right}
      <Icon name="chevron-forward" size={18} color={colors.muted} />
    </Tap>
  );
}

/** Rows grouped in one block with hairlines between them (the "list" look). */
export function ListGroup({ children }: { children: React.ReactNode }) {
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.group}>
      {items.map((c, i) => (
        <View key={i} style={i > 0 ? styles.groupLine : undefined}>{c}</View>
      ))}
    </View>
  );
}

/** One row inside a ListGroup. */
export function ListRow({
  title, subtitle, onPress, icon, right, accessibilityLabel, danger, chevron = true,
}: {
  title: string;
  /** Red, for things like "Delete my account". */
  danger?: boolean;
  /** Show the › on tappable rows (off for actions that don't open a page). */
  chevron?: boolean;
  subtitle?: string;
  onPress?: () => void;
  icon?: IconName;
  right?: React.ReactNode;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel ?? title}
      disabled={!onPress}
      onPress={() => {
        haptics.tap();
        onPress?.();
      }}
      style={({ pressed }) => [styles.listRow, pressed && onPress && { backgroundColor: colors.cardRaised }]}
    >
      {icon && <Icon name={icon} size={19} color={danger ? colors.danger : colors.muted} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.listTitle, danger && { color: colors.danger }]} numberOfLines={2}>{title}</Text>
        {subtitle ? <Text style={type.small} numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      {right}
      {onPress && chevron && <Icon name="chevron-forward" size={18} color={colors.faint} />}
    </Pressable>
  );
}

/** Big bold number, e.g. a score or price. */
export function BigNumber({ value, size = 56, color = colors.text }: { value: string | number; size?: number; color?: string }) {
  return (
    <Text style={[type.number, { fontSize: size, lineHeight: size * 1.1, color, letterSpacing: -size / 28 }]} accessibilityLabel={String(value)}>
      {value}
    </Text>
  );
}

export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.muted} {...props} style={[styles.input, props.style]} />;
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Tap
      scaleTo={0.94}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={[styles.chip, selected && { backgroundColor: colors.primary, borderColor: colors.primary }]}
    >
      <Text style={[styles.chipText, selected && { color: colors.inverse }]}>{label}</Text>
    </Tap>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.chipRow}>{children}</View>;
}

/** Red error text. With `settings`, also shows "Open Settings" (for a switched-off permission like the camera). */
export function ErrorText({ children, settings }: { children: React.ReactNode; settings?: boolean }) {
  if (!children) return null;
  return (
    <View>
      <Text style={styles.error}>{children}</Text>
      {settings && <Button title="Open Settings" variant="ghost" onPress={() => { Linking.openSettings().catch(() => {}); }} />}
    </View>
  );
}

export function Empty({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <View style={styles.empty}>
      <Icon name={icon} size={28} color={colors.muted} />
      <Text style={[type.small, { textAlign: 'center' }]}>{children}</Text>
    </View>
  );
}

/** Fades its contents in when they first appear, so pages arrive smoothly instead of popping in. */
export function FadeIn({ children, duration = 220 }: { children: React.ReactNode; duration?: number }) {
  const [a] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [a, duration]);
  return (
    <Animated.View style={{ flex: 1, opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

/**
 * While things load: the Rotawise logo gently pulsing with a soft purple
 * ring, "ROTAWISE" and a short line. Waits a moment before showing, so very
 * quick loads don't flash it.
 */
export function Loading({ message = 'Getting your house…' }: { message?: string }) {
  const [pulse] = useState(() => new Animated.Value(0));
  const [show] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(show, { toValue: 1, duration: 250, delay: 150, useNativeDriver: true }).start();
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse, show]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }} accessibilityLabel="Loading">
      <Animated.View style={{ alignItems: 'center', gap: 16, opacity: show }}>
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View
            style={{
              position: 'absolute', width: 120, height: 120, borderRadius: 34, borderCurve: 'continuous' as const, backgroundColor: colors.brand,
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.25] }),
              transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.08] }) }],
            }}
          />
          <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] }}>
            <Logo size={84} />
          </Animated.View>
        </View>
        <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.text }}>ROTAWISE</Text>
        <Text style={{ fontSize: 14, color: colors.muted }}>{message}</Text>
      </Animated.View>
    </View>
  );
}

/** Purple square with a white house-and-tick symbol (same as the app icon). The only big bit of colour. */
export function Logo({ size = 40 }: { size?: number }) {
  return <Image source={require('../../assets/logo.png')} style={{ width: size, height: size }} accessibilityLabel="Rotawise" />;
}

/** Yes/no question that works on phones and in a web browser. */
export function confirm(title: string, message: string, okLabel: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: okLabel, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export function notify(title: string, message: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n\n${message}`);
  else Alert.alert(title, message);
}

export function timeAgo(ms: number): string {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  screen: { flex: 1 },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 560 },
  screenInner: { paddingHorizontal: 16, paddingTop: space.md, gap: 12, paddingBottom: 160 },
  card: { backgroundColor: colors.card, borderRadius: 18, borderCurve: 'continuous' as const, padding: space.md, gap: space.sm },
  button: {
    borderRadius: 999, borderCurve: 'continuous' as const, paddingVertical: 15, paddingHorizontal: space.lg, alignItems: 'center',
  },
  buttonInner: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  buttonText: { fontSize: 16, fontWeight: '600', letterSpacing: -0.2 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: radius, borderCurve: 'continuous' as const,
    paddingVertical: 16, paddingHorizontal: space.md, backgroundColor: colors.card,
  },
  rowTitle: { fontSize: 16, fontWeight: '600', color: colors.text, letterSpacing: -0.2 },
  dot: { width: 7, height: 7, borderRadius: 4, borderCurve: 'continuous' as const, backgroundColor: colors.text },
  group: { backgroundColor: colors.card, borderRadius: radius, borderCurve: 'continuous' as const, overflow: 'hidden' },
  groupLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 15, paddingHorizontal: space.md },
  listTitle: { fontSize: 16, color: colors.text, letterSpacing: -0.2 },
  input: {
    backgroundColor: colors.card, borderRadius: radius, borderCurve: 'continuous' as const, borderWidth: 1, borderColor: colors.line,
    paddingHorizontal: space.md, paddingVertical: 14, fontSize: 16, color: colors.text,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderCurve: 'continuous' as const, borderWidth: 1,
    borderColor: colors.line, backgroundColor: 'transparent',
  },
  chipText: { fontSize: 14, color: colors.text, fontWeight: '500' },
  error: { color: colors.danger, fontSize: 14 },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.lg },
}));

/**
 * On/off toggle: grey with the dot on the left when off, your colour with
 * the dot on the right when on. Slides over with a gentle spring, like Apple's.
 */
export function Toggle({ value, onValueChange, accessibilityLabel, disabled }: {
  value: boolean;
  onValueChange: (v: boolean) => void;
  accessibilityLabel?: string;
  disabled?: boolean;
}) {
  const [x] = useState(() => new Animated.Value(value ? 1 : 0));
  useEffect(() => {
    Animated.spring(x, { toValue: value ? 1 : 0, useNativeDriver: true, damping: 18, stiffness: 320, mass: 0.7 }).start();
  }, [value, x]);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => { haptics.select(); onValueChange(!value); }}
      style={[toggleStyles.track, { backgroundColor: value ? colors.you : colors.line }, disabled && { opacity: 0.4 }]}
    >
      <Animated.View style={[toggleStyles.thumb, { transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] }]} />
    </Pressable>
  );
}

const toggleStyles = themed(() => StyleSheet.create({
  track: { width: 48, height: 28, borderRadius: 14, borderCurve: 'continuous' as const, padding: 3, justifyContent: 'center' },
  thumb: { width: 22, height: 22, borderRadius: 11, borderCurve: 'continuous' as const, backgroundColor: '#FFFFFF' },
}));
