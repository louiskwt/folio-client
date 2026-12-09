// Notes-page card edit. Front/Back maps to recipe prompt/answer fields (see src/domain/faces.ts).
// TODO(karl): Confirm Front↔prompt / Back↔answer on a remixed HKDSE card before adding more face rules.
// A highlighted span is offered on the toolbar and saved only after confirm. The field stays a TextInput.
// Saved spans, and the live selection, are painted behind the glyphs so the mark is visible after the caret moves.

import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { syncPublicDeck } from '@/api/discovery';
import { faceForField, fieldForFace, MAX_WORDS, valuesForFields, wordCount, type CardFace, type Recipe } from '@/domain';
import { deleteCard, getCard, getDeckDetail, saveCard } from '@/db/decks';
import {
  addCardTag,
  addSpanTarget,
  listCardTags,
  listFieldSpans,
  relatedCards,
  removeCardTag,
  type CardTagRow,
  type RelatedCard,
} from '@/db/memory';
import { FieldSelectSheet } from '@/ui/field-select-sheet';
import { headerCtaItems } from '@/ui/header-cta';
import { routeParam } from '@/ui/route-param';
import { fonts, radii, space, useAppStyles, usePalette, type AppStyles } from '@/ui/theme';

type Boot = {
  missing: boolean;
  fields: string[];
  recipe: Recipe | null;
  values: Record<string, string>;
  activeField: string;
};

type Saved = { id: string } | { error: string };

type RecallNote = { kind: 'saved' | 'error'; text: string } | null;

function bootCard(id: string, cardId: string, isNew: boolean): Boot {
  const detail = getDeckDetail(id);
  if (!detail) {
    return { missing: true, fields: [], recipe: null, values: {}, activeField: '' };
  }
  if (isNew) {
    return {
      missing: false,
      fields: detail.fields,
      recipe: detail.recipe,
      values: valuesForFields({}, detail.fields),
      activeField: detail.recipe.promptField,
    };
  }
  const card = getCard(cardId);
  if (!card) {
    return { missing: true, fields: [], recipe: null, values: {}, activeField: '' };
  }
  return {
    missing: false,
    fields: detail.fields,
    recipe: detail.recipe,
    values: valuesForFields(card.values, detail.fields),
    activeField: detail.recipe.promptField,
  };
}

function displaySpan(span: string): string {
  const flat = span.replace(/\s+/g, ' ').trim();
  if (flat.length <= 42) return flat;
  return `${flat.slice(0, 41)}…`;
}

type Range = { start: number; end: number };

type Mark = { start: number; text: string; mark: boolean };

/** Same match as session blanking: a single word stays inside its boundary; a phrase matches the text. */
function rangesForSpan(text: string, span: string): Range[] {
  const trimmed = span.trim();
  if (!trimmed || !text) return [];
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern =
    trimmed.length >= 2 && !trimmed.includes(' ') ? new RegExp(`\\b${escaped}\\b`, 'gi') : new RegExp(escaped, 'gi');
  const ranges: Range[] = [];
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    if (match[0].length === 0) continue;
    ranges.push({ start, end: start + match[0].length });
  }
  return ranges;
}

function trimmedSelection(text: string, start: number, end: number): Range | null {
  if (start === end) return null;
  const from = Math.max(0, Math.min(start, end));
  const to = Math.min(text.length, Math.max(start, end));
  const slice = text.slice(from, to);
  const leading = slice.length - slice.trimStart().length;
  const trailing = slice.length - slice.trimEnd().length;
  const rangeStart = from + leading;
  const rangeEnd = to - trailing;
  if (rangeEnd <= rangeStart) return null;
  return { start: rangeStart, end: rangeEnd };
}

function mergeRanges(ranges: Range[]): Range[] {
  ranges.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: Range[] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (!last || range.start > last.end) {
      merged.push({ start: range.start, end: range.end });
      continue;
    }
    if (range.end > last.end) last.end = range.end;
  }
  return merged;
}

function recallMarks(text: string, spans: readonly string[], selection: { start: number; end: number }): Mark[] {
  const ranges: Range[] = [];
  for (const span of spans) {
    const found = rangesForSpan(text, span);
    for (const range of found) ranges.push(range);
  }
  const live = trimmedSelection(text, selection.start, selection.end);
  if (live) ranges.push(live);
  const merged = mergeRanges(ranges);
  if (merged.length === 0) return [];
  const parts: Mark[] = [];
  let cursor = 0;
  for (const range of merged) {
    if (range.start > cursor) {
      parts.push({ start: cursor, text: text.slice(cursor, range.start), mark: false });
    }
    parts.push({ start: range.start, text: text.slice(range.start, range.end), mark: true });
    cursor = range.end;
  }
  if (cursor < text.length) parts.push({ start: cursor, text: text.slice(cursor), mark: false });
  return parts;
}

export default function CardEditScreen() {
  const styles = useAppStyles();
  const palette = usePalette();
  const scheme = useColorScheme();
  const recallWash = scheme === 'dark' ? '#626480' : '#c9cdea';
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; cardId: string }>();
  const id = routeParam(params.id);
  const cardId = routeParam(params.cardId);
  const isNew = cardId === 'new';

  const boot = useMemo(() => bootCard(id, cardId, isNew), [cardId, id, isNew]);
  const [values, setValues] = useState(boot.values);
  const [activeField, setActiveField] = useState(boot.activeField);
  const [fieldPickerOpen, setFieldPickerOpen] = useState(false);
  const [valuesKey, setValuesKey] = useState(cardId);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const selectionRef = useRef(selection);
  const [tags, setTags] = useState<CardTagRow[]>(() => (isNew ? [] : listCardTags(cardId)));
  const [related, setRelated] = useState<RelatedCard[]>(() => (isNew ? [] : relatedCards(cardId)));
  const [tagDraft, setTagDraft] = useState('');
  const [tagError, setTagError] = useState<string | null>(null);
  const [tagSheetOpen, setTagSheetOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [recallNote, setRecallNote] = useState<RecallNote>(null);
  const [savedId, setSavedId] = useState(cardId);
  const [spanKey, setSpanKey] = useState(`${cardId}\0${boot.activeField}`);
  const [spans, setSpans] = useState<string[]>(() => (isNew ? [] : listFieldSpans(cardId, boot.activeField)));

  if (valuesKey !== cardId) {
    setValuesKey(cardId);
    setValues(boot.values);
    setActiveField(boot.activeField);
    setSavedId(cardId);
    setTags(cardId === 'new' ? [] : listCardTags(cardId));
    setRelated(cardId === 'new' ? [] : relatedCards(cardId));
    setTagDraft('');
    setTagError(null);
    setTagSheetOpen(false);
    setRecallNote(null);
    selectionRef.current = { start: 0, end: 0 };
    setSelection(selectionRef.current);
    setFormError(null);
    setSpanKey(`${cardId}\0${boot.activeField}`);
    setSpans(cardId === 'new' ? [] : listFieldSpans(cardId, boot.activeField));
  }

  const nextSpanKey = `${savedId}\0${activeField}`;
  if (spanKey !== nextSpanKey) {
    setSpanKey(nextSpanKey);
    setSpans(listFieldSpans(savedId, activeField));
  }

  const face: CardFace = useMemo(() => {
    if (!boot.recipe) return 'front';
    return faceForField(boot.recipe, activeField) ?? 'front';
  }, [activeField, boot.recipe]);

  const otherFace: CardFace = face === 'front' ? 'back' : 'front';
  const fieldValue = values[activeField] ?? '';
  const highlighted = fieldValue.slice(selection.start, selection.end).trim();
  const marks = recallMarks(fieldValue, spans, selection);

  const setActiveValue = useCallback(
    (text: string) => {
      if (!activeField) return;
      setValues((current) => ({ ...current, [activeField]: text }));
    },
    [activeField],
  );

  const persist = useCallback((): Saved => {
    const saved = saveCard(id, savedId, values);
    if (!saved.ok) {
      setFormError(saved.error);
      return { error: saved.error };
    }
    setFormError(null);
    if (saved.id !== savedId) {
      setSavedId(saved.id);
    }
    syncPublicDeck(id);
    return { id: saved.id };
  }, [id, savedId, values]);

  const save = useCallback(() => {
    if ('error' in persist()) return;
    router.back();
  }, [persist]);

  const openPreview = useCallback(() => {
    const saved = persist();
    if ('error' in saved) return;
    if (isNew && saved.id !== cardId) {
      router.replace({ pathname: '/deck/[id]/card/[cardId]', params: { id, cardId: saved.id } });
    }
    router.push(`/deck/${id}/card/${saved.id}/preview` as Href);
  }, [cardId, id, isNew, persist]);

  const confirmRecall = useCallback(() => {
    const saved = persist();
    if ('error' in saved || !activeField) {
      if ('error' in saved) setRecallNote({ kind: 'error', text: saved.error });
      return;
    }
    const text = (values[activeField] ?? '').slice(selection.start, selection.end).trim();
    const result = addSpanTarget(id, saved.id, activeField, text);
    if (!result.ok) {
      setRecallNote({ kind: 'error', text: result.error });
      return;
    }
    setRecallNote({ kind: 'saved', text: `Recalling “${displaySpan(text)}”` });
    setSpanKey(`${saved.id}\0${activeField}`);
    setSpans(listFieldSpans(saved.id, activeField));
  }, [activeField, id, persist, selection.end, selection.start, values]);

  const onSelectionChange = useCallback((start: number, end: number) => {
    const current = selectionRef.current;
    if (current.start === start && current.end === end) return;
    selectionRef.current = { start, end };
    setSelection(selectionRef.current);
    setRecallNote(null);
  }, []);

  const addTag = useCallback(() => {
    const saved = persist();
    if ('error' in saved) {
      setTagError(saved.error);
      return;
    }
    const result = addCardTag(saved.id, tagDraft);
    if (!result.ok) {
      setTagError(result.error);
      return;
    }
    setTagDraft('');
    setTagError(null);
    setTags(listCardTags(saved.id));
    setRelated(relatedCards(saved.id));
  }, [persist, tagDraft]);

  const dropTag = useCallback(
    (tagId: string) => {
      removeCardTag(savedId, tagId);
      setTags(listCardTags(savedId));
      setRelated(relatedCards(savedId));
    },
    [savedId],
  );

  const confirmDelete = useCallback(() => {
    Alert.alert('Delete this card?', 'Attempts on this card are removed with it.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteCard(id, cardId);
          syncPublicDeck(id);
          router.back();
        },
      },
    ]);
  }, [cardId, id]);

  const pickField = useCallback(() => {
    if (boot.fields.length === 0) return;
    setFieldPickerOpen(true);
  }, [boot.fields.length]);

  const selectField = useCallback((field: string) => {
    setActiveField(field);
    setFieldPickerOpen(false);
    selectionRef.current = { start: 0, end: 0 };
    setSelection(selectionRef.current);
    setRecallNote(null);
  }, []);

  const dismissFieldPicker = useCallback(() => {
    setFieldPickerOpen(false);
  }, []);

  const insertNewline = useCallback(() => {
    if (!activeField) return;
    setValues((current) => ({
      ...current,
      [activeField]: `${current[activeField] ?? ''}\n`,
    }));
  }, [activeField]);

  const setFace = useCallback(
    (next: CardFace) => {
      if (!boot.recipe) return;
      setActiveField(fieldForFace(boot.recipe, next));
      selectionRef.current = { start: 0, end: 0 };
      setSelection(selectionRef.current);
      setRecallNote(null);
    },
    [boot.recipe],
  );

  const openTagSheet = useCallback(() => {
    setTagError(null);
    setTagSheetOpen(true);
  }, []);

  const closeTagSheet = useCallback(() => {
    setTagSheetOpen(false);
  }, []);

  const changeTagDraft = useCallback((text: string) => {
    setTagDraft(text);
    setTagError(null);
  }, []);

  const openRelated = useCallback(
    (card: RelatedCard) => {
      setTagSheetOpen(false);
      router.push({ pathname: '/deck/[id]/card/[cardId]', params: { id: card.deckId, cardId: card.cardId } });
    },
    [],
  );

  if (boot.missing) {
    return (
      <View style={styles.screen}>
        <View style={styles.listContent}>
          <Text style={styles.body}>This card is not on the phone.</Text>
        </View>
      </View>
    );
  }

  const otherLabel = otherFace === 'front' ? 'Front' : 'Back';
  const otherMark = otherFace === 'front' ? 'F' : 'B';
  const recallLine = recallNote ? recallNote.text : highlighted ? `Recall “${displaySpan(highlighted)}”?` : null;
  const canConfirmRecall = recallNote === null && highlighted.length > 0;

  return (
    <>
      <Stack.Screen
        options={{
          title: isNew ? 'New card' : 'Edit card',
          // Custom item + hidesSharedBackground: iOS 26 otherwise wraps us in a second glass pill.
          unstable_headerRightItems: () => headerCtaItems('Save', save),
        }}
      />
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={88}
      >
        <ScrollView
          style={styles.screen}
          contentContainerStyle={layout.editor}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <Text style={styles.notesFieldTitle}>{activeField || '…'}</Text>
          <View>
            {marks.length > 0 ? (
              <Text accessible={false} pointerEvents="none" style={[styles.notesInput, layout.mirror]}>
                {marks.map((part) =>
                  part.mark ? (
                    <Text key={part.start} style={{ backgroundColor: recallWash }}>
                      {part.text}
                    </Text>
                  ) : (
                    <Text key={part.start}>{part.text}</Text>
                  ),
                )}
              </Text>
            ) : null}
            <TextInput
              accessibilityLabel={`${activeField} value`}
              cursorColor={palette.text}
              multiline
              onChangeText={setActiveValue}
              onSelectionChange={(event) =>
                onSelectionChange(event.nativeEvent.selection.start, event.nativeEvent.selection.end)
              }
              placeholder={`Write ${activeField || 'here'}…`}
              placeholderTextColor={palette.secondary}
              scrollEnabled={false}
              selectionColor="transparent"
              style={[styles.notesInput, layout.fieldInput, marks.length > 0 ? layout.fieldHidden : null]}
              value={fieldValue}
            />
          </View>
          <Text style={wordCount(fieldValue) > MAX_WORDS ? styles.error : styles.meta}>
            {wordCount(fieldValue)} / {MAX_WORDS} words
          </Text>
          {formError ? <Text style={styles.error}>{formError}</Text> : null}
        </ScrollView>

        <View
          style={[
            layout.bar,
            {
              backgroundColor: palette.surface,
              borderTopColor: palette.border,
              paddingBottom: Math.max(insets.bottom, 8),
            },
          ]}
        >
          {tags.length > 0 ? (
            <ScrollView
              horizontal
              keyboardShouldPersistTaps="handled"
              showsHorizontalScrollIndicator={false}
              style={layout.chips}
              contentContainerStyle={layout.chipContent}
            >
              {tags.map((tag) => (
                <Pressable
                  key={tag.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove tag ${tag.name}`}
                  onPress={() => dropTag(tag.id)}
                  style={styles.chip}
                >
                  <Text style={styles.chipLabel}>{tag.name} ×</Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
          {recallLine ? (
            <View style={layout.recallRow}>
              <Text
                style={[recallNote?.kind === 'error' ? styles.error : styles.meta, layout.recallText]}
                numberOfLines={2}
              >
                {recallLine}
              </Text>
              {canConfirmRecall ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Recall ${displaySpan(highlighted)}`}
                  onPress={confirmRecall}
                  style={({ pressed }) => [
                    layout.confirm,
                    { backgroundColor: pressed ? palette.ctaPressed : palette.cta },
                  ]}
                >
                  <Text style={[styles.headerCtaText, layout.confirmText]}>Confirm</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
          <View style={[styles.toolbar, layout.actions]}>
            {isNew ? null : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete card"
                onPress={confirmDelete}
                style={[styles.toolbarItem, layout.action]}
              >
                <SymbolView
                  name="trash"
                  size={20}
                  tintColor={palette.danger}
                  fallback={<Text style={{ color: palette.danger, fontSize: 16 }}>×</Text>}
                />
                <Text style={[styles.toolbarLabel, { color: palette.danger }]} numberOfLines={1}>
                  Delete
                </Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" onPress={pickField} style={[styles.toolbarItem, layout.action]}>
              <SymbolView
                name="text.justify.left"
                size={20}
                tintColor={palette.secondary}
                fallback={<Text style={{ color: palette.secondary }}>Aa</Text>}
              />
              <Text style={styles.toolbarLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                Text field
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={insertNewline} style={[styles.toolbarItem, layout.action]}>
              <SymbolView
                name="return"
                size={20}
                tintColor={palette.secondary}
                fallback={<Text style={{ color: palette.secondary }}>↵</Text>}
              />
              <Text style={styles.toolbarLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                New line
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Show ${otherLabel}`}
              onPress={() => setFace(otherFace)}
              style={[styles.toolbarItem, layout.action]}
            >
              <Text style={{ color: palette.secondary, fontSize: 16 }}>{otherMark}</Text>
              <Text style={styles.toolbarLabel} numberOfLines={1}>
                {otherLabel}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={openTagSheet} style={[styles.toolbarItem, layout.action]}>
              <SymbolView
                name="tag"
                size={20}
                tintColor={palette.secondary}
                fallback={<Text style={{ color: palette.secondary }}>#</Text>}
              />
              <Text style={styles.toolbarLabel} numberOfLines={1}>
                Tags
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={openPreview} style={[styles.toolbarItem, layout.action]}>
              <SymbolView
                name="eye"
                size={20}
                tintColor={palette.secondary}
                fallback={<Text style={{ color: palette.secondary }}>▣</Text>}
              />
              <Text style={styles.toolbarLabel} numberOfLines={1}>
                Preview
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      <FieldSelectSheet
        visible={fieldPickerOpen}
        title="Text field"
        fields={boot.fields}
        styles={styles}
        onSelect={selectField}
        onCancel={dismissFieldPicker}
      />
      <TagSheet
        visible={tagSheetOpen}
        draft={tagDraft}
        error={tagError}
        related={related}
        styles={styles}
        onChangeDraft={changeTagDraft}
        onAdd={addTag}
        onClose={closeTagSheet}
        onOpenRelated={openRelated}
      />
    </>
  );
}

type TagSheetProps = {
  visible: boolean;
  draft: string;
  error: string | null;
  related: RelatedCard[];
  styles: AppStyles;
  onChangeDraft: (value: string) => void;
  onAdd: () => void;
  onClose: () => void;
  onOpenRelated: (card: RelatedCard) => void;
};

function TagSheet({ visible, draft, error, related, styles, onChangeDraft, onAdd, onClose, onOpenRelated }: TagSheetProps) {
  const palette = usePalette();

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={layout.sheetFill}>
        <View style={layout.sheetScrim}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss tags"
            onPress={onClose}
            style={StyleSheet.absoluteFill}
          />
          <View
            accessibilityViewIsModal
            style={[
              layout.sheetCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={layout.sheetScroll}
              contentContainerStyle={layout.sheetScrollContent}
              bounces={false}
            >
              <Text style={[styles.label, layout.sheetTitle, { color: palette.secondary }]}>Tags</Text>
              <Text style={[styles.meta, layout.sheetMeta]}>Tags link related cards. They are not tested.</Text>
              <View style={layout.tagRow}>
                <TextInput
                  accessibilityLabel="Tag"
                  autoCapitalize="none"
                  autoFocus
                  onChangeText={onChangeDraft}
                  onSubmitEditing={onAdd}
                  placeholder="Add a tag"
                  placeholderTextColor={palette.secondary}
                  style={[styles.input, layout.tagInput]}
                  value={draft}
                />
                <Pressable accessibilityRole="button" onPress={onAdd} style={[styles.typeChip, layout.tagAdd]}>
                  <Text style={styles.typeChipText}>Add</Text>
                </Pressable>
              </View>
              {error ? <Text style={styles.error}>{error}</Text> : null}
              {related.length > 0 ? (
                <View style={layout.related}>
                  <Text style={styles.label}>Related</Text>
                  {related.map((card) => (
                    <Pressable key={card.cardId} accessibilityRole="button" onPress={() => onOpenRelated(card)}>
                      <Text style={styles.body} numberOfLines={1}>
                        {card.preview}
                      </Text>
                      <Text style={styles.meta}>{card.deckTitle}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </ScrollView>
            <Pressable accessibilityRole="button" accessibilityLabel="Done" onPress={onClose} style={layout.done}>
              <Text style={[styles.headerAction, { color: palette.tabActive }]}>Done</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const layout = StyleSheet.create({
  editor: {
    flexGrow: 1,
    paddingBottom: 24,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  mirror: {
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  fieldInput: {
    backgroundColor: 'transparent',
  },
  fieldHidden: {
    color: 'transparent',
  },
  bar: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  chips: {
    flexGrow: 0,
  },
  chipContent: {
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingTop: space.sm,
  },
  recallRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingTop: space.sm,
  },
  recallText: {
    flex: 1,
  },
  confirm: {
    alignItems: 'center',
    borderRadius: radii.pill,
    justifyContent: 'center',
    minHeight: 32,
    paddingHorizontal: space.md,
  },
  confirmText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
  },
  actions: {
    borderTopWidth: 0,
    paddingBottom: 0,
  },
  action: {
    flex: 1,
    minWidth: 0,
  },
  sheetFill: {
    flex: 1,
  },
  sheetScrim: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: space.xl,
  },
  sheetCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: space.sm,
    maxWidth: 360,
    paddingBottom: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    width: '100%',
  },
  sheetTitle: {
    fontSize: 15,
    marginBottom: 0,
    textAlign: 'center',
  },
  sheetMeta: {
    textAlign: 'center',
  },
  tagRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.sm,
    marginTop: space.xs,
  },
  tagInput: {
    flex: 1,
  },
  tagAdd: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: space.md,
  },
  sheetScroll: {
    flexGrow: 0,
    maxHeight: 420,
  },
  sheetScrollContent: {
    gap: space.sm,
  },
  related: {
    gap: space.sm,
    marginTop: space.sm,
  },
  done: {
    alignItems: 'center',
    marginTop: space.xs,
    minHeight: 44,
    justifyContent: 'center',
  },
});
