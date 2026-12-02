import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../context/AppContext';
import { deleteAccount, isAppOwner, leaveHouse } from '../../lib/db';
import { signOutUser } from '../../lib/account';
import { Button, confirm, Icon, Label, ListGroup, ListRow, Loading, notify, Screen, Title, Toggle } from '../../components/ui';
import { Tip } from '../../components/Tip';
import { AppVersion } from '../../components/AppVersion';
import { Avatar } from '../../components/Avatar';
import { haptics } from '../../lib/haptics';
import { celebrations } from '../../components/Celebration';
import { awayLabel, currentOrNextAway } from '../../lib/away';
import { bathroomGroups } from '../../lib/chores';
import { appearance, colors, fonts, isLight, space, type } from '../../components/theme';

export default function SettingsIndex() {
  const { user, profile, house, members, isAdmin } = useApp();
  const [hapticsOn, setHapticsOn] = useState(haptics.isEnabled());
  const [partyOn, setPartyOn] = useState(celebrations.isEnabled());
  const [busy, setBusy] = useState<'leave' | 'delete' | null>(null);
  // Owner = you (the app's creator). Shows the Feedback inbox. Set up in the Firebase console.
  const [ownerOf, setOwnerOf] = useState<string | null>(null);
  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    let live = true;
    isAppOwner(uid).then((yes) => live && setOwnerOf(yes ? uid : null));
    return () => { live = false; };
  }, [uid]);
  const isOwner = !!uid && ownerOf === uid;
  if (!user || !house) return <Loading />;
  const admin = members.find((m) => m.uid === house.adminUid);

  async function leave() {
    const others = members.length > 1;
    const ok = await confirm(
      'Leave house?',
      isAdmin && others
        ? 'Your chore history here will be removed, and the person who has been in the house longest becomes admin.'
        : 'Your chore history in this house will be removed.',
      'Leave',
    );
    if (!ok) return;
    setBusy('leave');
    try {
      await leaveHouse(user!.uid, house!, members);
    } catch (e) {
      notify('Could not leave', (e as Error).message);
      setBusy(null);
    }
  }

  async function logOut() {
    if (user!.isAnonymous) {
      // No login saved yet: logging out would lose the account for good.
      const save = await confirm(
        'Save a login first',
        'You haven’t added an email and password yet, so if you log out you can’t get back into this account. Add one now?',
        'Add login',
      );
      if (save) router.push('/settings/account');
      return;
    }
    if (!(await confirm('Log out?', `You can log back in any time with ${user!.email}.`, 'Log out'))) return;
    try {
      await signOutUser();
      router.replace('/');
    } catch (e) {
      notify('Could not log out', (e as Error).message);
    }
  }

  async function del() {
    const ok = await confirm(
      'Delete your account?',
      'This permanently deletes your details and removes you from your house. It cannot be undone.',
      'Delete',
    );
    if (!ok) return;
    setBusy('delete');
    try {
      await deleteAccount(user!.uid, house, members);
    } catch (e) {
      notify('Could not delete account', (e as Error).message);
      setBusy(null);
    }
  }

  const myAvatar = members.find((m) => m.uid === user.uid)?.avatar ?? null;
  const myTrip = currentOrNextAway(members.find((m) => m.uid === user.uid)?.aways, new Date().getTime());

  return (
    <Screen>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to Home" hitSlop={10}
        onPress={() => { haptics.tap(); if (router.canGoBack()) router.back(); else router.replace('/home'); }}
        style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' }, pressed && { opacity: 0.6 }]}>
        <Icon name="chevron-back" size={22} color={colors.brand} />
        <Text style={{ color: colors.brand, fontSize: 16, fontWeight: '600' }}>Home</Text>
      </Pressable>
      <Title>Settings</Title>
      {!myAvatar && <Tip id="settings">Add a profile picture so your housemates know it&apos;s you. Tap your name below.</Tip>}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Profile picture"
        onPress={() => {
          haptics.tap();
          router.push('/settings/avatar');
        }}
        style={styles.me}
      >
        <Avatar avatar={myAvatar} name={profile?.username ?? '?'} size={64} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={type.heading}>{profile?.username}</Text>
          <Text style={type.small}>{myAvatar ? 'Change your picture' : 'Add a photo or character'}</Text>
        </View>
        <Icon name="chevron-forward" size={18} color={colors.muted} />
      </Pressable>

      {isOwner && (
        <>
          <Label>App owner</Label>
          <ListGroup>
            <ListRow icon="stats-chart-outline" title="Dashboard" subtitle="Users, houses, activity, demographics" onPress={() => router.push('/settings/dashboard')} />
            <ListRow icon="mail-outline" title="Feedback inbox" subtitle="Bug reports and suggestions" onPress={() => router.push('/settings/inbox')} />
          </ListGroup>
        </>
      )}

      <Label>You</Label>
      <ListGroup>
        <ListRow icon="person-outline" title="Personal details" subtitle="Username, date of birth, university" onPress={() => router.push('/settings/personal')} />
        <ListRow
          icon={user.isAnonymous ? 'key-outline' : 'checkmark-circle-outline'}
          title="Your login"
          subtitle={user.isAnonymous ? 'Not saved: add an email so you can sign in on another phone' : user.email ?? 'Saved'}
          right={user.isAnonymous ? <View style={styles.dot} /> : undefined}
          onPress={() => router.push('/settings/account')}
        />
        <ListRow
          icon={isLight ? 'sunny-outline' : 'moon-outline'}
          title="Appearance"
          subtitle={appearance === 'system' ? 'Match my phone' : isLight ? 'Light' : 'Dark'}
          onPress={() => router.push('/settings/appearance')}
        />
        <ListRow
          icon="apps-outline"
          title="App icon"
          subtitle="Pick the icon on your home screen"
          onPress={() => router.push('/settings/app-icon')}
        />
        <ListRow
          icon="color-palette-outline"
          title="Your colour"
          subtitle="Your bar, name and confetti"
          right={<View style={{ width: 18, height: 18, borderRadius: 9, borderCurve: 'continuous' as const, backgroundColor: colors.you }} />}
          onPress={() => router.push('/settings/colour')}
        />
        <ListRow
          icon="airplane-outline"
          title="I'm away"
          subtitle={myTrip ? `${myTrip.from <= new Date().getTime() ? 'Away' : 'Going away'} till ${awayLabel(myTrip)}` : 'Going home or visiting friends? Pause your chores'}
          onPress={() => router.push('/settings/away')}
        />
        {bathroomGroups(house.chores).length > 0 && (
          <ListRow icon="water-outline" title="Your bathrooms" subtitle="Which ones you use and clean" onPress={() => router.push('/settings/my-bathrooms')} />
        )}
        <ListRow icon="notifications-outline" title="Notifications" subtitle="Choose what you're told about" onPress={() => router.push('/settings/notifications')} />
        <ListRow
          icon="phone-portrait-outline"
          title="Haptics"
          subtitle="Gentle vibration when you tap (app only)"
          right={
            <Toggle value={hapticsOn} onValueChange={(v) => {
                haptics.setEnabled(v);
                setHapticsOn(v);
                haptics.select();
              }} accessibilityLabel="Haptics" />
          }
        />
        <ListRow
          icon="sparkles-outline"
          title="Celebrations"
          subtitle="Pop-up and confetti when you log a chore"
          right={
            <Toggle value={partyOn} onValueChange={(v) => {
                celebrations.setEnabled(v);
                setPartyOn(v);
                haptics.select();
              }} accessibilityLabel="Celebrations" />
          }
        />
      </ListGroup>

      {isAdmin ? (
        <>
          <Label>House admin</Label>
          <ListGroup>
            <ListRow icon="list-outline" title="Chores" subtitle="Choose and add chores" onPress={() => router.push('/settings/chores')} />
            <ListRow icon="water-outline" title="Bathrooms" subtitle={bathroomGroups(house.chores).length ? `${bathroomGroups(house.chores).length} set up · who uses which` : 'Per floor: only the people who use it get asked'} onPress={() => router.push('/settings/bathrooms')} />
            <ListRow icon="people-outline" title="Housemates" subtitle="Remove people, hand over admin" onPress={() => router.push('/settings/housemates')} />
            <ListRow icon="trash-outline" title="Bin days" subtitle={house.bins.length ? `${house.bins.length} bin${house.bins.length > 1 ? 's' : ''} set · bin night reminders` : 'Set them up for bin night reminders'} onPress={() => router.push('/settings/bins')} />
            <ListRow icon="options-outline" title="House details" subtitle="Name, leaderboard reset, wallpaper" onPress={() => router.push('/settings/house-details')} />
          </ListGroup>
        </>
      ) : (
        <Text style={type.small}>
          {admin ? `${admin.username} is the house admin` : 'Your house admin'} and manages the chores and housemates.
        </Text>
      )}

      <Label>Help</Label>
      <ListGroup>
        <ListRow icon="information-circle-outline" title="How Rotawise works" onPress={() => router.push('/how-it-works')} />
        <ListRow icon="shield-checkmark-outline" title="Privacy policy" subtitle="What we collect and why" onPress={() => router.push('/privacy')} />
        <ListRow icon="document-text-outline" title="Terms of use" subtitle="The rules for using Rotawise" onPress={() => router.push('/terms')} />
        <ListRow icon="bug-outline" title="Report a bug" subtitle="Something not working? Tell us" onPress={() => router.push({ pathname: '/settings/feedback', params: { type: 'bug' } })} />
        <ListRow icon="bulb-outline" title="Make a suggestion" subtitle="Ideas to make Rotawise better" onPress={() => router.push({ pathname: '/settings/feedback', params: { type: 'suggestion' } })} />
      </ListGroup>

      <Label>Account</Label>
      <Button title="Log out" icon="log-out-outline" variant="secondary" onPress={logOut} disabled={!!busy} />
      <Button title="Leave house" icon="exit-outline" variant="secondary" onPress={leave} loading={busy === 'leave'} disabled={!!busy} />
      <Button title="Delete my account" icon="trash-outline" variant="danger" onPress={del} loading={busy === 'delete'} disabled={!!busy} />

      <AppVersion />
      <Text selectable style={[type.small, { textAlign: 'center', fontFamily: fonts.mono, fontSize: 11 }]}>
        Account ID: {user.uid}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  me: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4, borderCurve: 'continuous' as const, backgroundColor: colors.warning },
});
