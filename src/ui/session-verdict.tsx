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
  showBurst,
}: {
  kind: VerdictKind;
  text: string;
  styles: AppStyles;
  noteShakeX: SharedValue<number>;
  showBurst: boolean;
}) {
  const palette = usePalette();

  const noteStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: noteShakeX.value }],
  }));

  if (!text) {
    return null;
  }

  if (kind === 'note') {
    return (
      <Animated.View style={noteStyle}>
        <Text style={[styles.meta, styles.sessionFeedback]}>{text}</Text>
      </Animated.View>
    );
  }

  if (kind === 'right') {
    return (
      <View style={[styles.sessionVerdictRow, styles.sessionVerdictRowGood]}>
        <CelebrateBurst active={showBurst} colors={[palette.good, palette.tabActive]} />
        <SymbolView
          name="checkmark.circle.fill"
          size={22}
          tintColor={palette.good}
          fallback={<Text style={[styles.sessionVerdictCheck, { color: palette.good }]}>✓</Text>}
        />
        <Text style={[styles.feedbackGood, styles.sessionFeedback, { marginTop: 0 }]}>Correct</Text>
      </View>
    );
  }

  if (kind === 'wrong') {
    return (
      <View style={[styles.sessionVerdictRow, styles.sessionVerdictRowBad]}>
        <SymbolView
          name="xmark.circle.fill"
          size={22}
          tintColor={palette.danger}
          fallback={<Text style={[styles.sessionVerdictCheck, { color: palette.danger }]}>×</Text>}
        />
        <Text style={[styles.feedbackBad, styles.sessionFeedback, { marginTop: 0, flex: 1 }]}>{text}</Text>
      </View>
    );
  }

  return null;
}