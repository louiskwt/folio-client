// Purple header CTA without iOS 26 liquid-glass double-pill.
// Use with Stack options.unstable_headerRightItems + hidesSharedBackground.

import { Pressable, Text } from 'react-native';

import { useAppStyles } from './theme';

type HeaderCtaProps = {
  label: string;
  onPress: () => void;
};

export function HeaderCta({ label, onPress }: HeaderCtaProps) {
  const styles = useAppStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.headerCta, pressed ? styles.headerCtaPressed : undefined]}
    >
      <Text style={styles.headerCtaText}>{label}</Text>
    </Pressable>
  );
}

/** iOS 26+: hide the system glass shell so only our purple pill shows. */
export function headerCtaItems(label: string, onPress: () => void) {
  return [
    {
      type: 'custom' as const,
      hidesSharedBackground: true,
      element: <HeaderCta label={label} onPress={onPress} />,
    },
  ];
}
