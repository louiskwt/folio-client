// Settings: local name and avatar, plus a quiet PWA install note.

import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { persistAvatarImage } from '@/db/avatar';
import { getProfile, updateProfileAvatar, updateProfileName, type Profile } from '@/db/profile';
import { Button } from '@/ui/button';
import { InstallFolio } from '@/ui/install-folio';
import { useAppStyles, usePalette } from '@/ui/theme';
import { isIosWeb, isStandaloneDisplay } from '@/web/pwa';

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
  const web = Platform.OS === 'web';
  const installed = web && isStandaloneDisplay();
  const iosWeb = web && isIosWeb();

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

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.homeHeader}>
        <Text style={styles.brandTitle}>Settings</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Library" onPress={() => router.push('/')}>
          <Text style={styles.meta}>Library</Text>
        </Pressable>
      </View>
      <ScrollView
        contentContainerStyle={[styles.listContent, styles.stack, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.label}>Profile</Text>
        <View style={styles.settingsProfileRow}>
          <Pressable
            accessibilityLabel="Change profile photo"
            accessibilityRole="button"
            onPress={pickAvatar}
            style={styles.settingsAvatar}
          >
            {profile.avatarUri ? (
              <Image source={{ uri: profile.avatarUri }} style={styles.homeAvatarImage} contentFit="cover" />
            ) : (
              <Text style={styles.homeAvatarText}>{initialFor(nameDraft || profile.name)}</Text>
            )}
          </Pressable>
          <View style={{ flex: 1, gap: 8 }}>
            <Button label="Change photo" onPress={pickAvatar} styles={styles} />
            {profile.avatarUri ? <Button label="Remove photo" onPress={clearAvatar} styles={styles} /> : null}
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
          Folio keeps decks on this device. Studying and export do not use the network. Appearance follows the system
          light or dark setting.
        </Text>
        {web && iosWeb && !installed ? <InstallFolio styles={styles} ios /> : null}
        {web && !iosWeb && !installed ? <InstallFolio styles={styles} ios={false} /> : null}
      </ScrollView>
    </View>
  );
}
