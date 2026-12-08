// Light Home identity strip: avatar, name, streak, decks created. Values come from the local profile row.

import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { memo, useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { Profile } from '@/db/profile';
import { useAppStyles, usePalette, type AppStyles } from '@/ui/theme';

type HomeProfileProps = {
  profile: Profile;
  deckCount: number;
  styles?: AppStyles;
  onPress?: () => void;
};

function initialFor(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed[0]!.toUpperCase() : '?';
}

export const HomeProfile = memo(function HomeProfile({
  profile,
  deckCount,
  styles: stylesProp,
  onPress,
}: HomeProfileProps) {
  const themeStyles = useAppStyles();
  const styles = stylesProp ?? themeStyles;
  const palette = usePalette();
  const streakLabel =
    profile.streakDays == null ? 'Streak soon' : `${profile.streakDays}-day streak`;
  const decksLabel = `${deckCount} ${deckCount === 1 ? 'deck' : 'decks'}`;
  const initial = useMemo(() => initialFor(profile.name), [profile.name]);

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={onPress} style={styles.homeProfile}>
      <View style={styles.homeAvatar}>
        {profile.avatarUri ? (
          <Image source={{ uri: profile.avatarUri }} style={styles.homeAvatarImage} contentFit="cover" />
        ) : (
          <Text style={styles.homeAvatarText}>{initial}</Text>
        )}
      </View>
      <View style={styles.homeProfileCopy}>
        <View style={styles.homeProfileTopRow}>
          <Text style={styles.homeProfileName} numberOfLines={1}>
            {profile.name}
          </Text>
          <View style={styles.homeStreak}>
            <SymbolView
              name={'flame.fill' as 'plus'}
              size={12}
              tintColor={palette.tabActive}
              fallback={<Text style={styles.homeStreakText}>*</Text>}
            />
            <Text style={styles.homeStreakText}>{streakLabel}</Text>
          </View>
        </View>
        <Text style={styles.homeDecksMeta}>{decksLabel}</Text>
      </View>
    </Pressable>
  );
});
