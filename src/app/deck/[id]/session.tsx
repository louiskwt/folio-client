// Finite carousel. Skip and swipe advance without a verdict. Check scores the scaffold
// and is the only control that moves the card's rung. Hint marks the showing assisted; flip does not reveal the answer.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import {
  checkResponse,
  contentForFace,
  displayLevel,
  findClozeExample,
  hintedChips,
  nextRung,
  nextTileHint,
  scaffoldFor,
  typeHintLabel,
  type Scaffold,
} from '@/domain';
import { getSessionPlan, recordAttempt, type SessionItem, type SessionPlan } from '@/db/decks';
import { Button } from '@/ui/button';
import { headerCtaItems } from '@/ui/header-cta';
import { routeParam } from '@/ui/route-param';
import { SessionExampleCloze } from '@/ui/session-example-cloze';
import { SessionTileBank } from '@/ui/session-tile-bank';
import { useAppStyles, usePalette, type AppStyles } from '@/ui/theme';

type FeedbackKind = 'idle' | 'right' | 'wrong' | 'note';

type Feedback = {
  kind: FeedbackKind;
  text: string;
};

const SWIPE_DISTANCE = 72;

export default function SessionScreen() {
  const styles = useAppStyles();
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = routeParam(idParam);
  const [plan, setPlan] = useState<SessionPlan | null>(null);
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const next = getSessionPlan(id);
    setPlan(next);
    setIndex(0);
    setReady(true);
  }, [id]);

  const advance = useCallback(() => {
    setIndex((current) => current + 1);
  }, []);

  const goBack = useCallback(() => {
    router.back();
  }, []);

  const count = plan?.items.length ?? 0;
  const ended = ready && plan != null && count > 0 && index >= count;
  const title = 'Session';
  const item = plan && index < count ? plan.items[index] : undefined;

  return (
    <>
      <Stack.Screen
        options={{
          title,
          headerBackButtonDisplayMode: 'minimal',
          unstable_headerRightItems: ended ? () => headerCtaItems('Done', goBack) : () => [],
        }}
      />
      {!ready ? (
        <View style={styles.screen} />
      ) : !plan ? (
        <View style={styles.screen}>
          <View style={styles.listContent}>
            <Text style={styles.body}>This deck is not on the phone.</Text>
          </View>
        </View>
      ) : count === 0 ? (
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
      ) : ended ? (
        <View style={styles.screen}>
          <View style={styles.sessionEnd}>
            <Text style={styles.sessionEndTitle}>End of session</Text>
            <Text style={styles.sessionEndMeta}>
              {count} {count === 1 ? 'card' : 'cards'} in this run
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Done"
              onPress={goBack}
              style={({ pressed }) => [styles.sessionDone, pressed ? styles.sessionDonePressed : undefined]}
            >
              <Text style={styles.sessionDoneText}>Done</Text>
            </Pressable>
          </View>
        </View>
      ) : item ? (
        <CardShowing
          key={item.id}
          deckId={id}
          item={item}
          plan={plan}
          progress={{ current: index + 1, total: count }}
          styles={styles}
          onAdvance={advance}
        />
      ) : (
        <View style={styles.screen} />
      )}
    </>
  );
}

function SessionProgress({
  current,
  total,
  styles,
}: {
  current: number;
  total: number;
  styles: AppStyles;
}) {
  const fraction = total > 0 ? Math.min(1, current / total) : 0;
  return (
    <View style={styles.sessionProgressBlock} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: current }}>
      <View style={styles.sessionProgressRow}>
        <Text style={styles.meta}>Progress</Text>
        <Text style={styles.meta}>
          {current} / {total}
        </Text>
      </View>
      <View style={styles.sessionProgressTrack}>
        <View style={[styles.sessionProgressFill, { width: `${fraction * 100}%` }]} />
      </View>
    </View>
  );
}

function CardShowing({
  deckId,
  item,
  plan,
  progress,
  styles,
  onAdvance,
}: {
  deckId: string;
  item: SessionItem;
  plan: SessionPlan;
  progress: { current: number; total: number };
  styles: AppStyles;
  onAdvance: () => void;
}) {
  const palette = usePalette();
  const answer = item.values[plan.recipe.answerField] ?? '';
  const caption = (item.values[plan.recipe.promptField] ?? '').trim();
  const example = useMemo(
    () => findClozeExample(item.values, plan.fields, plan.recipe.answerField),
    [item.values, plan.fields, plan.recipe.answerField],
  );
  const scaffold = useMemo(
    () =>
      scaffoldFor({
        rung: item.rung,
        answer,
        pool: plan.answerPool,
        cardId: item.id,
        mode: plan.recipe.mode,
        example,
        caption,
      }),
    [answer, caption, example, item.id, item.rung, plan.answerPool, plan.recipe.mode],
  );
  const front = useMemo(
    () => contentForFace(item.values, plan.fields, plan.recipe, 'front'),
    [item.values, plan.fields, plan.recipe],
  );
  const [draft, setDraft] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [options, setOptions] = useState(() => (scaffold.kind === 'chips' ? scaffold.options : []));
  const [placed, setPlaced] = useState<(string | null)[]>(() =>
    scaffold.kind === 'tiles' ? initialPlaced(scaffold) : [],
  );
  const [clozeFill, setClozeFill] = useState<string | null>(null);
  const [bank, setBank] = useState<string[]>(() =>
    scaffold.kind === 'tiles' || scaffold.kind === 'cloze-tiles' ? scaffold.bank : [],
  );
  const [assisted, setAssisted] = useState(false);
  const [hintUsed, setHintUsed] = useState(false);
  const [showMask, setShowMask] = useState(false);
  const [scored, setScored] = useState(false);
  const [rungNow, setRungNow] = useState(item.rung);
  const [feedback, setFeedback] = useState<Feedback>({ kind: 'idle', text: '' });
  const [tileDragging, setTileDragging] = useState(false);

  const translateX = useSharedValue(0);
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-24, 24])
        .failOffsetY([-18, 18])
        .onUpdate((event) => {
          translateX.value = event.translationX;
        })
        .onEnd((event) => {
          if (event.translationX <= -SWIPE_DISTANCE) {
            translateX.value = 0;
            runOnJS(onAdvance)();
          } else {
            translateX.value = withSpring(0, { damping: 22, stiffness: 260 });
          }
        }),
    [onAdvance, translateX],
  );
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const clearScore = useCallback(() => {
    setFeedback((current) => (current.kind === 'right' || current.kind === 'wrong' ? { kind: 'idle', text: '' } : current));
  }, []);

  const onHint = useCallback(() => {
    if (hintUsed) {
      return;
    }
    setHintUsed(true);
    setAssisted(true);
    if (scaffold.kind === 'chips') {
      const next = hintedChips(options, scaffold.answer);
      setOptions(next);
      if (selected && !next.includes(selected)) {
        setSelected(null);
      }
      return;
    }
    if (scaffold.kind === 'tiles') {
      const hint = nextTileHint(scaffold.tokens, scaffold.hidden, placed);
      if (!hint) {
        return;
      }
      setPlaced((current) => {
        const next = current.slice();
        next[hint.index] = hint.word;
        return next;
      });
      setBank((words) => withoutIndex(words, words.indexOf(hint.word)));
      return;
    }
    if (scaffold.kind === 'cloze-tiles' && !clozeFill) {
      setClozeFill(scaffold.answer);
      setBank((words) => withoutIndex(words, words.indexOf(scaffold.answer)));
      return;
    }
    setShowMask(true);
  }, [clozeFill, hintUsed, options, placed, scaffold, selected]);

  const onCheck = useCallback(() => {
    const response = responseFor(scaffold, selected, placed, draft, clozeFill);
    if (!response) {
      setFeedback({
        kind: 'note',
        text:
          scaffold.kind === 'chips'
            ? 'Pick a response first.'
            : scaffold.kind === 'tiles' || scaffold.kind === 'cloze-tiles'
              ? 'Fill the blank first.'
              : 'Type a response first.',
      });
      return;
    }
    const expected = scaffold.kind === 'tiles' ? scaffold.tokens.join(' ') : scaffold.answer;
    const result = checkResponse(response, expected, plan.recipe);
    if (!result.ok) {
      setFeedback({
        kind: 'note',
        text: result.reason === 'empty' ? 'Type a response first.' : 'Pick a different answer field.',
      });
      return;
    }
    const written = scored ? rungNow : nextRung(rungNow, result.verdict, assisted, answer);
    recordAttempt({
      deckId,
      cardId: item.id,
      mode: plan.recipe.mode,
      promptField: plan.recipe.promptField,
      answerField: plan.recipe.answerField,
      response,
      verdict: result.verdict,
      assisted,
      rung: written,
    });
    setRungNow(written);
    setScored(true);
    if (result.verdict === 'wrong') {
      setAssisted(true);
    }
    setFeedback({
      kind: result.verdict,
      text: result.verdict === 'right' ? 'Correct ✅' : `The response is "${scaffold.answer.trim()}".`,
    });
  }, [answer, assisted, clozeFill, deckId, draft, item.id, placed, plan.recipe, rungNow, scaffold, scored, selected]);

  const placeClozeWord = useCallback(
    (bankIndex: number) => {
      if (scaffold.kind !== 'cloze-tiles' || clozeFill) {
        return;
      }
      const word = bank[bankIndex];
      if (!word) {
        return;
      }
      setClozeFill(word);
      setBank(withoutIndex(bank, bankIndex));
      clearScore();
    },
    [bank, clearScore, clozeFill, scaffold],
  );

  const returnClozeWord = useCallback(() => {
    if (scaffold.kind !== 'cloze-tiles' || !clozeFill) {
      return;
    }
    const word = clozeFill;
    setClozeFill(null);
    setBank((words) => [...words, word]);
    clearScore();
  }, [clearScore, clozeFill, scaffold]);

  const placeWordAt = useCallback(
    (bankIndex: number, tokenIndex: number) => {
      if (scaffold.kind !== 'tiles' || !scaffold.hidden.includes(tokenIndex)) {
        return;
      }
      const word = bank[bankIndex];
      if (!word || placed[tokenIndex]) {
        return;
      }
      const next = placed.slice();
      next[tokenIndex] = word;
      setPlaced(next);
      setBank(withoutIndex(bank, bankIndex));
      clearScore();
    },
    [bank, clearScore, placed, scaffold],
  );

  const returnWord = useCallback(
    (tokenIndex: number) => {
      if (scaffold.kind !== 'tiles' || !scaffold.hidden.includes(tokenIndex)) {
        return;
      }
      const word = placed[tokenIndex];
      if (!word) {
        return;
      }
      const next = placed.slice();
      next[tokenIndex] = null;
      setPlaced(next);
      setBank((words) => [...words, word]);
      clearScore();
    },
    [clearScore, placed, scaffold],
  );

  const feedbackStyle =
    feedback.kind === 'right' ? styles.feedbackGood : feedback.kind === 'wrong' ? styles.feedbackBad : styles.meta;
  const levelName =
    scaffold.kind === 'chips'
      ? 'chips'
      : scaffold.kind === 'tiles' || scaffold.kind === 'cloze-tiles'
        ? 'tiles'
        : 'type';
  const levelLabel = displayLevel(item.rung);
  const usesCloze = scaffold.kind === 'cloze-tiles' || scaffold.kind === 'cloze-type';
  const typePhrase =
    (scaffold.kind === 'type' || scaffold.kind === 'cloze-type') && scaffold.phrase;
  const scoredRight = scored && feedback.kind === 'right';
  const scoredWrong = scored && feedback.kind === 'wrong';

  const onCheckFab = useCallback(() => {
    if (scoredRight || scoredWrong) {
      onAdvance();
      return;
    }
    onCheck();
  }, [onAdvance, onCheck, scoredRight, scoredWrong]);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.sessionStage}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      scrollEnabled={!tileDragging}
    >
      <SessionProgress current={progress.current} total={progress.total} styles={styles} />
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.sessionCard, animatedStyle]}>
          <View>
            <View style={styles.faceBadge}>
              <Text style={styles.faceBadgeText}>Front</Text>
            </View>
            <Text style={styles.rungLabel}>
              Level {levelLabel} · {levelName}
            </Text>
            {!usesCloze ? <Text style={styles.sessionPrompt}>{front.primary}</Text> : null}
          </View>
          {scaffold.kind === 'chips' ? (
            <>
              <Text style={styles.chipPrompt}>Pick the {plan.recipe.answerField}.</Text>
              <View style={styles.chipWrap}>
                {options.map((option) => (
                  <Chip
                    key={option}
                    label={option}
                    selected={selected === option}
                    styles={styles}
                    onPress={() => {
                      setSelected(option);
                      clearScore();
                    }}
                  />
                ))}
              </View>
            </>
          ) : null}
          {scaffold.kind === 'cloze-tiles' || scaffold.kind === 'cloze-type' ? (
            <>
              {showMask && scaffold.kind === 'cloze-type' && answer ? (
                <Text style={styles.typeHint}>{typeHintLabel(answer)}</Text>
              ) : null}
              <SessionExampleCloze
                before={scaffold.before}
                after={scaffold.after}
                caption={scaffold.caption}
                styles={styles}
                paletteSecondary={palette.secondary}
                cardPan={pan}
                mode={scaffold.kind === 'cloze-tiles' ? 'tiles' : 'type'}
                fill={clozeFill}
                draft={draft}
                bank={bank}
                phrase={scaffold.kind === 'cloze-type' ? scaffold.phrase : false}
                scored={scored}
                onDraftChange={(value) => {
                  setDraft(value);
                  clearScore();
                }}
                onCheck={onCheck}
                onPlaceWord={placeClozeWord}
                onReturnWord={returnClozeWord}
                onDragActiveChange={setTileDragging}
              />
            </>
          ) : null}
          {scaffold.kind === 'tiles' ? (
            <SessionTileBank
              tokens={scaffold.tokens}
              hidden={scaffold.hidden}
              placed={placed}
              bank={bank}
              cardPan={pan}
              styles={styles}
              onPlaceAt={placeWordAt}
              onReturnWord={returnWord}
              onDragActiveChange={setTileDragging}
            />
          ) : null}
          {scaffold.kind === 'type' ? (
            <>
              {showMask && answer ? <Text style={styles.typeHint}>{typeHintLabel(answer)}</Text> : null}
              <View style={styles.sessionTypeRow}>
                <Text style={styles.sessionTypeLabel}>Answer ·</Text>
                <TextInput
                  value={draft}
                  onChangeText={(value) => {
                    setDraft(value);
                    clearScore();
                  }}
                  style={styles.sessionTypeInput}
                  placeholder="Type here"
                  placeholderTextColor={palette.secondary}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                  blurOnSubmit={!typePhrase}
                  onSubmitEditing={!typePhrase && !scored ? onCheck : undefined}
                />
              </View>
            </>
          ) : null}
          {feedback.text ? <Text style={[feedbackStyle, styles.sessionFeedback]}>{feedback.text}</Text> : null}
        </Animated.View>
      </GestureDetector>
      <View style={styles.sessionFabRow}>
        <Fab
          label="Skip"
          symbol="xmark"
          fallback="×"
          tint={palette.text}
          circleStyle={styles.sessionFabCircle}
          styles={styles}
          onPress={onAdvance}
        />
        <Fab
          label="Hint"
          symbol="lightbulb"
          fallback="💡"
          tint={palette.text}
          circleStyle={[styles.sessionFabCircle, hintUsed ? styles.sessionFabCirclePressed : undefined]}
          styles={styles}
          onPress={onHint}
        />
        <Fab
          label={scoredRight || scoredWrong ? 'Next' : 'Check'}
          symbol={scoredRight || scoredWrong ? 'arrow.right' : 'checkmark'}
          fallback={scoredRight || scoredWrong ? '→' : '✓'}
          tint={
            scoredRight
              ? palette.background
              : scoredWrong
                ? palette.background
                : palette.tabActiveText
          }
          circleStyle={[
            styles.sessionFabCircle,
            scoredRight
              ? styles.sessionFabCircleGood
              : scoredWrong
                ? styles.sessionFabCircleBad
                : styles.sessionFabCircleCheck,
          ]}
          styles={styles}
          onPress={onCheckFab}
        />
      </View>
    </ScrollView>
  );
}

function Chip({
  label,
  selected,
  onPress,
  styles,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  styles: AppStyles;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.chip, selected ? styles.chipSelected : undefined]}
    >
      <Text style={[styles.chipLabel, selected ? styles.chipLabelSelected : undefined]}>{label}</Text>
    </Pressable>
  );
}

function Fab({
  label,
  symbol,
  fallback,
  tint,
  circleStyle,
  styles,
  onPress,
}: {
  label: string;
  symbol: 'xmark' | 'lightbulb' | 'checkmark' | 'arrow.right';
  fallback: string;
  tint: string;
  circleStyle: StyleProp<ViewStyle>;
  styles: AppStyles;
  onPress: () => void;
}) {
  return (
    <View style={styles.sessionFab}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => [circleStyle, pressed ? styles.sessionFabCirclePressed : undefined]}
      >
        <SymbolView
          name={symbol}
          size={22}
          tintColor={tint}
          fallback={<Text style={{ color: tint, fontSize: 20 }}>{fallback}</Text>}
        />
      </Pressable>
      <Text style={styles.sessionFabLabel}>{label}</Text>
    </View>
  );
}

function initialPlaced(scaffold: Extract<Scaffold, { kind: 'tiles' }>): (string | null)[] {
  const hidden = new Set(scaffold.hidden);
  return scaffold.tokens.map((token, index) => (hidden.has(index) ? null : token));
}

function responseFor(
  scaffold: Scaffold,
  selected: string | null,
  placed: readonly (string | null)[],
  draft: string,
  clozeFill: string | null,
): string | null {
  if (scaffold.kind === 'chips') {
    return selected && selected.trim() ? selected : null;
  }
  if (scaffold.kind === 'tiles') {
    if (placed.some((cell) => !cell)) {
      return null;
    }
    return placed.join(' ');
  }
  if (scaffold.kind === 'cloze-tiles') {
    return clozeFill && clozeFill.trim() ? clozeFill : null;
  }
  if (scaffold.kind === 'cloze-type') {
    return draft.trim() ? draft : null;
  }
  return draft.trim() ? draft : null;
}

function withoutIndex(words: string[], index: number): string[] {
  if (index < 0) {
    return words;
  }
  return words.slice(0, index).concat(words.slice(index + 1));
}
