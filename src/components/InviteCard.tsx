import { Share, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../context/AppContext';
import { haptics } from '../lib/haptics';
import { inviteMessage } from '../lib/invite';
import { Button, Card } from './ui';
import { Tap } from './Tap';
import { colors, fonts, themed, type } from './theme';

/** How housemates get in: the house code and a Share button. `compact` is a one-line row for houses that already have company. */
export function InviteCard({ compact }: { compact?: boolean }) {
  const { house } = useApp();
  if (!house) return null;

  const share = () => {
    haptics.tap();
    Share.share({ message: inviteMessage(house.name, house.code) }).catch(() => {});
  };
  const spelled = house.code.split('').join(' ');

  if (compact) {
    return (
      <View style={styles.codeRow}>
        <Text style={styles.codeLabel}>
          House code <Text style={styles.codeSmall} selectable>{house.code}</Text> ·
        </Text>
        <Tap scaleTo={0.94} onPress={share} accessibilityRole="button" accessibilityLabel="Invite housemates" hitSlop={8}>
          <Text style={styles.link}>Invite</Text>
        </Tap>
      </View>
    );
  }

  return (
    <Card>
      <Text style={type.heading}>Get your housemates in</Text>
      <Text style={type.small}>They download Rotawise and enter:</Text>
      <Text style={styles.code} selectable numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`House code ${spelled}`}>
        {house.code}
      </Text>
      <Button title="Invite housemates" icon="share-outline" onPress={share} />
    </Card>
  );
}

const styles = themed(() => StyleSheet.create({
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  codeLabel: { fontSize: 14, fontWeight: '500', color: colors.muted },
  codeSmall: { fontFamily: fonts.mono, letterSpacing: 2, color: colors.text },
  link: { fontSize: 15, color: colors.brand },
  code: { fontFamily: fonts.display, fontSize: 44, letterSpacing: 6, color: colors.text, textAlign: 'center' },
}));
