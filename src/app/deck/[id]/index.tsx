// Deck hub: title, fields, recipe, review-misses, practice/export/add card. Light restyle only — same behaviors.

import { Image } from 'expo-image';
import { router, Stack, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, Switch, Text, TextInput, View } from 'react-native';

import { recipeIsPracticable } from '@/domain';
import {
  addDeckField,
  deleteDeck,
  getDeckDetail,
  removeDeckField,
  renameDeckField,
  reorderDeckExtraFields,
  setBothSides,
  setFieldTested,
  updateTitle,
  type DeckDetail,
} from '@/db/decks';
import { coverForSeed } from '@/seeds/covers';
import { Button } from '@/ui/button';
import { CardStack } from '@/ui/card-stack';
import { DeckFieldsPanel } from '@/ui/deck-fields-panel';
import { routeParam } from '@/ui/route-param';
import { useAppStyles, usePalette } from '@/ui/theme';

export default function DeckScreen() {
  const styles = useAppStyles();
  const palette = usePalette();
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = routeParam(idParam);
  const [detail, setDetail] = useState<DeckDetail | null>(null);
  const [title, setTitle] = useState('');
  const [fieldName, setFieldName] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(() => {
    setDetail(getDeckDetail(id));
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      const next = getDeckDetail(id);
      setDetail(next);
      setTitle(next?.title ?? '');
      setLoaded(true);
    }, [id]),
  );

  const openCard = useCallback(
    (cardId: string) => {
      router.push({ pathname: '/deck/[id]/card/[cardId]', params: { id, cardId } });
    },
    [id],
  );

  const addCard = useCallback(() => {
    router.push({ pathname: '/deck/[id]/card/[cardId]', params: { id, cardId: 'new' } });
  }, [id]);

  const openRecipe = useCallback(() => {
    router.push({ pathname: '/deck/[id]/recipe', params: { id } });
  }, [id]);

  const openSession = useCallback(() => {
    router.push({ pathname: '/deck/[id]/session', params: { id, kind: 'practice' } });
  }, [id]);

  const openReview = useCallback(() => {
    router.push({ pathname: '/deck/[id]/session', params: { id, kind: 'review' } });
  }, [id]);

  const openSchedule = useCallback(() => {
    router.push(`/deck/${id}/schedule` as Href);
  }, [id]);

  const openExport = useCallback(() => {
    router.push({ pathname: '/deck/[id]/export', params: { id } });
  }, [id]);

  const onRename = useCallback(
    (from: string, next: string) => {
      const result = renameDeckField(id, from, next);
      if (!result.ok) {
        setFieldError(result.error);
        return false;
      }
      setFieldError(null);
      reload();
      return true;
    },
    [id, reload],
  );

  const onReorderExtras = useCallback(
    (orderedExtras: string[]) => {
      reorderDeckExtraFields(id, orderedExtras);
      reload();
    },
    [id, reload],
  );

  const onRemove = useCallback(
    (name: string) => {
      const result = removeDeckField(id, name);
      if (!result.ok) {
        setFieldError(result.error);
        return;
      }
      setFieldError(null);
      reload();
    },
    [id, reload],
  );

  const addField = useCallback(() => {
    const result = addDeckField(id, fieldName);
    if (!result.ok) {
      setFieldError(result.error);
      return;
    }
    setFieldName('');
    setFieldError(null);
    reload();
  }, [fieldName, id, reload]);

  const saveTitle = useCallback(() => {
    updateTitle(id, title);
    reload();
  }, [id, reload, title]);

  const toggleSides = useCallback(
    (enabled: boolean) => {
      setBothSides(id, enabled);
      reload();
    },
    [id, reload],
  );

  const onToggleTest = useCallback(
    (name: string, tested: boolean) => {
      setFieldTested(id, name, tested);
      reload();
    },
    [id, reload],
  );

  const confirmDelete = useCallback(() => {
    Alert.alert('Delete this deck?', 'The cards and attempts on this phone are removed.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteDeck(id);
          router.back();
        },
      },
    ]);
  }, [id]);

  const header = useMemo(() => {
    if (!detail) {
      return null;
    }
    const canPractice = recipeIsPracticable(detail.recipe) && detail.cards.length > 0;
    const seedCover = detail.coverUri ? null : coverForSeed(detail.parentId);
    const coverSource = detail.coverUri ? { uri: detail.coverUri } : seedCover?.source;
    return (
      <View style={[styles.block, { gap: 14 }]}>
        {coverSource ? (
          <View style={[styles.coverThumb, { alignSelf: 'flex-start', height: 72, width: 72 }]}>
            <Image source={coverSource} style={{ width: '100%', height: '100%' }} contentFit="cover" />
          </View>
        ) : null}
        {detail.parentTitle ? (
          <Text style={styles.meta}>Remix of {detail.parentTitle}. Edits stay on this copy.</Text>
        ) : null}
        <Text style={styles.label}>Title</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          onEndEditing={saveTitle}
          style={styles.input}
          placeholder="Untitled deck"
          placeholderTextColor={palette.secondary}
        />
        <DeckFieldsPanel
          fields={detail.fields}
          recipe={detail.recipe}
          styles={styles}
          fieldName={fieldName}
          fieldError={fieldError}
          onChangeFieldName={setFieldName}
          onAddField={addField}
          onRename={onRename}
          onReorderExtras={onReorderExtras}
          onRemove={onRemove}
          tested={detail.tested}
          onToggleTest={onToggleTest}
        />
        <Text style={styles.body}>
          Ask {detail.recipe.promptField}, check {detail.recipe.answerField}, {detail.recipe.mode}.
        </Text>
        {recipeIsPracticable(detail.recipe) ? null : (
          <Text style={styles.error}>Prompt and answer are the same field, so practice is off.</Text>
        )}
        <Button label="Change recipe" onPress={openRecipe} styles={styles} />
        <View style={styles.switchRow}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.rowTitle}>Both sides</Text>
            <Text style={styles.meta}>Also ask the answer back toward the prompt. Turning this off keeps that memory.</Text>
          </View>
          <Switch
            value={detail.bothSides}
            onValueChange={toggleSides}
            trackColor={{ false: palette.switchOff, true: palette.switchOn }}
            thumbColor={detail.bothSides ? palette.switchThumbOn : '#f4f4f5'}
            ios_backgroundColor={palette.switchOff}
          />
        </View>
        <View style={styles.buttonRow}>
          <Button label="Practice" kind="primary" onPress={openSession} styles={styles} disabled={!canPractice} />
          <Button label="Review" onPress={openReview} styles={styles} disabled={!canPractice} />
          <Button label="Schedule" onPress={openSchedule} styles={styles} />
          <Button label="Export" onPress={openExport} styles={styles} />
          <Button label="Add card" onPress={addCard} styles={styles} />
        </View>
        <Text style={styles.label}>Cards</Text>
        <View style={styles.stackColumn}>
          <CardStack deckId={detail.id} cards={detail.cards} onOpen={openCard} />
        </View>
      </View>
    );
  }, [
    addCard,
    addField,
    detail,
    openCard,
    fieldError,
    fieldName,
    onRename,
    onReorderExtras,
    onRemove,
    openExport,
    openRecipe,
    onToggleTest,
    openReview,
    openSchedule,
    openSession,
    palette.secondary,
    palette.switchOff,
    palette.switchOn,
    palette.switchThumbOn,
    saveTitle,
    styles,
    title,
    toggleSides,
  ]);

  const footer = useMemo(
    () => (
      <View style={[styles.block, { marginTop: 16 }]}>
        <Button label="Delete deck" kind="danger" onPress={confirmDelete} styles={styles} />
      </View>
    ),
    [confirmDelete, styles],
  );

  if (!loaded) {
    return <View style={styles.screen} />;
  }

  if (!detail) {
    return (
      <View style={styles.screen}>
        <View style={styles.listContent}>
          <Text style={styles.body}>This deck is not on the phone.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: detail.title || 'Deck' }} />
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.listContent, styles.pageShell, { alignSelf: 'center' }]}
        keyboardShouldPersistTaps="handled"
      >
        {header}
        {footer}
      </ScrollView>
    </View>
  );
}
