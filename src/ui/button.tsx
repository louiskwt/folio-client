// Styles come in as a prop so this stays a plain component and list rows can memoize around it.

import { memo, useCallback } from 'react';
import { Pressable, Text } from 'react-native';

import type { AppStyles } from './theme';

type ButtonKind = 'primary' | 'secondary' | 'danger';

type ButtonProps = {
  label: string;
  onPress: () => void;
  styles: AppStyles;
  kind?: ButtonKind;
  disabled?: boolean;
};

export const Button = memo(function Button({
  label,
  onPress,
  styles,
  kind = 'secondary',
  disabled = false,
}: ButtonProps) {
  const handlePress = useCallback(() => {
    if (!disabled) {
      onPress();
    }
  }, [disabled, onPress]);

  const buttonStyle =
    kind === 'primary' ? styles.primaryButton : kind === 'danger' ? styles.dangerButton : styles.secondaryButton;
  const pressedStyle =
    kind === 'primary' ? styles.primaryPressed : kind === 'danger' ? styles.dangerPressed : styles.secondaryPressed;
  const textStyle =
    kind === 'primary'
      ? styles.primaryButtonText
      : kind === 'danger'
        ? styles.dangerButtonText
        : styles.secondaryButtonText;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={handlePress}
      style={({ pressed }) => [buttonStyle, pressed && !disabled ? pressedStyle : undefined, disabled ? styles.disabled : undefined]}
    >
      <Text style={textStyle}>{label}</Text>
    </Pressable>
  );
});
