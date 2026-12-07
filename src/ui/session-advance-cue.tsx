import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { SymbolView } from 'expo-symbols';

import { runNudge, useReducedMotion } from '@/ui/motion';
import { usePalette, type AppStyles } from '@/ui/theme';

export function SessionAdvanceCue({
  visible,
  styles,
  overlay = false,
}: {
  visible: boolean;
  styles: AppStyles;
  overlay?: boolean;
}) {
  const palette = usePalette();
  const reduced = useReducedMotion();
  const nudgeX = useSharedValue(0);

  useEffect(() => {
    if (!visible) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      runNudge(nudgeX, reduced);
    });
    return () => cancelAnimationFrame(frame);
  }, [nudgeX, reduced, visible]);

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: nudgeX.value }],
  }));

  if (!visible) {
    return null;
  }

  return (
    <View
      style={[overlay ? styles.sessionAdvanceCueOverlay : styles.sessionVerdictTopSlot, styles.sessionAdvanceCue]}
      accessibilityRole="text"
    >
      <Animated.View style={chevronStyle}>
        <SymbolView
          name="chevron.left"
          size={14}
          tintColor={palette.secondary}
          fallback={<Text style={styles.sessionAdvanceCueChevron}>‹</Text>}
        />
      </Animated.View>
      <Text style={styles.sessionAdvanceCueText}>Swipe left or Next</Text>
    </View>
  );
}