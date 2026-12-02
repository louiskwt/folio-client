import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';

import { cellsForFields } from '@/domain';
import { deleteRow, getPieceDetail, getRow, saveRow } from '@/db/pieces';
import { Button } from '@/ui/button';
import { routeParam } from '@/ui/route-param';
import { useAppStyles, usePalette } from '@/ui/theme';

export default function RowScreen() {
  const styles = useAppStyles();
  const palette = usePalette();
  const params = useLocalSearchParams<{ id: string; rowId: string }>();
  const id = routeParam(params.id);
  const rowId = routeParam(params.rowId);
  const isNew = rowId === 'new';
  const [fields, setFields] = useState<string[]>([]);
  const [cells, setCells] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const detail = getPieceDetail(id);
    if (!detail) {
      setMissing(true);
      return;
    }
    setFields(detail.fields);
    if (isNew) {
      setCells(cellsForFields({}, detail.fields));
      return;
    }
    const row = getRow(rowId);
    if (!row) {
      setMissing(true);
      return;
    }
    setCells(cellsForFields(row.cells, detail.fields));
  }, [id, isNew, rowId]);

  const setCell = useCallback((field: string, value: string) => {
    setCells((current) => ({ ...current, [field]: value }));
  }, []);

  const save = useCallback(() => {
    saveRow(id, rowId, cells);
    router.back();
  }, [cells, id, rowId]);

  const confirmDelete = useCallback(() => {
    Alert.alert('Delete this row?', 'Attempts on this row are removed with it.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteRow(id, rowId);
          router.back();
        },
      },
    ]);
  }, [id, rowId]);

  if (missing) {
    return (
      <View style={styles.screen}>
        <View style={styles.listContent}>
          <Text style={styles.body}>This row is not on the phone.</Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.sessionContent}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {fields.map((field) => (
        <View key={field} style={styles.stack}>
          <Text style={styles.label}>{field}</Text>
          <TextInput
            value={cells[field] ?? ''}
            onChangeText={(value) => setCell(field, value)}
            style={field === 'example' ? styles.inputMultiline : styles.input}
            multiline={field === 'example'}
            placeholder={field}
            placeholderTextColor={palette.secondary}
          />
        </View>
      ))}
      <Button label="Save row" kind="primary" onPress={save} styles={styles} />
      {isNew ? null : <Button label="Delete row" kind="danger" onPress={confirmDelete} styles={styles} />}
    </ScrollView>
  );
}
