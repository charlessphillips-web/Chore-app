import { Text } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useApp } from '../../context/AppContext';
import { useHomeTiles } from '../../components/useHomeTiles';
import { ChoreTiles } from '../../components/ChoreTiles';
import { roomCard, roomFromSlug } from '../../lib/roomCards';
import { Loading, Screen, Subtitle, Title } from '../../components/ui';
import { type } from '../../components/theme';

/** One room from Home (Kitchen, Living room, …): its chore tiles, the same as they used to be on Home. */
export default function RoomScreen() {
  const { room: slug } = useLocalSearchParams<{ room: string }>();
  const { user, house } = useApp();
  const { rooms } = useHomeTiles();
  if (!user || !house) return <Loading />;
  const room = roomFromSlug(slug);
  if (!room) return <Screen edges={['left', 'right']}><Title>Not found</Title></Screen>;
  const list = rooms.find((r) => r.room === room)?.list ?? [];

  return (
    <Screen edges={['left', 'right']}>
      <Stack.Screen options={{ title: '' }} />
      <Title>{room}</Title>
      {list.length > 0 ? (
        <>
          <Subtitle>{roomCard(room, list).line}</Subtitle>
          <ChoreTiles tiles={list} />
        </>
      ) : (
        <Text style={type.small}>Nothing in this room right now.</Text>
      )}
    </Screen>
  );
}
