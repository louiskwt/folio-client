// Settings: catalog account, local profile (name + avatar), seed remix entry.

import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { loadAccount, loginAccount, logoutAccount, registerAccount, type Account } from '@/api/account';
import { discoveryConfigured } from '@/api/discovery';
import { persistAvatarImage } from '@/db/avatar';
import { getProfile, updateProfileAvatar, updateProfileName, type Profile } from '@/db/profile';
import { Button } from '@/ui/button';
import { useAppStyles, usePalette } from '@/ui/theme';

function initialFor(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed[0]!.toUpperCase() : '?';
}

export default function SettingsScreen() {
  const styles = useAppStyles();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<Profile>(() => getProfile());
  const [nameDraft, setNameDraft] = useState(profile.name);
  const [account, setAccount] = useState<Account | null>(null);
  const [accountMode, setAccountMode] = useState<'sign-in' | 'create'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accountName, setAccountName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    const next = getProfile();
    setProfile(next);
    setNameDraft(next.name);
    loadAccount()
      .then(setAccount)
      .catch(() => setAccount(null));
  }, []);

  useFocusEffect(refresh);

  const saveName = useCallback(() => {
    setProfile(updateProfileName(nameDraft));
  }, [nameDraft]);

  const pickAvatar = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Photos needed', 'Allow photo access to set a profile picture.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (result.canceled || !result.assets[0]?.uri) return;
    try {
      const uri = await persistAvatarImage(result.assets[0].uri);
      setProfile(updateProfileAvatar(uri));
    } catch {
      Alert.alert('Could not save photo', 'Try another image.');
    }
  }, []);

  const clearAvatar = useCallback(() => {
    setProfile(updateProfileAvatar(null));
  }, []);

  const openSeeds = useCallback(() => {
    router.push('/seeds');
  }, []);

  const showSignIn = useCallback(() => {
    setAccountMode('sign-in');
    setAccountError(null);
  }, []);

  const showCreate = useCallback(() => {
    setAccountMode('create');
    setAccountError(null);
  }, []);

  const onRegister = useCallback(() => {
    if (!discoveryConfigured()) {
      setAccountError('Set the discovery server before creating an account.');
      return;
    }
    setBusy(true);
    setAccountError(null);
    registerAccount({ email, password, name: accountName, inviteCode })
      .then((next) => {
        setAccount(next);
        setPassword('');
        setInviteCode('');
      })
      .catch((error: unknown) => {
        setAccountError(error instanceof Error ? error.message : 'Could not create the account.');
      })
      .finally(() => setBusy(false));
  }, [accountName, email, inviteCode, password]);

  const onLogin = useCallback(() => {
    if (!discoveryConfigured()) {
      setAccountError('Set the discovery server before signing in.');
      return;
    }
    setBusy(true);
    setAccountError(null);
    loginAccount({ email, password })
      .then((next) => {
        setAccount(next);
        setPassword('');
      })
      .catch((error: unknown) => {
        setAccountError(error instanceof Error ? error.message : 'Could not sign in.');
      })
      .finally(() => setBusy(false));
  }, [email, password]);

  const onLogout = useCallback(() => {
    setBusy(true);
    setAccountError(null);
    logoutAccount()
      .then(() => setAccount(null))
      .catch((error: unknown) => {
        setAccountError(error instanceof Error ? error.message : 'Could not sign out.');
      })
      .finally(() => setBusy(false));
  }, []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={[styles.homeHeader, { justifyContent: 'flex-start' }]}>
        <Text style={styles.brandTitle}>Settings</Text>
      </View>
      <ScrollView
        contentContainerStyle={[styles.listContent, styles.stack, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.label}>Account</Text>
        {account ? (
          <>
            <Text style={styles.body}>{account.email}</Text>
            <Button label="Sign out" onPress={onLogout} disabled={busy} styles={styles} />
          </>
        ) : accountMode === 'sign-in' ? (
          <>
            <Text style={styles.meta}>Sign in to publish and search public decks.</Text>
            <TextInput
              accessibilityLabel="Email"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor={palette.secondary}
              style={styles.input}
              value={email}
            />
            <TextInput
              accessibilityLabel="Password"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={palette.secondary}
              secureTextEntry
              style={styles.input}
              value={password}
            />
            <Button label="Sign in" onPress={onLogin} disabled={busy} kind="primary" styles={styles} />
            <Pressable accessibilityRole="button" onPress={showCreate}>
              <Text style={styles.meta}>Create account</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.meta}>Create an account with the invite code.</Text>
            <TextInput
              accessibilityLabel="Email"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor={palette.secondary}
              style={styles.input}
              value={email}
            />
            <TextInput
              accessibilityLabel="Password"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={palette.secondary}
              secureTextEntry
              style={styles.input}
              value={password}
            />
            <TextInput
              accessibilityLabel="Account name"
              autoCapitalize="words"
              onChangeText={setAccountName}
              placeholder="Name"
              placeholderTextColor={palette.secondary}
              style={styles.input}
              value={accountName}
            />
            <TextInput
              accessibilityLabel="Invite code"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setInviteCode}
              placeholder="Invite code"
              placeholderTextColor={palette.secondary}
              secureTextEntry
              style={styles.input}
              value={inviteCode}
            />
            <Button label="Create account" onPress={onRegister} disabled={busy} kind="primary" styles={styles} />
            <Pressable accessibilityRole="button" onPress={showSignIn}>
              <Text style={styles.meta}>Sign in</Text>
            </Pressable>
          </>
        )}
        {accountError ? <Text style={styles.meta}>{accountError}</Text> : null}
        <Text style={styles.label}>Profile</Text>
        <View style={styles.settingsProfileRow}>
          <Pressable
            accessibilityLabel="Change profile photo"
            accessibilityRole="button"
            onPress={pickAvatar}
            style={styles.settingsAvatar}
          >
            {profile.avatarUri ? (
              <Image
                source={{ uri: profile.avatarUri }}
                style={styles.homeAvatarImage}
                contentFit="cover"
              />
            ) : (
              <Text style={styles.homeAvatarText}>{initialFor(nameDraft || profile.name)}</Text>
            )}
          </Pressable>
          <View style={{ flex: 1, gap: 8 }}>
            <Button label="Change photo" onPress={pickAvatar} styles={styles} />
            {profile.avatarUri ? (
              <Button label="Remove photo" onPress={clearAvatar} styles={styles} />
            ) : null}
          </View>
        </View>
        <Text style={styles.label}>Name</Text>
        <TextInput
          accessibilityLabel="Profile name"
          value={nameDraft}
          onChangeText={setNameDraft}
          onEndEditing={saveName}
          onSubmitEditing={saveName}
          style={styles.input}
          placeholder="Your name"
          placeholderTextColor={palette.secondary}
          autoCapitalize="words"
        />
        <Text style={styles.body}>
          Folio keeps decks on this phone. Studying and export do not use the network. Appearance follows the system
          light or dark setting.
        </Text>
        <Text style={styles.meta}>
          {discoveryConfigured()
            ? account
              ? 'This account can publish and search public decks. Studying and export stay on this phone.'
              : 'Sign in to publish and search public decks. Studying and export stay on this phone.'
            : 'Public discovery is coming; marking a deck public still stores it only locally.'}
        </Text>
        <Button label="Remix a seed" onPress={openSeeds} styles={styles} />
      </ScrollView>
    </View>
  );
}
