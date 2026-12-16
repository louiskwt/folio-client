// Light and dark stylesheets, built once. Screens take useAppStyles() and pass that object into Button and list rows.
// Due-led paper library: mill paper + pine ink. Bricolage file names ignore fontWeight.

import { Platform, StyleSheet, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';

export const fonts = {
  regular: 'BricolageGrotesque_400Regular',
  semibold: 'BricolageGrotesque_600SemiBold',
  bold: 'BricolageGrotesque_700Bold',
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  tabClearance: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

/** Portrait deck tile: width:height ≈ 3:4 */
export const tileAspect = 3 / 4;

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
  /** Filled CTA (e.g. Save) — deep enough for white label in both schemes. */
  cta: string;
  ctaPressed: string;
  ctaText: string;
  tabActive: string;
  /** Label on a filled tabActive chip (Front|Back selected). */
  tabActiveText: string;
  /** Switch track when the control is on. Lavender, same family as the active tab. */
  switchOn: string;
  /** Switch track when the control is off. A visible gray, not the page background. */
  switchOff: string;
  /** Knob on an on-switch. */
  switchThumbOn: string;
  tabInactive: string;
  tabBar: string;
  /**
   * Semantic interrupt for dismiss / destructive labels (Cancel, Delete, errors).
   * Cool rose for Cancel / Delete / errors — not a primary CTA.
   */
  danger: string;
  /** Soft fill behind danger outlines (Cancel pill, danger buttons). */
  dangerWash: string;
  dangerWashPressed: string;
  /** Session Skip. A visible rose, quieter than the filled Check. */
  skipWash: string;
  good: string;
  goodWash: string;
};

const light: Palette = {
  background: '#f3f4f1',
  surface: '#fcfdfb',
  surfacePressed: '#e7eae4',
  text: '#1b211c',
  secondary: '#5c675e',
  border: '#d5dbd4',
  accent: '#1f6a4e',
  accentPressed: '#17553e',
  accentText: '#f3f4f1',
  cta: '#1f6a4e',
  ctaPressed: '#17553e',
  ctaText: '#ffffff',
  tabActive: '#1f6a4e',
  tabActiveText: '#ffffff',
  switchOn: '#1f6a4e',
  switchOff: '#c5cbc3',
  switchThumbOn: '#ffffff',
  tabInactive: '#6d746e',
  tabBar: '#fcfdfb',
  danger: '#b42318',
  dangerWash: '#fdeceb',
  dangerWashPressed: '#f9d7d4',
  skipWash: '#f6d2ce',
  good: '#1a6b45',
  goodWash: '#e5f4ec',
};

const dark: Palette = {
  background: '#161714',
  surface: '#22241f',
  surfacePressed: '#2c2f28',
  text: '#eceee8',
  secondary: '#a3aa9e',
  border: '#3a3e37',
  accent: '#7eb89a',
  accentPressed: '#9dccb3',
  accentText: '#161714',
  cta: '#7eb89a',
  ctaPressed: '#6aa686',
  ctaText: '#161714',
  tabActive: '#7eb89a',
  tabActiveText: '#161714',
  switchOn: '#7eb89a',
  switchOff: '#5c6158',
  switchThumbOn: '#161714',
  tabInactive: '#9aa194',
  tabBar: '#22241f',
  danger: '#ff8e8a',
  dangerWash: '#2a1716',
  dangerWashPressed: '#3a1f1d',
  skipWash: '#5a302e',
  good: '#8ed4a8',
  goodWash: '#152218',
};

function createStyles(colors: Palette) {
  const button: ViewStyle = {
    minHeight: 44,
    borderRadius: radii.md,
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
      borderBottomWidth: 0,
    },
    headerTint: {
      color: colors.text,
    },
    listContent: {
      paddingHorizontal: space.xl,
      paddingTop: space.md,
      paddingBottom: space.tabClearance,
    },
    masonryContent: {
      paddingHorizontal: space.md,
      paddingTop: space.sm,
      paddingBottom: space.tabClearance,
    },
    sessionContent: {
      flexGrow: 1,
      paddingHorizontal: space.xl,
      paddingTop: space.lg,
      paddingBottom: space.xxl,
      gap: space.lg,
    },
    stack: {
      gap: space.md,
    },
    block: {
      gap: space.sm,
      marginBottom: space.lg,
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
      marginTop: space.sm,
    },
    emptyCenter: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: space.xxl,
      gap: space.lg,
      paddingBottom: space.tabClearance,
    },
    emptyTitle: {
      fontFamily: fonts.semibold,
      color: colors.text,
      fontSize: 18,
    },
    brandRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 10,
    },
    brandMark: {
      height: 28,
      width: 28,
    },
    brandTitle: {
      fontFamily: fonts.bold,
      color: colors.text,
      fontSize: 28,
      letterSpacing: -0.8,
    },
    homeHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: space.xl,
      paddingBottom: space.md,
      paddingTop: space.sm,
    },
    homeProfile: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: space.md,
      paddingBottom: space.lg,
      paddingHorizontal: space.xl,
    },
    homeCaughtUp: {
      paddingBottom: space.md,
      paddingHorizontal: space.xl,
    },
    homeAvatar: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.pill,
      borderWidth: 1,
      height: 48,
      justifyContent: 'center',
      overflow: 'hidden',
      width: 48,
    },
    homeAvatarImage: {
      height: '100%',
      width: '100%',
    },
    homeAvatarText: {
      ...label,
      color: colors.text,
      fontSize: 18,
    },
    settingsProfileRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: space.lg,
    },
    settingsAvatar: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.pill,
      borderWidth: 1,
      height: 72,
      justifyContent: 'center',
      overflow: 'hidden',
      width: 72,
    },
    searchHeader: {
      paddingBottom: space.md,
      paddingHorizontal: space.xl,
      paddingTop: space.sm,
    },
    searchPill: {
      ...text,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.pill,
      borderWidth: 1,
      color: colors.text,
      fontSize: 16,
      minHeight: 44,
      paddingHorizontal: space.lg,
      paddingVertical: space.md,
    },
    discoveryContent: {
      gap: space.md,
      paddingBottom: space.tabClearance,
      paddingHorizontal: space.xl,
    },
    discoveryTitle: {
      ...label,
      color: colors.text,
      fontSize: 22,
    },
    discoveryChipRow: {
      flexDirection: 'row',
      gap: space.sm,
      paddingVertical: space.xs,
    },
    discoveryChip: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.pill,
      borderWidth: 1,
      minHeight: 36,
      justifyContent: 'center',
      paddingHorizontal: space.lg,
      paddingVertical: space.sm,
    },
    discoveryChipPressed: {
      backgroundColor: colors.surfacePressed,
      borderColor: colors.tabActive,
    },
    discoveryChipText: {
      ...label,
      color: colors.text,
      fontSize: 14,
    },
    discoverySoon: {
      ...text,
      color: colors.secondary,
      fontSize: 13,
    },
    discoveryGhostRow: {
      flexDirection: 'row',
      gap: space.md,
      marginTop: space.sm,
    },
    discoveryGhostTile: {
      aspectRatio: tileAspect,
      borderColor: colors.border,
      borderRadius: radii.lg,
      borderStyle: 'dashed',
      borderWidth: 1.5,
      flex: 1,
    },
    discoveryIntro: {
      gap: space.md,
      paddingBottom: space.sm,
      paddingHorizontal: space.xl,
    },
    previewBody: {
      flex: 1,
      gap: space.lg,
      paddingHorizontal: space.xl,
      paddingTop: space.lg,
    },
    previewHeap: {
      flex: 1,
      justifyContent: 'center',
    },
    previewShimmerBar: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      height: 28,
      width: '68%',
    },
    previewShimmerButton: {
      backgroundColor: colors.surface,
      borderRadius: radii.md,
      height: 44,
    },
    sheenHost: {
      overflow: 'hidden',
    },
    sheen: {
      backgroundColor: 'rgba(255,255,255,0.38)',
      bottom: -16,
      position: 'absolute',
      top: -16,
      width: 56,
    },
    heapCount: {
      ...text,
      color: colors.secondary,
      fontSize: 13,
      lineHeight: 18,
      marginTop: space.md,
      textAlign: 'center',
    },
    homeProfileCopy: {
      flex: 1,
      gap: 2,
      minWidth: 0,
    },
    homeProfileTopRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: space.sm,
      justifyContent: 'space-between',
    },
    homeProfileName: {
      ...label,
      color: colors.text,
      flexShrink: 1,
      fontSize: 17,
    },
    homeStreak: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 4,
    },
    homeStreakText: {
      ...text,
      color: colors.secondary,
      fontSize: 13,
    },
    homeDecksMeta: {
      ...text,
      color: colors.secondary,
      fontSize: 12,
      opacity: 0.85,
    },
    row: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      marginBottom: space.sm,
      paddingHorizontal: space.lg,
      paddingVertical: 14,
      gap: space.xs,
    },
    rowPressed: {
      backgroundColor: colors.surfacePressed,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      marginBottom: space.sm,
      paddingHorizontal: space.lg,
      paddingVertical: 14,
      gap: space.xs,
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
      backgroundColor: colors.cta,
    },
    primaryButtonText: {
      ...buttonText,
      color: colors.ctaText,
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
      backgroundColor: colors.dangerWash,
      borderColor: colors.danger,
      borderWidth: 1,
    },
    dangerButtonText: {
      ...buttonText,
      color: colors.danger,
    },
    primaryPressed: {
      backgroundColor: colors.ctaPressed,
    },
    secondaryPressed: {
      borderColor: colors.accent,
    },
    dangerPressed: {
      backgroundColor: colors.dangerWashPressed,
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
      gap: space.sm,
    },
    fieldRow: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      flexDirection: 'row',
      gap: space.sm,
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
    },
    fieldName: {
      ...label,
      color: colors.text,
      flex: 1,
      fontSize: 16,
    },
    smallHit: {
      paddingHorizontal: space.xs,
      paddingVertical: 6,
    },
    smallText: {
      ...label,
      color: colors.tabActive,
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
      borderRadius: radii.md,
      borderWidth: 1,
      color: colors.text,
      fontSize: 16,
      minHeight: 44,
      paddingHorizontal: space.md,
      paddingVertical: 10,
    },
    inputMultiline: {
      ...text,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      color: colors.text,
      fontSize: 16,
      minHeight: 96,
      paddingHorizontal: space.md,
      paddingVertical: 10,
      textAlignVertical: 'top',
    },
    notesInput: {
      ...text,
      color: colors.text,
      fontSize: 17,
      lineHeight: 26,
      minHeight: 160,
      paddingHorizontal: 0,
      paddingVertical: 0,
      textAlignVertical: 'top',
    },
    notesFieldTitle: {
      fontFamily: fonts.bold,
      color: colors.text,
      fontSize: 28,
      letterSpacing: -0.6,
      marginBottom: space.lg,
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
      gap: space.md,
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
    pageShell: {
      alignSelf: 'center',
      flex: 1,
      maxWidth: 1120,
      width: '100%',
    },
    stackColumn: {
      alignSelf: 'center',
      maxWidth: 440,
      width: '100%',
    },
    sessionColumn: {
      alignSelf: 'center',
      maxWidth: 480,
      width: '100%',
    },
    tile: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      overflow: 'hidden',
      width: '100%',
    },
    tileDue: {
      borderColor: colors.accent,
      borderWidth: 1.5,
    },
    tileGhost: {
      backgroundColor: colors.surfacePressed,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderStyle: 'dashed',
      borderWidth: 1,
    },
    tilePressed: {
      opacity: 0.88,
    },
    tileCover: {
      ...StyleSheet.absoluteFill,
    },
    tileCoverCopy: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: space.lg,
      paddingVertical: space.xl,
    },
    tileTitleOnly: {
      alignItems: 'center',
      aspectRatio: tileAspect,
      justifyContent: 'center',
      paddingHorizontal: space.lg,
      paddingVertical: space.xl,
    },
    tileTitle: {
      fontFamily: fonts.bold,
      color: colors.text,
      fontSize: 18,
      letterSpacing: -0.4,
      textAlign: 'center',
    },
    tileMeta: {
      ...text,
      color: colors.secondary,
      fontSize: 13,
      marginTop: space.sm,
      textAlign: 'center',
    },
    tileDueMeta: {
      ...label,
      color: colors.accent,
      fontSize: 13,
      marginTop: space.sm,
      textAlign: 'center',
    },
    iconButton: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      height: 40,
      justifyContent: 'center',
      width: 40,
    },
    iconButtonPressed: {
      backgroundColor: colors.surfacePressed,
    },
    tabBar: {
      backgroundColor: colors.tabBar,
      borderRadius: radii.pill,
      bottom: space.lg,
      elevation: 8,
      flexDirection: 'row',
      justifyContent: 'space-around',
      left: space.xxl,
      paddingHorizontal: space.sm,
      paddingVertical: space.sm,
      position: 'absolute',
      right: space.xxl,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 12,
    },
    tabItem: {
      alignItems: 'center',
      flex: 1,
      gap: 2,
      minHeight: 44,
      justifyContent: 'center',
      paddingVertical: space.xs,
    },
    tabLabel: {
      fontFamily: fonts.semibold,
      fontSize: 11,
    },
    tabLabelActive: {
      color: colors.tabActive,
    },
    tabLabelInactive: {
      color: colors.tabInactive,
    },
    radioRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: space.xl,
      marginTop: space.sm,
    },
    radioOption: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: space.sm,
      minHeight: 44,
    },
    radioOuter: {
      alignItems: 'center',
      borderColor: colors.secondary,
      borderRadius: radii.pill,
      borderWidth: 2,
      height: 22,
      justifyContent: 'center',
      width: 22,
    },
    radioOuterSelected: {
      borderColor: colors.tabActive,
    },
    radioInner: {
      backgroundColor: colors.tabActive,
      borderRadius: radii.pill,
      height: 12,
      width: 12,
    },
    dashedBox: {
      alignItems: 'center',
      borderColor: colors.border,
      borderRadius: radii.md,
      borderStyle: 'dashed',
      borderWidth: 1,
      flex: 1,
      justifyContent: 'center',
      minHeight: 88,
      padding: space.md,
    },
    coverThumb: {
      backgroundColor: colors.surfacePressed,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      height: 88,
      overflow: 'hidden',
      width: 88,
    },
    flipCard: {
      alignSelf: 'center',
      aspectRatio: tileAspect,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.lg,
      borderWidth: 1,
      maxWidth: 340,
      paddingHorizontal: space.xl,
      paddingVertical: space.xxl,
      width: '88%',
    },
    faceBadge: {
      alignSelf: 'flex-start',
      backgroundColor: colors.surfacePressed,
      borderRadius: radii.sm,
      marginBottom: space.xl,
      paddingHorizontal: space.md,
      paddingVertical: space.xs,
    },
    faceBadgeText: {
      fontFamily: fonts.semibold,
      color: colors.text,
      fontSize: 13,
    },
    flipHint: {
      ...text,
      color: colors.secondary,
      fontSize: 13,
      marginTop: 'auto',
      textAlign: 'center',
    },
    sessionFlipHint: {
      alignItems: 'center',
      width: '100%',
    },
    sessionSheet: {
      alignSelf: 'center',
      maxWidth: 480,
      position: 'relative',
      width: '100%',
    },
    sessionVerdictOverlay: {
      gap: space.xs,
      left: space.lg,
      pointerEvents: 'box-none',
      position: 'absolute',
      right: space.lg,
      top: space.md,
      zIndex: 4,
    },
    sessionVerdictOverlayRow: {
      marginTop: 0,
    },
    sessionCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.lg,
      borderWidth: 1,
      minHeight: 440,
      overflow: 'hidden',
      paddingHorizontal: space.xl,
      paddingVertical: space.xxl,
      width: '100%',
    },
    sessionStage: {
      flexGrow: 1,
      gap: space.xl,
      justifyContent: 'center',
      paddingBottom: space.xxl,
      paddingHorizontal: space.lg,
      paddingTop: space.md,
    },
    sessionProgressBlock: {
      gap: space.sm,
      width: '100%',
    },
    sessionProgressRow: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    sessionProgressTrack: {
      backgroundColor: colors.surfacePressed,
      borderRadius: radii.pill,
      height: 6,
      overflow: 'hidden',
      width: '100%',
    },
    sessionProgressFill: {
      backgroundColor: colors.tabActive,
      borderRadius: radii.pill,
      height: '100%',
    },
    sessionEnd: {
      alignSelf: 'center',
      flex: 1,
      gap: space.lg,
      justifyContent: 'center',
      maxWidth: 480,
      paddingHorizontal: space.xl,
      width: '100%',
    },
    sessionEndTitle: {
      fontFamily: fonts.bold,
      color: colors.text,
      fontSize: 32,
      letterSpacing: -0.8,
      textAlign: 'center',
    },
    sessionEndMeta: {
      ...text,
      color: colors.secondary,
      fontSize: 16,
      lineHeight: 22,
      marginBottom: space.sm,
      textAlign: 'center',
    },
    sessionDone: {
      ...button,
      backgroundColor: colors.cta,
      borderRadius: radii.md,
    },
    sessionDonePressed: {
      backgroundColor: colors.surfacePressed,
    },
    sessionDoneText: {
      ...buttonText,
      color: colors.ctaText,
    },
    sessionFabRow: {
      alignItems: 'stretch',
      flexDirection: 'row',
      gap: space.sm,
      justifyContent: 'center',
      paddingTop: space.sm,
    },
    sessionFab: {
      flex: 1,
      maxWidth: 140,
    },
    sessionFabCircle: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 48,
      paddingHorizontal: space.md,
      paddingVertical: space.md,
    },
    sessionFabCircleCheck: {
      backgroundColor: colors.cta,
      borderColor: colors.cta,
    },
    sessionFabCircleSkip: {
      backgroundColor: colors.skipWash,
      borderColor: colors.danger,
    },
    sessionFabCircleGood: {
      backgroundColor: colors.good,
      borderColor: colors.good,
    },
    sessionFabCircleBad: {
      backgroundColor: colors.danger,
      borderColor: colors.danger,
    },
    sessionFabIconOnGood: {
      color: colors.background,
    },
    sessionFabIconOnBad: {
      color: colors.background,
    },
    typeHint: {
      ...text,
      color: colors.secondary,
      fontSize: 15,
      letterSpacing: 0.5,
      lineHeight: 22,
      marginTop: space.md,
    },
    sessionFabCirclePressed: {
      opacity: 0.72,
    },
    sessionFabLabel: {
      ...buttonText,
      color: colors.text,
      fontSize: 16,
      textAlign: 'center',
    },
    sessionFabLabelSkip: {
      ...buttonText,
      color: colors.danger,
      fontSize: 16,
      textAlign: 'center',
    },
    sessionFabLabelOnFill: {
      ...buttonText,
      color: colors.ctaText,
      fontSize: 16,
      textAlign: 'center',
    },
    rungLabel: {
      ...text,
      color: colors.secondary,
      fontSize: 13,
      marginBottom: space.md,
    },
    sessionPrompt: {
      fontFamily: fonts.bold,
      color: colors.text,
      fontSize: 22,
      letterSpacing: -0.6,
      lineHeight: 28,
    },
    clozeBlock: {
      gap: space.md,
      marginTop: space.lg,
    },
    clozeSentence: {
      alignItems: 'center',
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: space.sm,
    },
    clozeText: {
      fontFamily: fonts.bold,
      color: colors.text,
      fontSize: 22,
      letterSpacing: -0.6,
      lineHeight: 28,
    },
    clozeInput: {
      fontFamily: fonts.bold,
      borderBottomColor: colors.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
      color: colors.text,
      fontSize: 22,
      letterSpacing: -0.6,
      lineHeight: 28,
      minHeight: 32,
      minWidth: 72,
      paddingVertical: 0,
    },
    sessionSecondary: {
      ...text,
      color: colors.secondary,
      fontSize: 16,
      lineHeight: 22,
      marginTop: space.xs,
    },
    chipPrompt: {
      ...text,
      color: colors.text,
      fontSize: 16,
      lineHeight: 22,
      marginBottom: space.md,
      marginTop: space.lg,
    },
    tileStack: {
      gap: space.lg,
      marginTop: space.lg,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: space.sm,
    },
    chip: {
      alignItems: 'center',
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 44,
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
    },
    chipSelected: {
      borderColor: colors.tabActive,
    },
    chipLabel: {
      ...label,
      color: colors.text,
      fontSize: 15,
    },
    chipLabelSelected: {
      color: colors.tabActive,
    },
    tileBlank: {
      backgroundColor: colors.surfacePressed,
      borderRadius: radii.sm,
      height: 36,
      minWidth: 36,
    },
    tileBlankWide: {
      backgroundColor: colors.surfacePressed,
      borderRadius: radii.sm,
      height: 36,
      minWidth: 88,
    },
    tileBlankFilled: {
      alignItems: 'center',
      backgroundColor: colors.surfacePressed,
      borderRadius: radii.sm,
      justifyContent: 'center',
      minHeight: 36,
      paddingHorizontal: space.sm,
    },
    sessionInput: {
      ...text,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      color: colors.text,
      fontSize: 16,
      marginTop: space.lg,
      minHeight: 44,
      paddingHorizontal: space.md,
      paddingVertical: 10,
    },
    sessionTypeRow: {
      alignItems: 'center',
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: space.sm,
      marginTop: space.lg,
    },
    sessionTypeLabel: {
      ...text,
      color: colors.secondary,
      fontSize: 16,
    },
    sessionTypeInput: {
      ...text,
      borderBottomColor: colors.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
      color: colors.text,
      flexGrow: 1,
      flexShrink: 1,
      fontSize: 16,
      minHeight: 36,
      minWidth: 120,
      paddingVertical: space.xs,
    },
    sessionFeedback: {
      marginTop: space.md,
    },
    sessionVerdictRow: {
      alignItems: 'center',
      borderRadius: radii.md,
      flexDirection: 'row',
      gap: space.sm,
      marginTop: space.md,
      overflow: 'hidden',
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
    },
    sessionVerdictRowGood: {
      backgroundColor: colors.goodWash,
    },
    sessionVerdictRowBad: {
      backgroundColor: colors.dangerWash,
    },
    sessionVerdictCheck: {
      fontFamily: fonts.bold,
      fontSize: 18,
    },
    sessionCardWash: {
      ...StyleSheet.absoluteFill,
      borderRadius: radii.lg,
      opacity: 0.55,
      pointerEvents: 'none',
    },
    sessionVerdictTopSlot: {
      marginBottom: space.md,
      width: '100%',
      zIndex: 2,
    },
    sessionVerdictHero: {
      alignItems: 'center',
      borderRadius: radii.lg,
      flexDirection: 'row',
      gap: space.md,
      minHeight: 72,
      overflow: 'hidden',
      paddingHorizontal: space.lg,
      paddingVertical: space.lg,
      width: '100%',
    },
    sessionVerdictHeroTitle: {
      fontFamily: fonts.bold,
      color: colors.good,
      fontSize: 24,
      letterSpacing: -0.5,
    },
    sessionVerdictHeroWrong: {
      fontFamily: fonts.semibold,
      color: colors.danger,
      fontSize: 17,
      lineHeight: 24,
    },
    sessionVerdictHeroLabel: {
      marginTop: 0,
    },
    sessionNoteBanner: {
      backgroundColor: colors.surfacePressed,
      borderRadius: radii.md,
      fontSize: 15,
      lineHeight: 20,
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
      textAlign: 'center',
    },
    toolbar: {
      backgroundColor: colors.surface,
      borderTopColor: colors.border,
      borderTopWidth: StyleSheet.hairlineWidth,
      flexDirection: 'row',
      justifyContent: 'space-around',
      paddingBottom: space.sm,
      paddingTop: space.sm,
    },
    toolbarItem: {
      alignItems: 'center',
      gap: 2,
      minWidth: 64,
      paddingVertical: space.xs,
    },
    toolbarLabel: {
      ...text,
      color: colors.secondary,
      fontSize: 11,
    },
    headerAction: {
      ...label,
      color: colors.text,
      fontSize: 16,
      paddingHorizontal: space.sm,
      paddingVertical: space.sm,
    },
    headerActionMuted: {
      ...label,
      color: colors.secondary,
      fontSize: 16,
      paddingHorizontal: space.sm,
      paddingVertical: space.sm,
    },
    headerCta: {
      alignItems: 'center',
      backgroundColor: colors.cta,
      borderRadius: radii.md,
      justifyContent: 'center',
      minHeight: 32,
      paddingHorizontal: 14,
      paddingVertical: 6,
    },
    headerCtaPressed: {
      backgroundColor: colors.ctaPressed,
    },
    headerCtaText: {
      ...label,
      color: colors.ctaText,
      fontSize: 15,
    },
    fieldsPanel: {
      gap: space.sm,
    },
    fieldsDisclosure: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      flexDirection: 'row',
      gap: space.sm,
      minHeight: 48,
      paddingHorizontal: space.md,
      paddingVertical: space.md,
    },
    fieldsDisclosureTitle: {
      ...label,
      color: colors.text,
      fontSize: 16,
    },
    fieldsDisclosureSummary: {
      ...text,
      color: colors.secondary,
      flex: 1,
      fontSize: 13,
      textAlign: 'right',
    },
    fieldsExpanded: {
      gap: space.md,
      paddingTop: space.xs,
    },
    faceTabRow: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      flexDirection: 'row',
      padding: space.xs,
    },
    faceTab: {
      alignItems: 'center',
      borderRadius: radii.sm,
      flex: 1,
      minHeight: 36,
      justifyContent: 'center',
      paddingVertical: space.sm,
    },
    faceTabSelected: {
      backgroundColor: colors.tabActive,
    },
    faceTabText: {
      ...label,
      color: colors.secondary,
      fontSize: 15,
    },
    faceTabTextSelected: {
      ...label,
      color: colors.tabActiveText,
      fontSize: 15,
    },
    fieldSlotRow: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      flexDirection: 'row',
      gap: space.sm,
      minHeight: 52,
      paddingHorizontal: space.sm,
      paddingVertical: space.sm,
    },
    fieldSlotReorder: {
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 28,
    },
    fieldSlotLock: {
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 28,
    },
    fieldNameInput: {
      ...text,
      color: colors.text,
      flex: 1,
      fontSize: 16,
      minHeight: 36,
      paddingVertical: space.xs,
    },
    fieldNameInputHeading: {
      ...label,
      color: colors.text,
      flex: 1,
      fontSize: 16,
      minHeight: 36,
      paddingVertical: space.xs,
    },
    addFieldDashed: {
      alignItems: 'center',
      borderColor: colors.tabActive,
      borderRadius: radii.md,
      borderStyle: 'dashed',
      borderWidth: 1.5,
      flexDirection: 'row',
      gap: space.sm,
      justifyContent: 'center',
      minHeight: 48,
      paddingHorizontal: space.md,
    },
    addFieldDashedText: {
      ...label,
      color: colors.tabActive,
      fontSize: 15,
    },
    typeChip: {
      backgroundColor: colors.surfacePressed,
      borderRadius: radii.pill,
      paddingHorizontal: space.sm,
      paddingVertical: space.xs,
    },
    typeChipText: {
      ...label,
      color: colors.secondary,
      fontSize: 12,
    },
    installPanel: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.lg,
      borderWidth: 1,
      gap: space.md,
      paddingHorizontal: space.lg,
      paddingVertical: space.xl,
    },
    installMark: {
      height: 36,
      width: 36,
    },
    installTitle: {
      fontFamily: fonts.semibold,
      color: colors.text,
      fontSize: 18,
      letterSpacing: -0.3,
      textAlign: 'center',
    },
    installBody: {
      ...text,
      color: colors.secondary,
      fontSize: 15,
      lineHeight: 22,
      textAlign: 'center',
    },
    hourRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: space.md,
    },
    hourValue: {
      fontFamily: fonts.bold,
      color: colors.text,
      flex: 1,
      fontSize: 28,
      letterSpacing: -0.6,
      textAlign: 'center',
    },
    hourStep: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      height: 44,
      justifyContent: 'center',
      width: 44,
    },
    hourStepPressed: {
      backgroundColor: colors.surfacePressed,
    },
    hourStepText: {
      fontFamily: fonts.semibold,
      color: colors.text,
      fontSize: 22,
    },
    reminderSwitchRow: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: space.md,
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
    // Chevron only — avoids the large glass “back + previous title” pill on iOS.
    headerBackButtonDisplayMode: 'minimal' as const,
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
