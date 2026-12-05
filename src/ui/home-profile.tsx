// Light Home identity strip: avatar, name, streak, decks created. Profile values are placeholders until Settings owns them.

import { SymbolView } from 'expo-symbols';
import { memo } from 'react';
import { Text, View } from 'react-native';

import { useAppStyles, usePalette, type AppStyles } from '@/ui/theme';

/** Local stand-in until a profile screen writes real values. */
export const HOME_PROFILE = {
  name: 'Ka Wing',
  initial: 'K',
  /** Null = show a quiet placeholder; wire to practice days later. */
  streakDays: 3 as number | null,
} as const;

type HomeProfileProps = {
  deckCount: number;
  styles?: AppStyles;
};

export const HomeProfile = memo(function HomeProfile({ deckCount, styles: stylesProp }: HomeProfileProps) {
  const themeStyles = useAppStyles();
  const styles = stylesProp ?? themeStyles;
  const palette = usePalette();
  const streakLabel =
    HOME_PROFILE.streakDays == null
      ? 'Streak soon'
      : `${HOME_PROFILE.streakDays}-day streak`;
  const decksLabel = `${deckCount} ${deckCount === 1 ? 'deck' : 'decks'}`;

  return (
    <View style={styles.homeProfile}>
      <View style={styles.homeAvatar}>
        <Text style={styles.homeAvatarText}>{HOME_PROFILE.initial}</Text>
      </View>
      <View style={styles.homeProfileCopy}>
        <View style={styles.homeProfileTopRow}>
          <Text style={styles.homeProfileName} numberOfLines={1}>
            {HOME_PROFILE.name}
          </Text>
          <View style={styles.homeStreak}>
            <SymbolView
              name={'flame.fill' as 'plus'}
              size={12}
              tintColor={palette.secondary}
              fallback={<Text style={styles.homeStreakText}>*</Text>}
            />
            <Text style={styles.homeStreakText}>{streakLabel}</Text>
          </View>
        </View>
        <Text style={styles.homeDecksMeta}>{decksLabel}</Text>
      </View>
    </View>
  );
});
