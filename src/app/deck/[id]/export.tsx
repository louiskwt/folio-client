// Preview and share both go through buildExport. src/export/share.ts writes the cache file and opens the share sheet.

import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { buildExport, type Deck, type ExportFormat } from '@/domain';
import { getExportDeck } from '@/db/decks';
import { shareExport } from '@/export/share';
import { Button } from '@/ui/button';
import { routeParam } from '@/ui/route-param';
import { useAppStyles, type AppStyles } from '@/ui/theme';

const FORMATS: { id: ExportFormat; label: string; detail: string }[] = [
  { id: 'folio', label: 'Folio JSON', detail: 'The whole deck, including the recipe, remix parent, and attempts.' },
  { id: 'markdown', label: 'Markdown', detail: 'A readable list of the cards.' },
  { id: 'csv', label: 'CSV', detail: 'A header and one line per card. Every field is a column.' },
  { id: 'anki', label: 'Anki text', detail: 'Every field as its own column, with #separator and #columns.' },
  { id: 'quizlet', label: 'Quizlet text', detail: 'Term from the prompt field. Other fields stay on the definition.' },
];

function previewOf(contents: string): string {
  const lines = contents.split(/\r?\n/);
  const head = lines.slice(0, 12);
  if (lines.length > 12) {
    head.push('...');
  }
  return head.join('\n');
}

function FormatLine({
  label,
  detail,
  selected,
  styles,
  onPress,
}: {
  label: string;
  detail: string;
  selected: boolean;
  styles: AppStyles;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, selected ? styles.selected : undefined, pressed ? styles.pressed : undefined]}
    >
      <Text style={styles.rowTitle}>{label}</Text>
      <Text style={styles.rowMeta}>{detail}</Text>
    </Pressable>
  );
}

export default function ExportScreen() {
  const styles = useAppStyles();
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = routeParam(idParam);
  const [deck, setDeck] = useState<Deck | null>(null);
  const [format, setFormat] = useState<ExportFormat>('anki');
  const [error, setError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setDeck(getExportDeck(id));
      setLoaded(true);
    }, [id]),
  );

  const share = useCallback(async () => {
    if (!deck || sharing) {
      return;
    }
    setSharing(true);
    setError(null);
    try {
      await shareExport(buildExport(deck, format));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The file could not be shared.');
    } finally {
      setSharing(false);
    }
  }, [deck, format, sharing]);

  if (!loaded) {
    return <View style={styles.screen} />;
  }

  if (!deck) {
    return (
      <View style={styles.screen}>
        <View style={styles.listContent}>
          <Text style={styles.body}>This deck is not on the phone.</Text>
        </View>
      </View>
    );
  }

  const exported = buildExport(deck, format);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.sessionContent}>
      <Text style={styles.body}>The file stays on this phone until you share it. Nothing is uploaded.</Text>
      {FORMATS.map((item) => (
        <FormatChoice key={item.id} item={item} format={format} styles={styles} onSelect={setFormat} />
      ))}
      <Text style={styles.label}>{exported.filename}</Text>
      <Text style={styles.preview}>{previewOf(exported.contents)}</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label={sharing ? 'Sharing' : 'Share file'} kind="primary" onPress={share} styles={styles} disabled={sharing} />
    </ScrollView>
  );
}

function FormatChoice({
  item,
  format,
  styles,
  onSelect,
}: {
  item: (typeof FORMATS)[number];
  format: ExportFormat;
  styles: AppStyles;
  onSelect: (format: ExportFormat) => void;
}) {
  const onPress = useCallback(() => {
    onSelect(item.id);
  }, [item.id, onSelect]);
  return (
    <FormatLine
      label={item.label}
      detail={item.detail}
      selected={format === item.id}
      styles={styles}
      onPress={onPress}
    />
  );
}
