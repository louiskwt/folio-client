// Deck hub: title, fields, recipe, review-misses, practice/export/add card. Light restyle only — same behaviors.

import { Image } from 'expo-image';
import { FlashList } from '@shopify/flash-list';
import { router, Stack, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View } from 'react-native';

import { deckStats, discoveryConfigured, type DeckStats } from '@/api/discovery';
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
import { Button } from '@/ui/button';
import { DeckFieldsPanel } from '@/ui/deck-fields-panel';
import { routeParam } from '@/ui/route-param';
import { useAppStyles, usePalette, type AppStyles } from '@/ui/theme';

type CardItem = { id: string; preview: string };

function keyExtractor(item: CardItem) {
  return item.id;
}

const CardLine = memo(function CardLine({
  item,
  styles,
  onPress,
}: {
  item: CardItem;
  styles: AppStyles;
  onPress: (id: string) => void;
}) {
  const handlePress = useCallback(() => {
    onPress(item.id);
  }, [item.id, onPress]);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={handlePress}
      style={({ pressed }) => (pressed ? styles.rowPressed : styles.row)}
    >
      <Text style={styles.rowTitle} numberOfLines={2}>
        {item.preview}
      </Text>
    </Pressable>
  );
});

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
  const [stats, setStats] = useState<DeckStats | null>(null);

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

  useEffect(() => {
    if (!detail || detail.visibility !== 'public' || !discoveryConfigured()) {
      setStats(null);
      return;
    }
    let cancelled = false;
    deckStats(id)
      .then((next) => {
        if (!cancelled) setStats(next);
      })
      .catch(() => {
        if (!cancelled) setStats(null);
      });
    return () => {
      cancelled = true;
    };
  }, [detail, id]);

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

  const renderItem = useCallback(
    ({ item }: { item: CardItem }) => <CardLine item={item} styles={styles} onPress={openCard} />,
    [openCard, styles],
  );

  const header = useMemo(() => {
    if (!detail) {
      return null;
    }
    const canPractice = recipeIsPracticable(detail.recipe) && detail.cards.length > 0;
    return (
      <View style={[styles.block, { gap: 14 }]}>
        {detail.coverUri ? (
          <View style={[styles.coverThumb, { alignSelf: 'flex-start', height: 72, width: 72 }]}>
            <Image source={{ uri: detail.coverUri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
          </View>
        ) : null}
        {detail.parentTitle ? (
          <Text style={styles.meta}>Remix of {detail.parentTitle}. Edits stay on this copy.</Text>
        ) : null}
        <Text style={styles.meta}>
          {detail.visibility === 'public'
            ? stats
              ? `Public · ${stats.learners} studied · ${stats.mastered} mastered`
              : 'Public · on this phone'
            : 'Private'}
        </Text>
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
            trackColor={{ false: palette.border, true: palette.accent }}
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
      </View>
    );
  }, [
    addCard,
    addField,
    detail,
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
    palette.accent,
    palette.border,
    palette.secondary,
    saveTitle,
    styles,
    stats,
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
      <FlashList
        style={styles.screen}
        data={detail.cards}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={<Text style={styles.empty}>No cards yet.</Text>}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
      />
    </View>
  );
}
