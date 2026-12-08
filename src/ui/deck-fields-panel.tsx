// A+B Fields chrome: collapsed summary, inline Front | Back slots.
// Face headings (recipe prompt/answer) are renamable but locked in place and not removable.
// Extra fields are renamable, removable, and reorderable via drag handle among themselves.

import { SymbolView } from 'expo-symbols';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import type { Recipe } from '@/domain';
import { isFaceHeading, MAX_FIELDS } from '@/domain';
import { usePalette, type AppStyles } from '@/ui/theme';

export type CardFaceTab = 'front' | 'back';

const ROW_HEIGHT = 52;

function slotsForFace(fields: readonly string[], recipe: Recipe, face: CardFaceTab): string[] {
  const primary = face === 'front' ? recipe.promptField : recipe.answerField;
  const otherFace = face === 'front' ? recipe.answerField : recipe.promptField;
  // Extras (hints, cues, …) sit under the face heading on both Front and Back.
  const extras = fields.filter((name) => name !== primary && name !== otherFace);
  return primary ? [primary, ...extras] : [...extras];
}

function summaryLine(recipe: Recipe): string {
  return `Front · ${recipe.promptField} / Back · ${recipe.answerField}`;
}

const HeadingSlot = memo(function HeadingSlot({
  name,
  styles,
  onRename,
}: {
  name: string;
  styles: AppStyles;
  onRename: (from: string, next: string) => boolean;
}) {
  const [draft, setDraft] = useState(name);
  useEffect(() => {
    setDraft(name);
  }, [name]);
  const commit = useCallback(() => {
    if (draft.trim() === name) {
      setDraft(name);
      return;
    }
    if (!onRename(name, draft)) {
      setDraft(name);
    }
  }, [draft, name, onRename]);

  return (
    <View style={styles.fieldSlotRow}>
      <View style={styles.fieldSlotLock}>
        <SymbolView
          name={'lock.fill' as 'plus'}
          size={12}
          tintColor={styles.meta.color}
          fallback={<Text style={styles.meta}>•</Text>}
        />
      </View>
      <TextInput
        accessibilityLabel={`Rename heading ${name}`}
        value={draft}
        onChangeText={setDraft}
        onEndEditing={commit}
        onSubmitEditing={commit}
        style={styles.fieldNameInputHeading}
        autoCapitalize="words"
      />
      <View style={styles.typeChip}>
        <Text style={styles.typeChipText}>Text</Text>
      </View>
    </View>
  );
});

const ExtraSlot = memo(function ExtraSlot({
  name,
  index,
  count,
  styles,
  onRename,
  tested,
  onRemove,
  onToggleTest,
  onDragReorder,
}: {
  name: string;
  index: number;
  count: number;
  tested: boolean;
  styles: AppStyles;
  onRename: (from: string, next: string) => boolean;
  onRemove: (name: string) => void;
  onToggleTest: (name: string, tested: boolean) => void;
  onDragReorder: (fromIndex: number, toIndex: number) => void;
}) {
  const palette = usePalette();
  const [draft, setDraft] = useState(name);
  useEffect(() => {
    setDraft(name);
  }, [name]);
  const translateY = useSharedValue(0);
  const dragging = useSharedValue(0);

  const commit = useCallback(() => {
    if (draft.trim() === name) {
      setDraft(name);
      return;
    }
    if (!onRename(name, draft)) {
      setDraft(name);
    }
  }, [draft, name, onRename]);

  const remove = useCallback(() => onRemove(name), [name, onRemove]);
  const toggleTest = useCallback(() => onToggleTest(name, !tested), [name, onToggleTest, tested]);

  const applyReorder = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (fromIndex !== toIndex) onDragReorder(fromIndex, toIndex);
    },
    [onDragReorder],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activateAfterLongPress(120)
        .onStart(() => {
          dragging.value = 1;
        })
        .onUpdate((event) => {
          translateY.value = event.translationY;
        })
        .onEnd((event) => {
          const delta = Math.round(event.translationY / ROW_HEIGHT);
          const toIndex = Math.max(0, Math.min(count - 1, index + delta));
          translateY.value = withSpring(0);
          dragging.value = 0;
          runOnJS(applyReorder)(index, toIndex);
        })
        .onFinalize(() => {
          translateY.value = withSpring(0);
          dragging.value = 0;
        }),
    [applyReorder, count, dragging, index, translateY],
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    zIndex: dragging.value ? 2 : 0,
    opacity: dragging.value ? 0.92 : 1,
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.fieldSlotRow, animatedStyle]}>
        <View style={styles.fieldSlotReorder} accessibilityLabel={`Drag to reorder ${name}`}>
          <SymbolView
            name={'line.3.horizontal' as 'plus'}
            size={16}
            tintColor={palette.secondary}
            fallback={<Text style={styles.meta}>≡</Text>}
          />
        </View>
        <TextInput
          accessibilityLabel={`Rename field ${name}`}
          value={draft}
          onChangeText={setDraft}
          onEndEditing={commit}
          onSubmitEditing={commit}
          style={styles.fieldNameInput}
          autoCapitalize="none"
        />
        <Pressable accessibilityRole="button" accessibilityState={{ selected: tested }} onPress={toggleTest} style={styles.typeChip}>
          <Text style={styles.typeChipText}>{tested ? 'Test' : 'Context'}</Text>
        </Pressable>
        <Pressable accessibilityLabel={`Remove ${name}`} accessibilityRole="button" onPress={remove} style={styles.smallHit}>
          <SymbolView
            name={'trash' as 'plus'}
            size={16}
            tintColor={palette.danger}
            fallback={<Text style={styles.dangerText}>✕</Text>}
          />
        </Pressable>
      </Animated.View>
    </GestureDetector>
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
  onRename: (from: string, next: string) => boolean;
  onReorderExtras: (orderedExtras: string[]) => void;
  onRemove: (name: string) => void;
  tested: Readonly<Record<string, boolean>>;
  onToggleTest: (name: string, tested: boolean) => void;
};

export const DeckFieldsPanel = memo(function DeckFieldsPanel({
  fields,
  recipe,
  styles,
  fieldName,
  fieldError,
  onChangeFieldName,
  onAddField,
  onRename,
  onReorderExtras,
  onRemove,
  tested,
  onToggleTest,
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
  const extras = useMemo(
    () => fields.filter((name) => !isFaceHeading(recipe, name)),
    [fields, recipe],
  );

  const onDragReorder = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex) return;
      const next = [...extras];
      const [item] = next.splice(fromIndex, 1);
      if (item === undefined) return;
      next.splice(toIndex, 0, item);
      onReorderExtras(next);
    },
    [extras, onReorderExtras],
  );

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
            {slots.map((name) => {
              if (isFaceHeading(recipe, name)) {
                return <HeadingSlot key={`heading-${name}`} name={name} styles={styles} onRename={onRename} />;
              }
              const extraIndex = extras.indexOf(name);
              return (
                <ExtraSlot
                  key={`extra-${name}`}
                  name={name}
                  index={extraIndex}
                  count={extras.length}
                  styles={styles}
                  onRename={onRename}
                  tested={tested[name] === true}
                  onRemove={onRemove}
                  onToggleTest={onToggleTest}
                  onDragReorder={onDragReorder}
                />
              );
            })}
          </View>

          <TextInput
            value={fieldName}
            onChangeText={onChangeFieldName}
            onSubmitEditing={onAddField}
            style={styles.input}
            placeholder="Hint, cue, or extra field"
            placeholderTextColor={palette.secondary}
            autoCapitalize="none"
          />
          {fieldError ? <Text style={styles.error}>{fieldError}</Text> : null}
          <Pressable
            accessibilityRole="button"
            onPress={onAddField}
            style={({ pressed }) => [styles.addFieldDashed, pressed ? styles.pressed : undefined]}
          >
            <SymbolView
              name={'plus' as 'plus'}
              size={16}
              tintColor={palette.tabActive}
              fallback={<Text style={styles.faceTabTextSelected}>+</Text>}
            />
            <Text style={styles.addFieldDashedText}>Add field</Text>
          </Pressable>
          <Text style={styles.meta}>
            {fields.length} / {MAX_FIELDS} fields. Headings are tested. An extra stays context until you mark it Test — tags are separate and are never asked.
          </Text>
        </View>
      ) : null}
    </View>
  );
});
