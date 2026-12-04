// Each tap writes the recipe immediately through saveRecipe.
// Practice on the deck screen stays disabled while prompt and answer are the same field.

import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { recipeIsPracticable, type Mode, type Recipe } from '@/domain';
import { getDeckDetail, saveRecipe } from '@/db/decks';
import { Button } from '@/ui/button';
import { routeParam } from '@/ui/route-param';
import { useAppStyles, type AppStyles } from '@/ui/theme';

function FieldChoice({
  label,
  selected,
  styles,
  onPress,
}: {
  label: string;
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
    </Pressable>
  );
}

export default function RecipeScreen() {
  const styles = useAppStyles();
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = routeParam(idParam);
  const [fields, setFields] = useState<string[]>([]);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const detail = getDeckDetail(id);
    if (!detail) {
      setReady(true);
      return;
    }
    setFields(detail.fields);
    setRecipe(detail.recipe);
    setReady(true);
  }, [id]);

  const commit = useCallback(
    (next: Recipe) => {
      setRecipe(next);
      saveRecipe(id, next);
    },
    [id],
  );

  const chooseMode = useCallback(
    (mode: Mode) => {
      if (!recipe) {
        return;
      }
      commit({ ...recipe, mode });
    },
    [commit, recipe],
  );

  const choosePrompt = useCallback(
    (promptField: string) => {
      if (!recipe) {
        return;
      }
      commit({ ...recipe, promptField });
    },
    [commit, recipe],
  );

  const chooseAnswer = useCallback(
    (answerField: string) => {
      if (!recipe) {
        return;
      }
      commit({ ...recipe, answerField });
    },
    [commit, recipe],
  );

  if (!ready) {
    return <View style={styles.screen} />;
  }

  if (!recipe) {
    return (
      <View style={styles.screen}>
        <View style={styles.listContent}>
          <Text style={styles.body}>This deck is not on the phone.</Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.sessionContent}>
      <Text style={styles.label}>View</Text>
      <View style={styles.buttonRow}>
        <Button
          label="Recall"
          kind={recipe.mode === 'recall' ? 'primary' : 'secondary'}
          onPress={() => chooseMode('recall')}
          styles={styles}
        />
        <Button
          label="Spelling"
          kind={recipe.mode === 'spelling' ? 'primary' : 'secondary'}
          onPress={() => chooseMode('spelling')}
          styles={styles}
        />
      </View>
      <Text style={styles.label}>Prompt field</Text>
      {fields.map((field) => (
        <FieldChoice
          key={`prompt-${field}`}
          label={field}
          selected={recipe.promptField === field}
          styles={styles}
          onPress={() => choosePrompt(field)}
        />
      ))}
      <Text style={styles.label}>Answer field</Text>
      {fields.map((field) => (
        <FieldChoice
          key={`answer-${field}`}
          label={field}
          selected={recipe.answerField === field}
          styles={styles}
          onPress={() => chooseAnswer(field)}
        />
      ))}
      <Text style={styles.meta}>
        Ask the {recipe.promptField}, check the {recipe.answerField}, using {recipe.mode}. Quizlet uses this pair as
        term and definition.
      </Text>
      {recipeIsPracticable(recipe) ? null : (
        <Text style={styles.error}>Prompt and answer are the same field. Pick a different answer field.</Text>
      )}
    </ScrollView>
  );
}
