// Light and dark stylesheets, built once. Screens take useAppStyles() and pass that object into Button and list rows.

import { Platform, StyleSheet, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';

type Palette = {
  background: string;
  surface: string;
  text: string;
  secondary: string;
  border: string;
  accent: string;
  accentText: string;
  danger: string;
  good: string;
};

const light: Palette = {
  background: '#f6f4ef',
  surface: '#fffdf8',
  text: '#1c1b19',
  secondary: '#5f5a52',
  border: '#e4ddd0',
  accent: '#1e4f3c',
  accentText: '#f6f4ef',
  danger: '#8d2f2f',
  good: '#1d6b43',
};

const dark: Palette = {
  background: '#141412',
  surface: '#22211d',
  text: '#f4f1ea',
  secondary: '#b7b1a6',
  border: '#3a3832',
  accent: '#8fbfa4',
  accentText: '#14241c',
  danger: '#f0a8a2',
  good: '#9dcea8',
};

function createStyles(colors: Palette) {
  const button: ViewStyle = {
    minHeight: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  };
  const buttonText: TextStyle = {
    fontSize: 16,
    fontWeight: '600',
  };
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      backgroundColor: colors.background,
    },
    headerTint: {
      color: colors.text,
    },
    listContent: {
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 32,
    },
    sessionContent: {
      flexGrow: 1,
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 32,
      gap: 16,
    },
    stack: {
      gap: 12,
    },
    block: {
      gap: 8,
      marginBottom: 16,
    },
    body: {
      color: colors.text,
      fontSize: 16,
      lineHeight: 22,
    },
    meta: {
      color: colors.secondary,
      fontSize: 13,
      lineHeight: 18,
    },
    empty: {
      color: colors.secondary,
      fontSize: 16,
      lineHeight: 22,
      marginTop: 8,
    },
    row: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      marginBottom: 8,
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 4,
    },
    rowPressed: {
      backgroundColor: colors.border,
      borderColor: colors.border,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      marginBottom: 8,
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 4,
    },
    rowTitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '600',
    },
    rowMeta: {
      color: colors.secondary,
      fontSize: 13,
    },
    primaryButton: {
      ...button,
      backgroundColor: colors.accent,
    },
    primaryButtonText: {
      ...buttonText,
      color: colors.accentText,
    },
    secondaryButton: {
      ...button,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: StyleSheet.hairlineWidth,
    },
    secondaryButtonText: {
      ...buttonText,
      color: colors.text,
    },
    dangerButton: {
      ...button,
      backgroundColor: colors.surface,
      borderColor: colors.danger,
      borderWidth: StyleSheet.hairlineWidth,
    },
    dangerButtonText: {
      ...buttonText,
      color: colors.danger,
    },
    pressed: {
      opacity: 0.7,
    },
    disabled: {
      opacity: 0.4,
    },
    buttonRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    fieldRow: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 10,
      borderWidth: StyleSheet.hairlineWidth,
      flexDirection: 'row',
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    fieldName: {
      color: colors.text,
      flex: 1,
      fontSize: 16,
    },
    smallHit: {
      paddingHorizontal: 4,
      paddingVertical: 6,
    },
    smallText: {
      color: colors.accent,
      fontSize: 14,
      fontWeight: '600',
    },
    smallTextDisabled: {
      color: colors.secondary,
      fontSize: 14,
      fontWeight: '600',
    },
    dangerText: {
      color: colors.danger,
      fontSize: 14,
      fontWeight: '600',
    },
    input: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 10,
      borderWidth: StyleSheet.hairlineWidth,
      color: colors.text,
      fontSize: 16,
      minHeight: 44,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    inputMultiline: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 10,
      borderWidth: StyleSheet.hairlineWidth,
      color: colors.text,
      fontSize: 16,
      minHeight: 96,
      paddingHorizontal: 12,
      paddingVertical: 10,
      textAlignVertical: 'top',
    },
    label: {
      color: colors.secondary,
      fontSize: 13,
      fontWeight: '600',
    },
    prompt: {
      color: colors.text,
      fontSize: 22,
      fontWeight: '600',
      lineHeight: 28,
    },
    mask: {
      color: colors.secondary,
      fontSize: 20,
      letterSpacing: 2,
    },
    feedbackGood: {
      color: colors.good,
      fontSize: 16,
      lineHeight: 22,
    },
    feedbackBad: {
      color: colors.danger,
      fontSize: 16,
      lineHeight: 22,
    },
    switchRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 12,
      justifyContent: 'space-between',
    },
    preview: {
      color: colors.text,
      fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
      fontSize: 12,
      lineHeight: 18,
    },
    selected: {
      borderColor: colors.accent,
      borderWidth: 1,
    },
    error: {
      color: colors.danger,
      fontSize: 14,
    },
  });
}

export function usePalette(): Palette {
  const scheme = useColorScheme();
  return scheme === 'dark' ? dark : light;
}

export const lightStyles = createStyles(light);
export const darkStyles = createStyles(dark);

export type AppStyles = ReturnType<typeof createStyles>;

export function useAppStyles(): AppStyles {
  const scheme = useColorScheme();
  return scheme === 'dark' ? darkStyles : lightStyles;
}

export function useStackScreenOptions() {
  const styles = useAppStyles();
  return {
    headerShadowVisible: false,
    headerStyle: { backgroundColor: styles.header.backgroundColor },
    headerTintColor: styles.headerTint.color,
    contentStyle: { backgroundColor: styles.screen.backgroundColor },
  };
}
