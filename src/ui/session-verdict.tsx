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
  /** `overlay` floats on the card without shifting layout. */
  placement?: 'top' | 'inline' | 'overlay';
}) {
  const palette = usePalette();
  const overlay = placement === 'overlay';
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

  const rowExtra = overlay ? styles.sessionVerdictOverlayRow : undefined;
  const wrapStyle = overlay ? undefined : placement === 'top' ? styles.sessionVerdictTopSlot : undefined;

  if (kind === 'note') {
    return (
      <Animated.View style={[wrapStyle, noteStyle]}>
        <Text style={[styles.meta, styles.sessionNoteBanner]}>{text}</Text>
      </Animated.View>
    );
  }

  if (kind === 'right') {
    const row = (
      <View
        style={[
          overlay || !hero ? styles.sessionVerdictRow : styles.sessionVerdictHero,
          rowExtra,
          styles.sessionVerdictRowGood,
        ]}
      >
        <CelebrateBurst active={showBurst} colors={[palette.good, palette.tabActive]} />
        <SymbolView
          name="checkmark.circle.fill"
          size={overlay ? 26 : hero ? 36 : 28}
          tintColor={palette.good}
          fallback={
            <Text style={[styles.sessionVerdictCheck, { color: palette.good, fontSize: overlay ? 22 : hero ? 32 : 24 }]}>
              ✓
            </Text>
          }
        />
        <Text
          style={[
            hero && !overlay ? styles.sessionVerdictHeroTitle : styles.feedbackGood,
            styles.sessionVerdictHeroLabel,
          ]}
        >
          Correct
        </Text>
      </View>
    );
    return (
      <Animated.View style={[wrapStyle, popStyle]}>
        {row}
      </Animated.View>
    );
  }

  if (kind === 'wrong') {
    const row = (
      <View
        style={[
          overlay || !hero ? styles.sessionVerdictRow : styles.sessionVerdictHero,
          rowExtra,
          styles.sessionVerdictRowBad,
        ]}
      >
        <SymbolView
          name="xmark.circle.fill"
          size={overlay ? 26 : hero ? 36 : 28}
          tintColor={palette.danger}
          fallback={
            <Text style={[styles.sessionVerdictCheck, { color: palette.danger, fontSize: overlay ? 22 : hero ? 32 : 24 }]}>
              ×
            </Text>
          }
        />
        <Text
          numberOfLines={overlay ? 2 : undefined}
          style={[
            hero && !overlay ? styles.sessionVerdictHeroWrong : styles.feedbackBad,
            styles.sessionVerdictHeroLabel,
            { flex: 1 },
          ]}
        >
          {text}
        </Text>
      </View>
    );
    return (
      <Animated.View style={[wrapStyle, popStyle]}>
        {row}
      </Animated.View>
    );
  }

  return null;
}