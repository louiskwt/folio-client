// Settings: local profile (name + avatar), offline note, seed remix entry.

import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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

  const refresh = useCallback(() => {
    const next = getProfile();
    setProfile(next);
    setNameDraft(next.name);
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

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={[styles.homeHeader, { justifyContent: 'flex-start' }]}>
        <Text style={styles.brandTitle}>Settings</Text>
      </View>
      <View style={[styles.listContent, styles.stack]}>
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
          Public discovery is coming; marking a deck public still stores it only locally.
        </Text>
        <Button label="Remix a seed" onPress={openSeeds} styles={styles} />
      </View>
    </View>
  );
}
