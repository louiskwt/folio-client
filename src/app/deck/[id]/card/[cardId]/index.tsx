// Notes-page card edit. Front/Back maps to recipe prompt/answer fields (see src/domain/faces.ts).
// TODO(karl): Confirm Front↔prompt / Back↔answer on a remixed HKDSE card before adding more face rules.

import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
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
  relatedCards,
  removeCardTag,
  type CardTagRow,
  type RelatedCard,
} from '@/db/memory';
import { FieldSelectSheet } from '@/ui/field-select-sheet';
import { headerCtaItems } from '@/ui/header-cta';
import { routeParam } from '@/ui/route-param';
import { useAppStyles, usePalette } from '@/ui/theme';

type Boot = {
  missing: boolean;
  fields: string[];
  recipe: Recipe | null;
  values: Record<string, string>;
  activeField: string;
};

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

export default function CardEditScreen() {
  const styles = useAppStyles();
  const palette = usePalette();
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
  const [tags, setTags] = useState<CardTagRow[]>(() => (isNew ? [] : listCardTags(cardId)));
  const [related, setRelated] = useState<RelatedCard[]>(() => (isNew ? [] : relatedCards(cardId)));
  const [tagDraft, setTagDraft] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState(cardId);

  if (valuesKey !== cardId) {
    setValuesKey(cardId);
    setValues(boot.values);
    setActiveField(boot.activeField);
    setSavedId(cardId);
    setTags(cardId === 'new' ? [] : listCardTags(cardId));
    setRelated(cardId === 'new' ? [] : relatedCards(cardId));
  }

  const face: CardFace = useMemo(() => {
    if (!boot.recipe) return 'front';
    return faceForField(boot.recipe, activeField) ?? 'front';
  }, [activeField, boot.recipe]);

  const setActiveValue = useCallback(
    (text: string) => {
      if (!activeField) return;
      setValues((current) => ({ ...current, [activeField]: text }));
    },
    [activeField],
  );

  const persist = useCallback((): string | null => {
    const saved = saveCard(id, savedId, values);
    if (!saved.ok) {
      setFormError(saved.error);
      return null;
    }
    setFormError(null);
    if (saved.id !== savedId) {
      setSavedId(saved.id);
    }
    syncPublicDeck(id);
    return saved.id;
  }, [id, savedId, values]);

  const save = useCallback(() => {
    if (!persist()) return;
    router.back();
  }, [persist]);

  const openPreview = useCallback(() => {
    const nextId = persist();
    if (!nextId) return;
    if (isNew && nextId !== cardId) {
      router.replace({ pathname: '/deck/[id]/card/[cardId]', params: { id, cardId: nextId } });
    }
    router.push(`/deck/${id}/card/${nextId}/preview` as Href);
  }, [cardId, id, isNew, persist]);

  const recallSelection = useCallback(() => {
    const nextId = persist();
    if (!nextId || !activeField) return;
    const text = (values[activeField] ?? '').slice(selection.start, selection.end);
    const result = addSpanTarget(id, nextId, activeField, text);
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    setFormError(null);
  }, [activeField, id, persist, selection.end, selection.start, values]);

  const addTag = useCallback(() => {
    const nextId = persist();
    if (!nextId) return;
    const result = addCardTag(nextId, tagDraft);
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    setTagDraft('');
    setFormError(null);
    setTags(listCardTags(nextId));
    setRelated(relatedCards(nextId));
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
    },
    [boot.recipe],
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
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <Text style={styles.notesFieldTitle}>{activeField || '…'}</Text>
          <TextInput
            accessibilityLabel={`${activeField} value`}
            multiline
            onChangeText={setActiveValue}
            onSelectionChange={(event) => setSelection(event.nativeEvent.selection)}
            placeholder={`Write ${activeField || 'here'}…`}
            placeholderTextColor={palette.secondary}
            style={styles.notesInput}
            value={values[activeField] ?? ''}
          />
          <Text style={wordCount(values[activeField] ?? '') > MAX_WORDS ? styles.error : styles.meta}>
            {wordCount(values[activeField] ?? '')} / {MAX_WORDS} words
          </Text>
          {formError ? <Text style={styles.error}>{formError}</Text> : null}
          <Text style={[styles.label, { marginTop: 20 }]}>Tags</Text>
          <Text style={styles.meta}>Tags link related cards. They are not tested.</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            {tags.map((tag) => (
              <Pressable key={tag.id} accessibilityRole="button" onPress={() => dropTag(tag.id)} style={styles.chip}>
                <Text style={styles.chipLabel}>{tag.name} ×</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <TextInput
              accessibilityLabel="Tag"
              autoCapitalize="none"
              onChangeText={setTagDraft}
              onSubmitEditing={addTag}
              placeholder="Add a tag"
              placeholderTextColor={palette.secondary}
              style={[styles.input, { flex: 1 }]}
              value={tagDraft}
            />
            <Pressable accessibilityRole="button" onPress={addTag} style={styles.typeChip}>
              <Text style={styles.typeChipText}>Add</Text>
            </Pressable>
          </View>
          {related.length > 0 ? (
            <View style={{ marginTop: 16, gap: 8 }}>
              <Text style={styles.label}>Related</Text>
              {related.map((card) => (
                <Pressable
                  key={card.cardId}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({ pathname: '/deck/[id]/card/[cardId]', params: { id: card.deckId, cardId: card.cardId } })
                  }
                >
                  <Text style={styles.body} numberOfLines={1}>
                    {card.preview}
                  </Text>
                  <Text style={styles.meta}>{card.deckTitle}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {isNew ? null : (
            <Pressable onPress={confirmDelete} style={{ marginTop: 24 }}>
              <Text style={styles.dangerText}>Delete card</Text>
            </Pressable>
          )}
        </ScrollView>

        <View style={[styles.toolbar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
          <Pressable accessibilityRole="button" onPress={pickField} style={styles.toolbarItem}>
            <SymbolView
              name="text.justify.left"
              size={20}
              tintColor={palette.secondary}
              fallback={<Text style={{ color: palette.secondary }}>Aa</Text>}
            />
            <Text style={styles.toolbarLabel}>Text field</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={recallSelection} style={styles.toolbarItem}>
            <Text style={{ color: palette.tabActive, fontSize: 16 }}>R</Text>
            <Text style={[styles.toolbarLabel, { color: palette.tabActive }]}>Recall</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={insertNewline} style={styles.toolbarItem}>
            <SymbolView
              name="return"
              size={20}
              tintColor={palette.secondary}
              fallback={<Text style={{ color: palette.secondary }}>↵</Text>}
            />
            <Text style={styles.toolbarLabel}>New line</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: face === 'front' }}
            onPress={() => setFace('front')}
            style={styles.toolbarItem}
          >
            <Text style={{ color: face === 'front' ? palette.tabActive : palette.secondary, fontSize: 16 }}>F</Text>
            <Text style={[styles.toolbarLabel, face === 'front' ? { color: palette.tabActive } : null]}>Front</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: face === 'back' }}
            onPress={() => setFace('back')}
            style={styles.toolbarItem}
          >
            <Text style={{ color: face === 'back' ? palette.tabActive : palette.secondary, fontSize: 16 }}>B</Text>
            <Text style={[styles.toolbarLabel, face === 'back' ? { color: palette.tabActive } : null]}>Back</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={openPreview} style={styles.toolbarItem}>
            <SymbolView
              name="eye"
              size={20}
              tintColor={palette.secondary}
              fallback={<Text style={{ color: palette.secondary }}>▣</Text>}
            />
            <Text style={styles.toolbarLabel}>Preview</Text>
          </Pressable>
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
    </>
  );
}
