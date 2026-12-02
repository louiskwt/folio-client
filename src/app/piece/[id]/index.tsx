import { FlashList } from '@shopify/flash-list';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View } from 'react-native';

import { recipeIsPracticable } from '@/domain';
import {
  addPieceField,
  deletePiece,
  getPieceDetail,
  movePieceField,
  removePieceField,
  setReviewMisses,
  updateTitle,
  type PieceDetail,
} from '@/db/pieces';
import { Button } from '@/ui/button';
import { routeParam } from '@/ui/route-param';
import { useAppStyles, usePalette, type AppStyles } from '@/ui/theme';

type RowItem = { id: string; preview: string };

function keyExtractor(item: RowItem) {
  return item.id;
}

const RowLine = memo(function RowLine({
  item,
  styles,
  onPress,
}: {
  item: RowItem;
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
      <Text style={styles.rowTitle}>{item.preview}</Text>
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

export default function PieceScreen() {
  const styles = useAppStyles();
  const palette = usePalette();
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = routeParam(idParam);
  const [detail, setDetail] = useState<PieceDetail | null>(null);
  const [title, setTitle] = useState('');
  const [fieldName, setFieldName] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(() => {
    setDetail(getPieceDetail(id));
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      const next = getPieceDetail(id);
      setDetail(next);
      setTitle(next?.title ?? '');
      setLoaded(true);
    }, [id]),
  );

  const openRow = useCallback(
    (rowId: string) => {
      router.push({ pathname: '/piece/[id]/row/[rowId]', params: { id, rowId } });
    },
    [id],
  );

  const addRow = useCallback(() => {
    router.push({ pathname: '/piece/[id]/row/[rowId]', params: { id, rowId: 'new' } });
  }, [id]);

  const openRecipe = useCallback(() => {
    router.push({ pathname: '/piece/[id]/recipe', params: { id } });
  }, [id]);

  const openSession = useCallback(() => {
    router.push({ pathname: '/piece/[id]/session', params: { id } });
  }, [id]);

  const openExport = useCallback(() => {
    router.push({ pathname: '/piece/[id]/export', params: { id } });
  }, [id]);

  const onMove = useCallback(
    (name: string, direction: -1 | 1) => {
      movePieceField(id, name, direction);
      reload();
    },
    [id, reload],
  );

  const onRemove = useCallback(
    (name: string) => {
      const result = removePieceField(id, name);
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
    const result = addPieceField(id, fieldName);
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
    Alert.alert('Delete this piece?', 'The rows and attempts on this phone are removed.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deletePiece(id);
          router.back();
        },
      },
    ]);
  }, [id]);

  const renderItem = useCallback(
    ({ item }: { item: RowItem }) => <RowLine item={item} styles={styles} onPress={openRow} />,
    [openRow, styles],
  );

  const header = useMemo(() => {
    if (!detail) {
      return null;
    }
    const canPractice = recipeIsPracticable(detail.recipe) && detail.rows.length > 0;
    return (
      <View style={styles.block}>
        {detail.parentTitle ? (
          <Text style={styles.meta}>Remix of {detail.parentTitle}. Edits stay on this copy.</Text>
        ) : null}
        <Text style={styles.label}>Title</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          onEndEditing={saveTitle}
          style={styles.input}
          placeholder="Untitled piece"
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
          <View style={styles.stack}>
            <Text style={styles.rowTitle}>Review misses</Text>
            <Text style={styles.meta}>Only rows whose latest attempt was wrong.</Text>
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
          <Button label="Add row" onPress={addRow} styles={styles} />
        </View>
        <Text style={styles.label}>Rows</Text>
      </View>
    );
  }, [
    addField,
    addRow,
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
      <View style={styles.block}>
        <Button label="Delete piece" kind="danger" onPress={confirmDelete} styles={styles} />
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
          <Text style={styles.body}>This piece is not on the phone.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlashList
        style={styles.screen}
        data={detail.rows}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={<Text style={styles.empty}>No rows yet.</Text>}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
      />
    </View>
  );
}
