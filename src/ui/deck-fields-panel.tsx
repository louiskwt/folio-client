// A+B Fields chrome: collapsed summary, inline Front | Back slots over the existing field list + recipe.

import { SymbolView } from 'expo-symbols';
import { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import type { Recipe } from '@/domain';
import { Button } from '@/ui/button';
import { usePalette, type AppStyles } from '@/ui/theme';

export type CardFaceTab = 'front' | 'back';

function slotsForFace(fields: readonly string[], recipe: Recipe, face: CardFaceTab): string[] {
  const primary = face === 'front' ? recipe.promptField : recipe.answerField;
  const otherFace = face === 'front' ? recipe.answerField : recipe.promptField;
  const extras = fields.filter((name) => name !== primary && name !== otherFace);
  if (face === 'front') {
    return primary ? [primary, ...extras] : [...extras];
  }
  return primary ? [primary] : [];
}

function summaryLine(recipe: Recipe): string {
  return `Front · ${recipe.promptField} / Back · ${recipe.answerField}`;
}

const SlotRow = memo(function SlotRow({
  name,
  index,
  count,
  styles,
  onMove,
  onRemove,
}: {
  name: string;
  index: number;
  count: number;
  styles: AppStyles;
  onMove: (name: string, direction: -1 | 1) => void;
  onRemove: (name: string) => void;
}) {
  const palette = usePalette();
  const moveUp = useCallback(() => onMove(name, -1), [name, onMove]);
  const moveDown = useCallback(() => onMove(name, 1), [name, onMove]);
  const remove = useCallback(() => onRemove(name), [name, onRemove]);

  return (
    <View style={styles.fieldSlotRow}>
      <View style={styles.fieldSlotReorder}>
        <Pressable
          accessibilityLabel={`Move ${name} up`}
          accessibilityRole="button"
          disabled={index === 0}
          onPress={moveUp}
          style={styles.smallHit}
        >
          <SymbolView
            name={'chevron.up' as 'plus'}
            size={14}
            tintColor={index === 0 ? palette.secondary : palette.text}
            fallback={
              <Text style={index === 0 ? styles.smallTextDisabled : styles.smallText}>↑</Text>
            }
          />
        </Pressable>
        <Pressable
          accessibilityLabel={`Move ${name} down`}
          accessibilityRole="button"
          disabled={index === count - 1}
          onPress={moveDown}
          style={styles.smallHit}
        >
          <SymbolView
            name={'chevron.down' as 'plus'}
            size={14}
            tintColor={index === count - 1 ? palette.secondary : palette.text}
            fallback={
              <Text style={index === count - 1 ? styles.smallTextDisabled : styles.smallText}>↓</Text>
            }
          />
        </Pressable>
      </View>
      <Text style={styles.fieldName} numberOfLines={1}>
        {name}
      </Text>
      <View style={styles.typeChip}>
        <Text style={styles.typeChipText}>Text</Text>
      </View>
      <Pressable accessibilityLabel={`Remove ${name}`} accessibilityRole="button" onPress={remove} style={styles.smallHit}>
        <SymbolView
          name={'trash' as 'plus'}
          size={16}
          tintColor={palette.danger}
          fallback={<Text style={styles.dangerText}>✕</Text>}
        />
      </Pressable>
    </View>
  );
});

type DeckFieldsPanelProps = {
  fields: readonly string[];
  recipe: Recipe;
  styles: AppStyles;
  fieldName: string;
  fieldError: string | null;
  onChangeFieldName: (value: string) => void;
  onAddField: () => void;
  onMove: (name: string, direction: -1 | 1) => void;
  onRemove: (name: string) => void;
};

export const DeckFieldsPanel = memo(function DeckFieldsPanel({
  fields,
  recipe,
  styles,
  fieldName,
  fieldError,
  onChangeFieldName,
  onAddField,
  onMove,
  onRemove,
}: DeckFieldsPanelProps) {
  const palette = usePalette();
  const [expanded, setExpanded] = useState(false);
  const [face, setFace] = useState<CardFaceTab>('front');

  const toggle = useCallback(() => {
    setExpanded((open) => !open);
  }, []);

  const showFront = useCallback(() => setFace('front'), []);
  const showBack = useCallback(() => setFace('back'), []);

  const slots = useMemo(() => slotsForFace(fields, recipe, face), [face, fields, recipe]);

  return (
    <View style={styles.fieldsPanel}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={toggle}
        style={({ pressed }) => [styles.fieldsDisclosure, pressed ? styles.pressed : undefined]}
      >
        <SymbolView
          name={(expanded ? 'chevron.down' : 'chevron.right') as 'plus'}
          size={14}
          tintColor={palette.secondary}
          fallback={<Text style={styles.meta}>{expanded ? '▾' : '▸'}</Text>}
        />
        <Text style={styles.fieldsDisclosureTitle}>Fields</Text>
        {expanded ? null : (
          <Text style={styles.fieldsDisclosureSummary} numberOfLines={1}>
            {summaryLine(recipe)}
          </Text>
        )}
      </Pressable>

      {expanded ? (
        <View style={styles.fieldsExpanded}>
          <View style={styles.faceTabRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: face === 'front' }}
              onPress={showFront}
              style={[styles.faceTab, face === 'front' ? styles.faceTabSelected : undefined]}
            >
              <Text style={face === 'front' ? styles.faceTabTextSelected : styles.faceTabText}>Front</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: face === 'back' }}
              onPress={showBack}
              style={[styles.faceTab, face === 'back' ? styles.faceTabSelected : undefined]}
            >
              <Text style={face === 'back' ? styles.faceTabTextSelected : styles.faceTabText}>Back</Text>
            </Pressable>
          </View>

          <View style={styles.stack}>
            {slots.map((name, index) => (
              <SlotRow
                key={`${face}-${name}`}
                name={name}
                index={index}
                count={slots.length}
                styles={styles}
                onMove={onMove}
                onRemove={onRemove}
              />
            ))}
          </View>

          {face === 'front' ? (
            <>
              <TextInput
                value={fieldName}
                onChangeText={onChangeFieldName}
                onSubmitEditing={onAddField}
                style={styles.input}
                placeholder="Add a field"
                placeholderTextColor={palette.secondary}
                autoCapitalize="none"
              />
              {fieldError ? <Text style={styles.error}>{fieldError}</Text> : null}
              <Button label="Add field" onPress={onAddField} styles={styles} />
              <Text style={styles.meta}>Text slots for now. Richer types later.</Text>
            </>
          ) : (
            <Text style={styles.meta}>
              Back primary is the answer field from the recipe. Add extras on Front; change mapping in Change recipe.
            </Text>
          )}
        </View>
      ) : null}
    </View>
  );
});
