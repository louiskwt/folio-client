// Finite carousel. Skip and swipe advance without a verdict. Check scores the scaffold
// and is the only control that moves the card's rung. Hint marks the showing assisted; flip does not reveal the answer.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';

import {
  checkResponse,
  concealRecalled,
  contentForFace,
  displayLevel,
  hintedChips,
  nextRung,
  nextTileHint,
  scaffoldFor,
  typeHintLabel,
  wordCount,
  MAX_REFLECTION_WORDS,
  type Scaffold,
  type SessionKind,
} from '@/domain';
import { recordStudy } from '@/api/discovery';
import { syncDueSnapshot } from '@/api/push';
import { getSessionPlan, recordAttempt, type SessionItem, type SessionPlan } from '@/db/decks';
import { saveReflection } from '@/db/memory';
import { Button } from '@/ui/button';
import { InstallFolio } from '@/ui/install-folio';
import { FlipCard } from '@/ui/flip-card';
import { headerCtaItems } from '@/ui/header-cta';
import {
  motion,
  resetMotionValues,
  runCelebrateScale,
  runEnter,
  runExit,
  runFabPop,
  runShake,
  runVerdictPop,
  springSnap,
  useReducedMotion,
} from '@/ui/motion';
import { routeParam } from '@/ui/route-param';
import { SessionExampleCloze } from '@/ui/session-example-cloze';
import { SessionTileBank } from '@/ui/session-tile-bank';
import { SessionVerdict } from '@/ui/session-verdict';
import { useAppStyles, usePalette, type AppStyles } from '@/ui/theme';
import { isIosWeb, isStandaloneDisplay } from '@/web/pwa';

type FeedbackKind = 'idle' | 'right' | 'wrong' | 'note';

type Feedback = {
  kind: FeedbackKind;
  text: string;
};

const SWIPE_DISTANCE = 72;

export default function SessionScreen() {
  const styles = useAppStyles();
  const palette = usePalette();
  const { id: idParam, kind: kindParam } = useLocalSearchParams<{ id: string; kind?: string }>();
  const id = routeParam(idParam);
  const kind: SessionKind = kindParam === 'review' ? 'review' : 'practice';
  const [plan, setPlan] = useState<SessionPlan | null>(null);
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const stats = useRef({ reviewed: 0, mastered: 0 });

  useEffect(() => {
    const next = getSessionPlan(id, kind);
    setPlan(next);
    setIndex(0);
    setReady(true);
    stats.current = { reviewed: 0, mastered: 0 };
  }, [id, kind]);

  const advance = useCallback(() => {
    setIndex((current) => current + 1);
  }, []);

  const goBack = useCallback(() => {
    router.back();
  }, []);

  const onGraded = useCallback((verdict: 'right' | 'wrong', assisted: boolean) => {
    stats.current.reviewed += 1;
    if (verdict === 'right' && !assisted) {
      stats.current.mastered += 1;
    }
  }, []);

  const finish = useCallback(() => {
    const saved = saveReflection(id, note);
    if (!saved.ok) {
      setNoteError(saved.error);
      return;
    }
    router.back();
  }, [id, note]);

  const skipNote = useCallback(() => {
    router.back();
  }, []);

  const count = plan?.items.length ?? 0;
  const ended = ready && plan != null && count > 0 && index >= count;
  const title = kind === 'review' ? 'Review' : 'Practice';

  useEffect(() => {
    if (!ended) {
      return;
    }
    void recordStudy(id, stats.current).catch(() => undefined);
    void syncDueSnapshot();
  }, [ended, id]);
  const offerInstall = ended && Platform.OS === 'web' && !isStandaloneDisplay();
  const item = plan && index < count ? plan.items[index] : undefined;

  return (
    <>
      <Stack.Screen
        options={{
          title,
          headerBackButtonDisplayMode: 'minimal',
          unstable_headerRightItems: ended ? () => headerCtaItems('Done', finish) : () => [],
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
            <Text style={styles.body}>{emptyCopy(plan)}</Text>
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
            <Text style={styles.label}>Reflection</Text>
            <TextInput
              accessibilityLabel="Session reflection"
              multiline
              onChangeText={(value) => {
                setNote(value);
                setNoteError(null);
              }}
              placeholder="What do you want to remember from this?"
              placeholderTextColor={palette.secondary}
              style={styles.input}
              value={note}
            />
            <Text style={styles.meta}>
              {wordCount(note)} / {MAX_REFLECTION_WORDS} words. Optional.
            </Text>
            {noteError ? <Text style={styles.error}>{noteError}</Text> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Done"
              onPress={finish}
              style={({ pressed }) => [styles.sessionDone, pressed ? styles.sessionDonePressed : undefined]}
            >
              <Text style={styles.sessionDoneText}>Done</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={skipNote}>
              <Text style={styles.meta}>Skip</Text>
            </Pressable>
            {offerInstall ? <InstallFolio styles={styles} ios={isIosWeb()} /> : null}
          </View>
        </View>
      ) : item ? (
        <CardShowing
          key={item.targetId}
          deckId={id}
          item={item}
          plan={plan}
          progress={{ current: index + 1, total: count }}
          styles={styles}
          onAdvance={advance}
          onGraded={onGraded}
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

function sessionFace(
  values: Record<string, string>,
  fields: readonly string[],
  recipe: SessionPlan['recipe'],
  face: 'front' | 'back',
) {
  const content = contentForFace(values, fields, recipe, face);
  const fieldName = face === 'front' ? recipe.promptField : recipe.answerField;
  return {
    primary: content.primary === fieldName ? '' : content.primary,
    secondary: content.secondary,
  };
}

function promptLine(prompt: string, answer: string, span: string | null): string {
  if (span) {
    return prompt;
  }
  const trimmed = answer.trim();
  if (trimmed.length < 2) {
    return prompt;
  }
  if (prompt.trim().toLowerCase() === trimmed.toLowerCase()) {
    return '';
  }
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = trimmed.includes(' ') ? new RegExp(escaped, 'gi') : new RegExp(`\\b${escaped}\\b`, 'gi');
  return prompt.replace(pattern, '___');
}

function emptyCopy(plan: SessionPlan): string {
  if (plan.cardCount === 0) {
    return 'This deck has no cards yet.';
  }
  if (plan.kind === 'review') {
    return 'Nothing is due for review. Mastered cards stay hidden until their next date.';
  }
  if (plan.reviewWaiting > 0) {
    return 'Nothing new to practice. Review is ready when you are.';
  }
  return 'You’re caught up. Mastered cards stay hidden until they are due.';
}

function CardShowing({
  deckId,
  item,
  plan,
  progress,
  styles,
  onAdvance,
  onGraded,
}: {
  deckId: string;
  item: SessionItem;
  plan: SessionPlan;
  progress: { current: number; total: number };
  styles: AppStyles;
  onAdvance: () => void;
  onGraded: (verdict: 'right' | 'wrong', assisted: boolean) => void;
}) {
  const palette = usePalette();
  const answer = item.answerText;
  const prompt = item.span ? '' : item.promptText;
  const promptPool = useMemo(
    () => plan.items.map((row) => row.promptText),
    [plan.items],
  );
  const scaffold = useMemo(
    () =>
      item.form === 'boolean'
        ? { kind: 'boolean' as const, statement: item.statement, answer: item.booleanExpected ? 'true' : 'false' }
        : scaffoldFor({
            rung: item.rung,
            answer,
            pool: plan.answerPool,
            cardId: item.targetId,
            mode: plan.recipe.mode,
            prompt,
            promptPool,
          }),
    [answer, item.booleanExpected, item.form, item.statement, item.targetId, item.rung, plan.answerPool, plan.recipe.mode, prompt, promptPool],
  );
  const shownValues = useMemo(
    () => concealRecalled(item.values, item.answerField, item.span),
    [item.answerField, item.span, item.values],
  );
  const front = useMemo(
    () => sessionFace(shownValues, plan.fields, plan.recipe, 'front'),
    [plan.fields, plan.recipe, shownValues],
  );
  const back = useMemo(
    () => sessionFace(shownValues, plan.fields, plan.recipe, 'back'),
    [plan.fields, plan.recipe, shownValues],
  );
  const reducedMotion = useReducedMotion();
  const screenWidth = Dimensions.get('window').width;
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
  const [burstVisible, setBurstVisible] = useState(false);
  const [exiting, setExiting] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const slideX = useSharedValue(0);
  const cardOpacity = useSharedValue(1);
  const effectX = useSharedValue(0);
  const effectScale = useSharedValue(1);
  const noteShakeX = useSharedValue(0);
  const checkFabScale = useSharedValue(1);
  const verdictPopScale = useSharedValue(1);

  useEffect(() => {
    setBurstVisible(false);
    setExiting(false);
    const frame = requestAnimationFrame(() => {
      runEnter(slideX, cardOpacity, reducedMotion);
    });
    return () => cancelAnimationFrame(frame);
  }, [cardOpacity, item.targetId, reducedMotion, slideX]);

  const scrollVerdictIntoView = useCallback(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, []);

  const advanceAnimated = useCallback(() => {
    if (exiting) {
      return;
    }
    setExiting(true);
    setBurstVisible(false);
    resetMotionValues(effectX, effectScale);
    noteShakeX.value = 0;
    runExit(slideX, screenWidth, onAdvance, reducedMotion);
  }, [effectScale, effectX, exiting, noteShakeX, onAdvance, reducedMotion, screenWidth, slideX]);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(plan.kind === 'practice' && !exiting)
        .activeOffsetX([-24, 24])
        .failOffsetY([-18, 18])
        .onUpdate((event) => {
          slideX.value = event.translationX;
        })
        .onEnd((event) => {
          if (event.translationX <= -SWIPE_DISTANCE) {
            runOnJS(advanceAnimated)();
          } else {
            slideX.value = withSpring(0, springSnap);
          }
        }),
    [advanceAnimated, exiting, plan.kind, slideX],
  );

  const cardMotionStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ translateX: slideX.value + effectX.value }, { scale: effectScale.value }],
  }));

  const clearScore = useCallback(() => {
    setBurstVisible(false);
    resetMotionValues(effectX, effectScale);
    verdictPopScale.value = 1;
    noteShakeX.value = 0;
    setFeedback((current) => {
      if (current.kind === 'right' || current.kind === 'wrong') {
        return { kind: 'idle', text: '' };
      }
      return current;
    });
    setScored(false);
  }, [effectScale, effectX, noteShakeX, verdictPopScale]);

  const onHint = useCallback(() => {
    if (hintUsed) {
      return;
    }
    setHintUsed(true);
    setAssisted(true);
    if (scaffold.kind === 'boolean') {
      setFeedback({ kind: 'note', text: 'No hint on true or false.' });
      return;
    }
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
      const noteText =
        scaffold.kind === 'boolean' || scaffold.kind === 'chips'
          ? 'Pick a response first.'
          : scaffold.kind === 'tiles' || scaffold.kind === 'cloze-tiles'
            ? 'Fill the blank first.'
            : 'Type a response first.';
      setFeedback({ kind: 'note', text: noteText });
      runShake(noteShakeX, motion.noteShakeAmplitude, reducedMotion);
      scrollVerdictIntoView();
      return;
    }
    const expected = scaffold.kind === 'tiles' ? scaffold.tokens.join(' ') : scaffold.answer;
    const result = checkResponse(response, expected, plan.recipe);
    if (!result.ok) {
      setFeedback({
        kind: 'note',
        text: result.reason === 'empty' ? 'Type a response first.' : 'Pick a different answer field.',
      });
      runShake(noteShakeX, motion.noteShakeAmplitude, reducedMotion);
      scrollVerdictIntoView();
      return;
    }
    const written = scored ? rungNow : nextRung(rungNow, result.verdict, assisted, answer);
    if (!scored) {
      onGraded(result.verdict, assisted);
    }
    recordAttempt({
      deckId,
      cardId: item.id,
      targetId: item.targetId,
      mode: plan.recipe.mode,
      promptField: item.promptField,
      answerField: item.answerField,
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
      text:
        result.verdict === 'right'
          ? ''
          : scaffold.kind === 'boolean'
            ? `This statement is ${scaffold.answer}.`
            : `The response is "${scaffold.answer.trim()}".`,
    });
    scrollVerdictIntoView();
  }, [
    answer,
    assisted,
    clozeFill,
    deckId,
    draft,
    item.id,
    item.answerField,
    item.promptField,
    item.targetId,
    noteShakeX,
    onGraded,
    placed,
    plan.recipe,
    reducedMotion,
    rungNow,
    scaffold,
    scored,
    scrollVerdictIntoView,
    selected,
  ]);

  useEffect(() => {
    if (feedback.kind === 'right') {
      setBurstVisible(true);
      runCelebrateScale(effectScale, reducedMotion);
      runFabPop(checkFabScale, reducedMotion);
      runVerdictPop(verdictPopScale, reducedMotion);
      const timer = setTimeout(() => setBurstVisible(false), motion.burstMs + 80);
      return () => clearTimeout(timer);
    }
    if (feedback.kind === 'wrong') {
      runShake(effectX, motion.shakeAmplitude, reducedMotion);
      runVerdictPop(verdictPopScale, reducedMotion);
      return;
    }
    if (feedback.kind === 'note' && feedback.text) {
      runShake(noteShakeX, motion.noteShakeAmplitude, reducedMotion);
    }
  }, [
    checkFabScale,
    effectScale,
    effectX,
    feedback.kind,
    feedback.text,
    noteShakeX,
    reducedMotion,
    verdictPopScale,
  ]);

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

  const onMiss = useCallback(() => {
    if (scored || plan.kind !== 'review') {
      return;
    }
    const written = nextRung(rungNow, 'wrong', false, answer);
    onGraded('wrong', false);
    recordAttempt({
      deckId,
      cardId: item.id,
      targetId: item.targetId,
      mode: plan.recipe.mode,
      promptField: item.promptField,
      answerField: item.answerField,
      response: '',
      verdict: 'wrong',
      assisted: false,
      rung: written,
    });
    setRungNow(written);
    setScored(true);
    setFeedback({
      kind: 'wrong',
      text: scaffold.kind === 'boolean' ? `This statement is ${scaffold.answer}.` : `The response is "${answer.trim()}".`,
    });
    scrollVerdictIntoView();
  }, [
    answer,
    deckId,
    item.answerField,
    item.id,
    item.promptField,
    item.targetId,
    onGraded,
    plan.kind,
    plan.recipe.mode,
    rungNow,
    scaffold,
    scored,
    scrollVerdictIntoView,
  ]);

  const levelName =
    scaffold.kind === 'boolean'
      ? 'true / false'
      : scaffold.kind === 'chips'
        ? 'chips'
        : scaffold.kind === 'tiles' || scaffold.kind === 'cloze-tiles'
          ? 'tiles'
          : 'type';
  const levelLabel = displayLevel(item.rung);
  const usesCloze = scaffold.kind === 'cloze-tiles' || scaffold.kind === 'cloze-type';
  const cue = promptLine(item.promptText, item.answerText, item.span) || front.primary;
  const typePhrase =
    (scaffold.kind === 'type' || scaffold.kind === 'cloze-type') && scaffold.phrase;
  const scoredRight = scored && feedback.kind === 'right';
  const scoredWrong = scored && feedback.kind === 'wrong';

  const onCheckFab = useCallback(() => {
    if (scoredRight || scoredWrong) {
      advanceAnimated();
      return;
    }
    onCheck();
  }, [advanceAnimated, onCheck, scoredRight, scoredWrong]);

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.screen}
      contentContainerStyle={styles.sessionStage}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      scrollEnabled={!tileDragging}
    >
      <SessionProgress current={progress.current} total={progress.total} styles={styles} />
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.sessionSheet, cardMotionStyle]}>
          <View style={styles.sessionVerdictOverlay} pointerEvents="box-none">
            <SessionVerdict
              kind={feedback.kind}
              text={
                feedback.kind === 'note'
                  ? feedback.text
                  : feedback.kind === 'wrong'
                    ? feedback.text
                    : feedback.kind === 'right'
                      ? 'Correct'
                      : ''
              }
              styles={styles}
              noteShakeX={noteShakeX}
              verdictPopScale={verdictPopScale}
              showBurst={burstVisible}
              placement="overlay"
            />
          </View>
          <FlipCard
            faceStyle={styles.sessionCard}
            washColor={scoredRight ? palette.goodWash : scoredWrong ? palette.dangerWash : null}
            flipHeader={
              <View>
                <View style={styles.faceBadge}>
                  <Text style={styles.faceBadgeText}>Front</Text>
                </View>
                <Text style={styles.rungLabel}>
                  Level {levelLabel} · {levelName}
                </Text>
                {!usesCloze && scaffold.kind !== 'boolean' && cue ? (
                  <Text style={styles.sessionPrompt}>{cue}</Text>
                ) : null}
              </View>
            }
            flipBackHeader={
              <View>
                <View style={styles.faceBadge}>
                  <Text style={styles.faceBadgeText}>Back</Text>
                </View>
              </View>
            }
            flipHint={
              <View style={styles.sessionFlipHint}>
                <Text style={styles.flipHint}>Tap to flip</Text>
              </View>
            }
            front={
              <>
                {scaffold.kind === 'boolean' ? (
                  <>
                    <Text style={styles.sessionPrompt}>{scaffold.statement}</Text>
                    <Text style={styles.chipPrompt}>True or false?</Text>
                    <View style={styles.chipWrap}>
                      {(['true', 'false'] as const).map((option) => (
                        <Chip
                          key={option}
                          label={option === 'true' ? 'True' : 'False'}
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
                {scaffold.kind === 'chips' ? (
                  <>
                    <Text style={styles.chipPrompt}>Pick the {item.answerField}.</Text>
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
                    {showMask && scaffold.kind === 'cloze-type' && scaffold.answer ? (
                      <Text style={styles.typeHint}>{typeHintLabel(scaffold.answer)}</Text>
                    ) : null}
                    <SessionExampleCloze
                      before={scaffold.before}
                      after={scaffold.after}
                      caption=""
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
                        placeholder="________"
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
              </>
            }
            back={
              <>
                {back.primary ? <Text style={styles.sessionPrompt}>{back.primary}</Text> : null}
                {back.secondary ? <Text style={[styles.sessionSecondary, { marginTop: 16 }]}>{back.secondary}</Text> : null}
              </>
            }
          />
        </Animated.View>
      </GestureDetector>
      <View style={styles.sessionFabRow}>
        {plan.kind === 'practice' ? (
          <Fab
            label="Skip"
            symbol="xmark"
            fallback="×"
            tint={palette.text}
            circleStyle={styles.sessionFabCircle}
            styles={styles}
            onPress={advanceAnimated}
          />
        ) : scored ? null : (
          <Fab
            label="Miss"
            symbol="arrow.uturn.backward"
            fallback="↺"
            tint={palette.text}
            circleStyle={styles.sessionFabCircle}
            styles={styles}
            onPress={onMiss}
          />
        )}
        {plan.kind === 'practice' ? (
          <Fab
            label="Hint"
            symbol="lightbulb"
            fallback="💡"
            tint={palette.text}
            circleStyle={[styles.sessionFabCircle, hintUsed ? styles.sessionFabCirclePressed : undefined]}
            styles={styles}
            onPress={onHint}
          />
        ) : null}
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
          popScale={checkFabScale}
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
  popScale,
  onPress,
}: {
  label: string;
  symbol: 'xmark' | 'lightbulb' | 'checkmark' | 'arrow.right' | 'arrow.uturn.backward';
  fallback: string;
  tint: string;
  circleStyle: StyleProp<ViewStyle>;
  styles: AppStyles;
  popScale?: SharedValue<number>;
  onPress: () => void;
}) {
  const popStyle = useAnimatedStyle(() => ({
    transform: [{ scale: popScale?.value ?? 1 }],
  }));
  return (
    <View style={styles.sessionFab}>
      <Animated.View style={popStyle}>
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
      </Animated.View>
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
  if (scaffold.kind === 'boolean' || scaffold.kind === 'chips') {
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
