// Walks the card ids from getSessionPlan. Check and Show each append an attempt; Next does not.
// A misses session keeps a card only when its newest verdict is "wrong", so a later Show takes that card out of the list.

import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';

import { checkResponse, sessionHint, spellingMask } from '@/domain';
import { getCard, getSessionPlan, recordAttempt, type SessionPlan, type StoredCard } from '@/db/decks';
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
  const [card, setCard] = useState<StoredCard | null>(null);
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
    const cardId = plan?.cardIds[index];
    setCard(cardId ? getCard(cardId) : null);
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
    if (!plan || !card) {
      return;
    }
    const expected = card.values[plan.recipe.answerField] ?? '';
    const result = checkResponse(draft, expected, plan.recipe);
    if (!result.ok) {
      setFeedback({
        kind: 'note',
        text: result.reason === 'empty' ? 'Type a response first.' : 'Pick a different answer field.',
      });
      return;
    }
    recordAttempt({
      deckId: id,
      cardId: card.id,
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
  }, [card, draft, id, plan]);

  const onShow = useCallback(() => {
    if (!plan || !card) {
      return;
    }
    const expected = card.values[plan.recipe.answerField] ?? '';
    recordAttempt({
      deckId: id,
      cardId: card.id,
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
  }, [card, draft, id, plan]);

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
          <Text style={styles.body}>This deck is not on the phone.</Text>
        </View>
      </View>
    );
  }

  if (plan.cardIds.length === 0) {
    return (
      <View style={styles.screen}>
        <View style={styles.sessionContent}>
          <Text style={styles.body}>
            {plan.reviewMisses
              ? 'No misses on this deck. Review only includes cards whose latest attempt was wrong.'
              : 'This deck has no cards yet.'}
          </Text>
          <Button label="Back" onPress={goBack} styles={styles} />
        </View>
      </View>
    );
  }

  if (index >= plan.cardIds.length) {
    return (
      <View style={styles.screen}>
        <View style={styles.sessionContent}>
          <Text style={styles.body}>End of the deck.</Text>
          <Button label="Done" kind="primary" onPress={goBack} styles={styles} />
        </View>
      </View>
    );
  }

  if (!card) {
    return <View style={styles.screen} />;
  }

  const prompt = card.values[plan.recipe.promptField]?.trim() || 'The prompt field is empty.';
  const expected = card.values[plan.recipe.answerField] ?? '';
  const isLast = index >= plan.cardIds.length - 1;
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
        Card {index + 1} of {plan.cardIds.length}
        {plan.reviewMisses ? ' · Misses' : ''}
      </Text>
      <Text style={styles.label}>{plan.recipe.mode === 'spelling' ? 'Spell the answer' : 'Respond'}</Text>
      <Text style={styles.prompt}>{prompt}</Text>
      {plan.recipe.mode === 'spelling' && expected ? <Text style={styles.mask}>{spellingMask(expected)}</Text> : null}
      <TextInput
        value={draft}
        onChangeText={onChangeDraft}
        style={styles.input}
        placeholder={plan.recipe.mode === 'spelling' ? 'Type the spelling' : 'Type the response'}
        placeholderTextColor={palette.secondary}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        onSubmitEditing={onCheck}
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
