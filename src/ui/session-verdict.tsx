import { Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { SymbolView } from 'expo-symbols';

import { CelebrateBurst } from '@/ui/celebrate-burst';
import { usePalette, type AppStyles } from '@/ui/theme';

type VerdictKind = 'idle' | 'right' | 'wrong' | 'note';

export function SessionVerdict({
  kind,
  text,
  styles,
  noteShakeX,
  verdictPopScale,
  showBurst,
  placement = 'inline',
}: {
  kind: VerdictKind;
  text: string;
  styles: AppStyles;
  noteShakeX: SharedValue<number>;
  verdictPopScale: SharedValue<number>;
  showBurst: boolean;
  /** `top` pins the scored banner in the upper card so the keyboard does not cover it. */
  placement?: 'top' | 'inline';
}) {
  const palette = usePalette();
  const hero = placement === 'top' && (kind === 'right' || kind === 'wrong');

  const noteStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: noteShakeX.value }],
  }));

  const popStyle = useAnimatedStyle(() => ({
    transform: [{ scale: verdictPopScale.value }],
  }));

  if (!text) {
    return null;
  }

  if (kind === 'note') {
    return (
      <Animated.View style={[placement === 'top' ? styles.sessionVerdictTopSlot : undefined, noteStyle]}>
        <Text style={[styles.meta, styles.sessionNoteBanner]}>{text}</Text>
      </Animated.View>
    );
  }

  if (kind === 'right') {
    const row = (
      <View style={[hero ? styles.sessionVerdictHero : styles.sessionVerdictRow, styles.sessionVerdictRowGood]}>
        <CelebrateBurst active={showBurst} colors={[palette.good, palette.tabActive]} />
        <SymbolView
          name="checkmark.circle.fill"
          size={hero ? 36 : 28}
          tintColor={palette.good}
          fallback={<Text style={[styles.sessionVerdictCheck, { color: palette.good, fontSize: hero ? 32 : 24 }]}>✓</Text>}
        />
        <Text style={[hero ? styles.sessionVerdictHeroTitle : styles.feedbackGood, styles.sessionVerdictHeroLabel]}>
          Correct
        </Text>
      </View>
    );
    return (
      <Animated.View style={[styles.sessionVerdictTopSlot, popStyle]}>
        {row}
      </Animated.View>
    );
  }

  if (kind === 'wrong') {
    const row = (
      <View style={[hero ? styles.sessionVerdictHero : styles.sessionVerdictRow, styles.sessionVerdictRowBad]}>
        <SymbolView
          name="xmark.circle.fill"
          size={hero ? 36 : 28}
          tintColor={palette.danger}
          fallback={<Text style={[styles.sessionVerdictCheck, { color: palette.danger, fontSize: hero ? 32 : 24 }]}>×</Text>}
        />
        <Text style={[hero ? styles.sessionVerdictHeroWrong : styles.feedbackBad, styles.sessionVerdictHeroLabel, { flex: 1 }]}>
          {text}
        </Text>
      </View>
    );
    return (
      <Animated.View style={[styles.sessionVerdictTopSlot, popStyle]}>
        {row}
      </Animated.View>
    );
  }

  return null;
}