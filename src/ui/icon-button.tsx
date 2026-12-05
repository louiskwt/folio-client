import { SymbolView } from 'expo-symbols';
import { memo, useCallback } from 'react';
import { Pressable, Text, type StyleProp, type ViewStyle } from 'react-native';

import { useAppStyles, usePalette, type AppStyles } from './theme';

type IconButtonProps = {
  accessibilityLabel: string;
  onPress: () => void;
  /** SF Symbol name on iOS; falls back to `fallback` text elsewhere. */
  symbol: string;
  fallback: string;
  styles?: AppStyles;
  style?: StyleProp<ViewStyle>;
};

export const IconButton = memo(function IconButton({
  accessibilityLabel,
  onPress,
  symbol,
  fallback,
  styles: stylesProp,
  style,
}: IconButtonProps) {
  const themeStyles = useAppStyles();
  const styles = stylesProp ?? themeStyles;
  const palette = usePalette();

  const handlePress = useCallback(() => {
    onPress();
  }, [onPress]);

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={handlePress}
      style={({ pressed }) => [styles.iconButton, pressed ? styles.iconButtonPressed : undefined, style]}
    >
      <SymbolView
        name={symbol as 'plus'}
        size={18}
        tintColor={palette.text}
        fallback={<Text style={{ color: palette.text, fontSize: 20, lineHeight: 22 }}>{fallback}</Text>}
      />
    </Pressable>
  );
});
