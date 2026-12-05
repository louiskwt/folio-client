// Notes-page card edit. Front/Back maps to recipe prompt/answer fields (see src/domain/faces.ts).
// TODO(karl): Confirm Front↔prompt / Back↔answer on a remixed HKDSE card before adding more face rules.

import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useState } from 'react';
import {
  ActionSheetIOS,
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

import { faceForField, fieldForFace, valuesForFields, type CardFace, type Recipe } from '@/domain';
import { deleteCard, getCard, getDeckDetail, saveCard } from '@/db/decks';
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
  const [valuesKey, setValuesKey] = useState(cardId);

  if (valuesKey !== cardId) {
    setValuesKey(cardId);
    setValues(boot.values);
    setActiveField(boot.activeField);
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

  const save = useCallback(() => {
    saveCard(id, cardId, values);
    router.back();
  }, [cardId, id, values]);

  const openPreview = useCallback(() => {
    const savedId = saveCard(id, cardId, values);
    if (isNew && savedId !== cardId) {
      router.replace({ pathname: '/deck/[id]/card/[cardId]', params: { id, cardId: savedId } });
    }
    router.push(`/deck/${id}/card/${savedId}/preview` as Href);
  }, [cardId, id, isNew, values]);

  const confirmDelete = useCallback(() => {
    Alert.alert('Delete this card?', 'Attempts on this card are removed with it.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteCard(id, cardId);
          router.back();
        },
      },
    ]);
  }, [cardId, id]);

  const pickField = useCallback(() => {
    if (boot.fields.length === 0) return;
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: [...boot.fields, 'Cancel'],
          cancelButtonIndex: boot.fields.length,
          title: 'Text field',
        },
        (buttonIndex) => {
          if (buttonIndex == null || buttonIndex >= boot.fields.length) return;
          setActiveField(boot.fields[buttonIndex]);
        },
      );
      return;
    }
    Alert.alert(
      'Text field',
      undefined,
      boot.fields.map((field) => ({
        text: field,
        onPress: () => {
          setActiveField(field);
        },
      })),
    );
  }, [boot.fields]);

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
            placeholder={`Write ${activeField || 'here'}…`}
            placeholderTextColor={palette.secondary}
            style={styles.notesInput}
            value={values[activeField] ?? ''}
          />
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
    </>
  );
}
