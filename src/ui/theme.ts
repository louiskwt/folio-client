// Light and dark stylesheets, built once. Screens take useAppStyles() and pass that object into Button and list rows.
// Colors match folio-site. Text styles name a loaded Bricolage file, because a custom family ignores fontWeight.

import { Platform, StyleSheet, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';

export const fonts = {
  regular: 'BricolageGrotesque_400Regular',
  semibold: 'BricolageGrotesque_600SemiBold',
  bold: 'BricolageGrotesque_700Bold',
} as const;

type Palette = {
  background: string;
  surface: string;
  surfacePressed: string;
  text: string;
  secondary: string;
  border: string;
  accent: string;
  accentPressed: string;
  accentText: string;
  danger: string;
  good: string;
};

const light: Palette = {
  background: '#f7f7f5',
  surface: '#ffffff',
  surfacePressed: '#f0f0ee',
  text: '#0f0f0f',
  secondary: '#536471',
  border: '#e7e7e5',
  accent: '#334155',
  accentPressed: '#0f172a',
  accentText: '#f7f7f5',
  danger: '#9b2c2c',
  good: '#1a6b45',
};

const dark: Palette = {
  background: '#000000',
  surface: '#16181c',
  surfacePressed: '#222529',
  text: '#e7e9ea',
  secondary: '#8b98a5',
  border: '#2f3336',
  accent: '#cbd5e1',
  accentPressed: '#f8fafc',
  accentText: '#0f0f0f',
  danger: '#ffb4ab',
  good: '#8ed4a8',
};

const radius = 4;

function createStyles(colors: Palette) {
  const button: ViewStyle = {
    minHeight: 44,
    borderRadius: radius,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  };
  const buttonText: TextStyle = {
    fontFamily: fonts.semibold,
    fontSize: 16,
  };
  const text: TextStyle = {
    fontFamily: fonts.regular,
  };
  const label: TextStyle = {
    fontFamily: fonts.semibold,
  };
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      backgroundColor: colors.background,
      borderBottomColor: colors.border,
      borderBottomWidth: 1,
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
      ...text,
      color: colors.text,
      fontSize: 16,
      lineHeight: 22,
    },
    meta: {
      ...text,
      color: colors.secondary,
      fontSize: 13,
      lineHeight: 18,
    },
    empty: {
      ...text,
      color: colors.secondary,
      fontSize: 16,
      lineHeight: 22,
      marginTop: 8,
    },
    row: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius,
      borderWidth: 1,
      marginBottom: 8,
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 4,
    },
    rowPressed: {
      backgroundColor: colors.surfacePressed,
      borderColor: colors.border,
      borderRadius: radius,
      borderWidth: 1,
      marginBottom: 8,
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 4,
    },
    rowTitle: {
      ...label,
      color: colors.text,
      fontSize: 16,
    },
    rowMeta: {
      ...text,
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
      borderWidth: 1,
    },
    secondaryButtonText: {
      ...buttonText,
      color: colors.text,
    },
    dangerButton: {
      ...button,
      backgroundColor: colors.surface,
      borderColor: colors.danger,
      borderWidth: 1,
    },
    dangerButtonText: {
      ...buttonText,
      color: colors.danger,
    },
    primaryPressed: {
      backgroundColor: colors.accentPressed,
    },
    secondaryPressed: {
      borderColor: colors.accent,
    },
    dangerPressed: {
      backgroundColor: colors.surfacePressed,
    },
    pressed: {
      backgroundColor: colors.surfacePressed,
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
      borderRadius: radius,
      borderWidth: 1,
      flexDirection: 'row',
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    fieldName: {
      ...label,
      color: colors.text,
      flex: 1,
      fontSize: 16,
    },
    smallHit: {
      paddingHorizontal: 4,
      paddingVertical: 6,
    },
    smallText: {
      ...label,
      color: colors.accent,
      fontSize: 14,
    },
    smallTextDisabled: {
      ...label,
      color: colors.secondary,
      fontSize: 14,
    },
    dangerText: {
      ...label,
      color: colors.danger,
      fontSize: 14,
    },
    input: {
      ...text,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius,
      borderWidth: 1,
      color: colors.text,
      fontSize: 16,
      minHeight: 44,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    inputMultiline: {
      ...text,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius,
      borderWidth: 1,
      color: colors.text,
      fontSize: 16,
      minHeight: 96,
      paddingHorizontal: 12,
      paddingVertical: 10,
      textAlignVertical: 'top',
    },
    label: {
      ...label,
      color: colors.secondary,
      fontSize: 13,
    },
    prompt: {
      fontFamily: fonts.bold,
      color: colors.text,
      fontSize: 22,
      letterSpacing: -0.6,
      lineHeight: 28,
    },
    mask: {
      ...text,
      color: colors.secondary,
      fontSize: 20,
      letterSpacing: 2,
    },
    feedbackGood: {
      ...text,
      color: colors.good,
      fontSize: 16,
      lineHeight: 22,
    },
    feedbackBad: {
      ...text,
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
      ...text,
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
    headerStyle: {
      backgroundColor: styles.header.backgroundColor,
      borderBottomColor: styles.header.borderBottomColor,
      borderBottomWidth: styles.header.borderBottomWidth,
    },
    headerTintColor: styles.headerTint.color,
    headerTitleStyle: {
      fontFamily: fonts.bold,
      letterSpacing: -0.5,
    },
    headerBackTitleStyle: {
      fontFamily: fonts.regular,
    },
    contentStyle: { backgroundColor: styles.screen.backgroundColor },
  };
}
