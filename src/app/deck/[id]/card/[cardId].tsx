// cardId "new" inserts. Any other id updates that card.
// Saved values contain exactly the deck's current fields; see valuesForFields and saveCard.

import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';

import { valuesForFields } from '@/domain';
import { deleteCard, getCard, getDeckDetail, saveCard } from '@/db/decks';
import { Button } from '@/ui/button';
import { routeParam } from '@/ui/route-param';
import { useAppStyles, usePalette } from '@/ui/theme';

export default function CardScreen() {
  const styles = useAppStyles();
  const palette = usePalette();
  const params = useLocalSearchParams<{ id: string; cardId: string }>();
  const id = routeParam(params.id);
  const cardId = routeParam(params.cardId);
  const isNew = cardId === 'new';
  const [fields, setFields] = useState<string[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const detail = getDeckDetail(id);
    if (!detail) {
      setMissing(true);
      return;
    }
    setFields(detail.fields);
    if (isNew) {
      setValues(valuesForFields({}, detail.fields));
      return;
    }
    const card = getCard(cardId);
    if (!card) {
      setMissing(true);
      return;
    }
    setValues(valuesForFields(card.values, detail.fields));
  }, [cardId, id, isNew]);

  const setValue = useCallback((field: string, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
  }, []);

  const save = useCallback(() => {
    saveCard(id, cardId, values);
    router.back();
  }, [cardId, id, values]);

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

  if (missing) {
    return (
      <View style={styles.screen}>
        <View style={styles.listContent}>
          <Text style={styles.body}>This card is not on the phone.</Text>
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
            value={values[field] ?? ''}
            onChangeText={(value) => setValue(field, value)}
            style={field === 'example' ? styles.inputMultiline : styles.input}
            multiline={field === 'example'}
            placeholder={field}
            placeholderTextColor={palette.secondary}
          />
        </View>
      ))}
      <Button label="Save card" kind="primary" onPress={save} styles={styles} />
      {isNew ? null : <Button label="Delete card" kind="danger" onPress={confirmDelete} styles={styles} />}
    </ScrollView>
  );
}
