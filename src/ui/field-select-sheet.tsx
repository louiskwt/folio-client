// Folio field picker: options stay neutral; Cancel is the rare danger interrupt so it never reads as another field.

import { Modal, Pressable, Text, View } from 'react-native';

import type { AppStyles } from './theme';
import { radii, space, usePalette } from './theme';

type FieldSelectSheetProps = {
  visible: boolean;
  title: string;
  fields: string[];
  styles: AppStyles;
  onSelect: (field: string) => void;
  onCancel: () => void;
};

export function FieldSelectSheet({
  visible,
  title,
  fields,
  styles,
  onSelect,
  onCancel,
}: FieldSelectSheetProps) {
  const palette = usePalette();

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onCancel}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss field picker"
        onPress={onCancel}
        style={{
          alignItems: 'center',
          backgroundColor: 'rgba(0,0,0,0.55)',
          flex: 1,
          justifyContent: 'center',
          paddingHorizontal: space.xl,
        }}
      >
        <Pressable
          accessibilityViewIsModal
          onPress={(event) => event.stopPropagation()}
          style={{
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderRadius: radii.lg,
            borderWidth: 1,
            gap: space.sm,
            maxWidth: 360,
            paddingBottom: space.lg,
            paddingHorizontal: space.lg,
            paddingTop: space.lg,
            width: '100%',
          }}
        >
          <Text
            style={{
              ...styles.label,
              color: palette.secondary,
              fontSize: 15,
              marginBottom: space.xs,
              textAlign: 'center',
            }}
          >
            {title}
          </Text>

          {fields.map((field) => (
            <Pressable
              key={field}
              accessibilityRole="button"
              accessibilityLabel={`Use field ${field}`}
              onPress={() => onSelect(field)}
              style={({ pressed }) => [
                {
                  alignItems: 'center',
                  backgroundColor: pressed ? palette.surfacePressed : palette.background,
                  borderColor: palette.border,
                  borderRadius: radii.pill,
                  borderWidth: 1,
                  justifyContent: 'center',
                  minHeight: 48,
                  paddingHorizontal: space.lg,
                  paddingVertical: space.md,
                },
              ]}
            >
              <Text style={{ ...styles.rowTitle, textAlign: 'center' }}>{field}</Text>
            </Pressable>
          ))}

          <View
            style={{
              backgroundColor: palette.border,
              height: 1,
              marginHorizontal: space.sm,
              marginVertical: space.xs,
            }}
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            onPress={onCancel}
            style={({ pressed }) => [
              {
                alignItems: 'center',
                backgroundColor: pressed ? palette.dangerWashPressed : palette.dangerWash,
                borderColor: palette.danger,
                borderRadius: radii.pill,
                borderWidth: 1,
                justifyContent: 'center',
                minHeight: 48,
                paddingHorizontal: space.lg,
                paddingVertical: space.md,
              },
            ]}
          >
            <Text style={{ ...styles.dangerButtonText, textAlign: 'center' }}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
