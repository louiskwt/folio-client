// What FSRS would do next for each recall target. This is the on-device check that the schedule is moving.

import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { listSchedule, type ScheduleLine } from '@/db/memory';
import { routeParam } from '@/ui/route-param';
import { useAppStyles } from '@/ui/theme';

export default function ScheduleScreen() {
  const styles = useAppStyles();
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = routeParam(idParam);
  const [lines, setLines] = useState<ScheduleLine[]>([]);

  const reload = useCallback(() => {
    setLines(listSchedule(id));
  }, [id]);

  useFocusEffect(reload);

  return (
    <>
      <Stack.Screen options={{ title: 'Schedule' }} />
      <ScrollView style={styles.screen} contentContainerStyle={[styles.listContent, { gap: 16, paddingBottom: 48 }]}>
        <Text style={styles.body}>
          Due now is what Practice or Review will take, up to the session cap. A future date stays hidden. Again, Hard, and Good are the next due if you grade this target now.
        </Text>
        {lines.length === 0 ? <Text style={styles.meta}>No recall targets yet. Add a card with a prompt and an answer.</Text> : null}
        {lines.map((line) => (
          <View key={line.id} style={[styles.row, { gap: 4 }]}>
            <Text style={styles.rowTitle} numberOfLines={2}>
              {line.suspended ? 'Paused · ' : ''}
              {line.label}
            </Text>
            <Text style={styles.meta}>
              {line.state} · {line.dueLabel} · recall {line.retrievability}
            </Text>
            <Text style={styles.meta}>
              Again {line.again} · Hard {line.hard} · Good {line.good}
            </Text>
          </View>
        ))}
      </ScrollView>
    </>
  );
}
