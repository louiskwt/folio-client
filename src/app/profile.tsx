// Profile: local attempt grid, mastery counts, and reflections. Public study counts stay on the deck.

import { Stack } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { loadActivity, listReflections, type ReflectionRow } from '@/db/memory';
import type { ActivityCell, MasteryCounts } from '@/domain';
import { useAppStyles, usePalette } from '@/ui/theme';

export default function ProfileScreen() {
  const styles = useAppStyles();
  const palette = usePalette();
  const [cells, setCells] = useState<ActivityCell[]>([]);
  const [mastery, setMastery] = useState<MasteryCounts | null>(null);
  const [notes, setNotes] = useState<ReflectionRow[]>([]);

  const reload = useCallback(() => {
    const activity = loadActivity();
    setCells(activity.cells);
    setMastery(activity.mastery);
    setNotes(listReflections());
  }, []);

  useFocusEffect(reload);

  return (
    <>
      <Stack.Screen options={{ title: 'Profile' }} />
      <ScrollView style={styles.screen} contentContainerStyle={[styles.listContent, { gap: 20, paddingBottom: 48 }]}>
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Learning</Text>
          <Text style={styles.body}>
            {mastery
              ? `${mastery.dueNow} due · ${mastery.fresh} new · ${mastery.learning} learning · ${mastery.review} review`
              : '…'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3 }}>
          {cells.map((cell) => (
            <View
              key={cell.day}
              accessibilityLabel={`${cell.day}, ${cell.count} attempts`}
              style={{
                width: 12,
                height: 12,
                borderRadius: 2,
                backgroundColor: cell.count === 0 ? palette.border : palette.tabActive,
                opacity: cell.count === 0 ? 0.45 : Math.min(1, 0.35 + cell.count * 0.2),
              }}
            />
          ))}
        </View>
        <Text style={styles.meta}>Twelve weeks of practice on this phone. A darker cell is a day you checked cards.</Text>
        <View style={{ gap: 12 }}>
          <Text style={styles.label}>Journal</Text>
          {notes.length === 0 ? <Text style={styles.meta}>Reflections from the end of a session land here.</Text> : null}
          {notes.map((note) => (
            <View key={note.id} style={{ gap: 4 }}>
              <Text style={styles.meta}>{new Date(note.createdAt).toLocaleDateString()}</Text>
              <Text style={styles.body}>{note.body}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </>
  );
}
