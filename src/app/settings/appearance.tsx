import { Pressable, StyleSheet, Text, View } from 'react-native';
import { saveAppearance, type AppearancePref } from '../../lib/appearance';
import { haptics } from '../../lib/haptics';
import { Icon, Screen } from '../../components/ui';
import { appearance, colors, setAppearance, themed } from '../../components/theme';

type IconName = React.ComponentProps<typeof Icon>['name'];

const OPTIONS: { pref: AppearancePref; title: string; sub: string; icon: IconName; bg: string; card: string; ink: string }[] = [
  { pref: 'dark', title: 'Dark', sub: '', icon: 'moon-outline', bg: '#000000', card: '#16121C', ink: '#F1EDF7' },
  { pref: 'light', title: 'Light', sub: '', icon: 'sunny-outline', bg: '#F2F0F6', card: '#FFFFFF', ink: '#1B1726' },
  { pref: 'system', title: 'Match my phone', sub: '', icon: 'phone-portrait-outline', bg: '#7A7A7A', card: '#BDBDBD', ink: '#141414' },
];

/** Settings → Appearance: Dark, Light, or match the phone. Restarts the app for a moment to repaint. */
export default function AppearanceScreen() {
  return (
    <Screen edges={['left', 'right']}>
      <View style={styles.card}>
        {OPTIONS.map((o, i) => {
          const on = appearance === o.pref;
          return (
            <Pressable
              key={o.pref}
              accessibilityRole="radio"
              accessibilityLabel={o.title}
              accessibilityState={{ selected: on }}
              disabled={on}
              onPress={() => { haptics.select(); saveAppearance(o.pref); setAppearance(o.pref); }}
              style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && { backgroundColor: colors.cardRaised }]}
            >
              <View style={[styles.preview, { backgroundColor: o.bg }]}>
                <View style={[styles.previewCard, { backgroundColor: o.card }]} />
                <View style={[styles.previewLine, { backgroundColor: o.ink }]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{o.title}</Text>
              </View>
              {on ? <Icon name="checkmark" size={22} color={colors.you} /> : <Icon name={o.icon} size={20} color={colors.muted} />}
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 18, borderCurve: 'continuous' as const, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  preview: { width: 46, height: 58, borderRadius: 10, borderCurve: 'continuous' as const, padding: 6, gap: 5, borderWidth: 1, borderColor: colors.line },
  previewCard: { height: 22, borderRadius: 5, borderCurve: 'continuous' },
  previewLine: { height: 4, width: 22, borderRadius: 2, borderCurve: 'continuous' },
  title: { fontSize: 17, fontWeight: '600', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, marginTop: 2 },
}));
