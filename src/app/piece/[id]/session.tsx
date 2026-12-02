import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';

import { checkResponse, sessionHint, spellingMask } from '@/domain';
import { getRow, getSessionPlan, recordAttempt, type SessionPlan, type StoredRow } from '@/db/pieces';
import { Button } from '@/ui/button';
import { routeParam } from '@/ui/route-param';
import { useAppStyles, usePalette } from '@/ui/theme';

type FeedbackKind = 'idle' | 'right' | 'wrong' | 'shown' | 'note';

type Feedback = {
  kind: FeedbackKind;
  text: string;
};

export default function SessionScreen() {
  const styles = useAppStyles();
  const palette = usePalette();
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = routeParam(idParam);
  const [plan, setPlan] = useState<SessionPlan | null>(null);
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(0);
  const [row, setRow] = useState<StoredRow | null>(null);
  const [draft, setDraft] = useState('');
  const [feedback, setFeedback] = useState<Feedback>({ kind: 'idle', text: '' });

  useEffect(() => {
    const next = getSessionPlan(id);
    setPlan(next);
    setIndex(0);
    setDraft('');
    setFeedback({ kind: 'idle', text: next ? sessionHint(next.recipe.mode) : '' });
    setReady(true);
  }, [id]);

  useEffect(() => {
    const rowId = plan?.rowIds[index];
    setRow(rowId ? getRow(rowId) : null);
  }, [index, plan]);

  const onChangeDraft = useCallback(
    (value: string) => {
      setDraft(value);
      setFeedback((current) => {
        if (current.kind === 'right' || current.kind === 'wrong') {
          return { kind: 'idle', text: plan ? sessionHint(plan.recipe.mode) : '' };
        }
        return current;
      });
    },
    [plan],
  );

  const onCheck = useCallback(() => {
    if (!plan || !row) {
      return;
    }
    const expected = row.cells[plan.recipe.answerField] ?? '';
    const result = checkResponse(draft, expected, plan.recipe);
    if (!result.ok) {
      setFeedback({
        kind: 'note',
        text: result.reason === 'empty' ? 'Type a response first.' : 'Pick a different answer field.',
      });
      return;
    }
    recordAttempt({
      pieceId: id,
      rowId: row.id,
      mode: plan.recipe.mode,
      promptField: plan.recipe.promptField,
      answerField: plan.recipe.answerField,
      response: draft,
      verdict: result.verdict,
    });
    setFeedback({
      kind: result.verdict,
      text:
        result.verdict === 'right' ? 'Matched.' : `Recorded as a miss. The response is "${result.expected}".`,
    });
  }, [draft, id, plan, row]);

  const onShow = useCallback(() => {
    if (!plan || !row) {
      return;
    }
    const expected = row.cells[plan.recipe.answerField] ?? '';
    recordAttempt({
      pieceId: id,
      rowId: row.id,
      mode: plan.recipe.mode,
      promptField: plan.recipe.promptField,
      answerField: plan.recipe.answerField,
      response: draft,
      verdict: 'shown',
    });
    setFeedback({
      kind: 'shown',
      text: `Shown, and not scored. The response is "${expected}".`,
    });
  }, [draft, id, plan, row]);

  const onNext = useCallback(() => {
    setDraft('');
    setFeedback({ kind: 'idle', text: plan ? sessionHint(plan.recipe.mode) : '' });
    setIndex((current) => current + 1);
  }, [plan]);

  const goBack = useCallback(() => {
    router.back();
  }, []);

  if (!ready) {
    return <View style={styles.screen} />;
  }

  if (!plan) {
    return (
      <View style={styles.screen}>
        <View style={styles.listContent}>
          <Text style={styles.body}>This piece is not on the phone.</Text>
        </View>
      </View>
    );
  }

  if (plan.rowIds.length === 0) {
    return (
      <View style={styles.screen}>
        <View style={styles.sessionContent}>
          <Text style={styles.body}>
            {plan.reviewMisses
              ? 'No misses on this piece. Review only includes rows whose latest attempt was wrong.'
              : 'This piece has no rows yet.'}
          </Text>
          <Button label="Back" onPress={goBack} styles={styles} />
        </View>
      </View>
    );
  }

  if (index >= plan.rowIds.length) {
    return (
      <View style={styles.screen}>
        <View style={styles.sessionContent}>
          <Text style={styles.body}>End of the piece.</Text>
          <Button label="Done" kind="primary" onPress={goBack} styles={styles} />
        </View>
      </View>
    );
  }

  if (!row) {
    return <View style={styles.screen} />;
  }

  const prompt = row.cells[plan.recipe.promptField]?.trim() || 'The prompt field is empty.';
  const expected = row.cells[plan.recipe.answerField] ?? '';
  const isLast = index >= plan.rowIds.length - 1;
  const feedbackStyle =
    feedback.kind === 'right' ? styles.feedbackGood : feedback.kind === 'wrong' ? styles.feedbackBad : styles.meta;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.sessionContent}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Text style={styles.meta}>
        Row {index + 1} of {plan.rowIds.length}
        {plan.reviewMisses ? ' · Misses' : ''}
      </Text>
      <Text style={styles.label}>{plan.recipe.mode === 'spelling' ? 'Spell the answer' : 'Respond'}</Text>
      <Text style={styles.prompt}>{prompt}</Text>
      {plan.recipe.mode === 'spelling' && expected ? <Text style={styles.mask}>{spellingMask(expected)}</Text> : null}
      <TextInput
        value={draft}
        onChangeText={onChangeDraft}
        onSubmitEditing={onCheck}
        style={styles.input}
        placeholder={plan.recipe.mode === 'spelling' ? 'Type the spelling' : 'Type the response'}
        placeholderTextColor={palette.secondary}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
      />
      <View style={styles.buttonRow}>
        <Button label="Check" kind="primary" onPress={onCheck} styles={styles} />
        <Button label="Show response" onPress={onShow} styles={styles} />
        <Button label={isLast ? 'Done' : 'Next'} onPress={isLast ? goBack : onNext} styles={styles} />
      </View>
      <Text style={feedbackStyle}>{feedback.text}</Text>
    </ScrollView>
  );
}
