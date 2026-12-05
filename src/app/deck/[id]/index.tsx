// Deck hub: title, fields, recipe, review-misses, practice/export/add card. Light restyle only — same behaviors.

import { Image } from 'expo-image';
import { FlashList } from '@shopify/flash-list';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View } from 'react-native';

import { recipeIsPracticable } from '@/domain';
import {
  addDeckField,
  deleteDeck,
  getDeckDetail,
  moveDeckField,
  removeDeckField,
  setReviewMisses,
  updateTitle,
  type DeckDetail,
} from '@/db/decks';
import { Button } from '@/ui/button';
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

const FieldLine = memo(function FieldLine({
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
  const moveUp = useCallback(() => {
    onMove(name, -1);
  }, [name, onMove]);
  const moveDown = useCallback(() => {
    onMove(name, 1);
  }, [name, onMove]);
  const remove = useCallback(() => {
    onRemove(name);
  }, [name, onRemove]);
  return (
    <View style={styles.fieldRow}>
      <Text style={styles.fieldName}>{name}</Text>
      <Pressable accessibilityRole="button" disabled={index === 0} onPress={moveUp} style={styles.smallHit}>
        <Text style={index === 0 ? styles.smallTextDisabled : styles.smallText}>Up</Text>
      </Pressable>
      <Pressable accessibilityRole="button" disabled={index === count - 1} onPress={moveDown} style={styles.smallHit}>
        <Text style={index === count - 1 ? styles.smallTextDisabled : styles.smallText}>Down</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={remove} style={styles.smallHit}>
        <Text style={styles.dangerText}>Remove</Text>
      </Pressable>
    </View>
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
    router.push({ pathname: '/deck/[id]/session', params: { id } });
  }, [id]);

  const openExport = useCallback(() => {
    router.push({ pathname: '/deck/[id]/export', params: { id } });
  }, [id]);

  const onMove = useCallback(
    (name: string, direction: -1 | 1) => {
      moveDeckField(id, name, direction);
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

  const toggleReview = useCallback(
    (enabled: boolean) => {
      setReviewMisses(id, enabled);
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
        <Text style={styles.meta}>{detail.visibility === 'public' ? 'Public · on this phone' : 'Private'}</Text>
        <Text style={styles.label}>Title</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          onEndEditing={saveTitle}
          style={styles.input}
          placeholder="Untitled deck"
          placeholderTextColor={palette.secondary}
        />
        <Text style={styles.label}>Fields</Text>
        <View style={styles.stack}>
          {detail.fields.map((name, index) => (
            <FieldLine
              key={name}
              name={name}
              index={index}
              count={detail.fields.length}
              styles={styles}
              onMove={onMove}
              onRemove={onRemove}
            />
          ))}
        </View>
        <TextInput
          value={fieldName}
          onChangeText={setFieldName}
          onSubmitEditing={addField}
          style={styles.input}
          placeholder="Add a field"
          placeholderTextColor={palette.secondary}
          autoCapitalize="none"
        />
        {fieldError ? <Text style={styles.error}>{fieldError}</Text> : null}
        <Button label="Add field" onPress={addField} styles={styles} />
        <Text style={styles.body}>
          Ask {detail.recipe.promptField}, check {detail.recipe.answerField}, {detail.recipe.mode}.
        </Text>
        {recipeIsPracticable(detail.recipe) ? null : (
          <Text style={styles.error}>Prompt and answer are the same field, so practice is off.</Text>
        )}
        <Button label="Change recipe" onPress={openRecipe} styles={styles} />
        <View style={styles.switchRow}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.rowTitle}>Review misses</Text>
            <Text style={styles.meta}>Only cards whose latest attempt was wrong.</Text>
          </View>
          <Switch
            value={detail.reviewMisses}
            onValueChange={toggleReview}
            trackColor={{ false: palette.border, true: palette.accent }}
          />
        </View>
        <View style={styles.buttonRow}>
          <Button label="Practice" kind="primary" onPress={openSession} styles={styles} disabled={!canPractice} />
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
    onMove,
    onRemove,
    openExport,
    openRecipe,
    openSession,
    palette.accent,
    palette.border,
    palette.secondary,
    saveTitle,
    styles,
    title,
    toggleReview,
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
