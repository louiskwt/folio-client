// A public deck, before it is on this phone. Remix writes a private copy.

import { router, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fetchPublicDeck } from '@/api/discovery';
import { copyImportedDeck } from '@/db/decks';
import { cardPreview, type Deck } from '@/domain';
import { CardHeap, fitPortrait, type HeapCard } from '@/ui/card-heap';
import { useReducedMotion } from '@/ui/motion';
import { routeParam } from '@/ui/route-param';
import { useShimmerOpacity } from '@/ui/shimmer';
import { useAppStyles, type AppStyles } from '@/ui/theme';

const REMIX_LABEL = 'Remix onto this phone';
const FILL = { flex: 1 };

const ShimmerCard = memo(function ShimmerCard({
  styles,
  shimmer,
}: {
  styles: AppStyles;
  shimmer: SharedValue<number>;
}) {
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const pulse = useAnimatedStyle(() => ({ opacity: shimmer.value }));
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    const nextHeight = event.nativeEvent.layout.height;
    setFrame((current) =>
      current.width === nextWidth && current.height === nextHeight ? current : { width: nextWidth, height: nextHeight },
    );
  }, []);
  const fitted = fitPortrait(frame.width, frame.height);
  return (
    <View style={FILL} onLayout={onLayout}>
      {fitted.height > 0 ? (
        <Animated.View style={[styles.tile, { alignSelf: 'center', height: fitted.height, width: fitted.width }, pulse]} />
      ) : null}
    </View>
  );
});

function promptsFor(deck: Deck): HeapCard[] {
  const cards: HeapCard[] = [];
  const promptField = deck.recipe.promptField;
  for (const id of deck.order) {
    const card = deck.cards.get(id);
    if (!card) {
      continue;
    }
    const prompt = card.values[promptField]?.replace(/\s+/g, ' ').trim();
    cards.push({ id, prompt: prompt || cardPreview(card.values, deck.fields) });
  }
  return cards;
}

export default function DiscoverScreen() {
  const params = useLocalSearchParams<{ id: string; coverUrl?: string; creator?: string }>();
  const deckId = routeParam(params.id);
  return (
    <DiscoverBody
      key={deckId}
      deckId={deckId}
      coverUrl={routeParam(params.coverUrl)}
      hintedCreator={routeParam(params.creator).trim()}
    />
  );
}

function DiscoverBody({
  deckId,
  coverUrl,
  hintedCreator,
}: {
  deckId: string;
  coverUrl: string;
  hintedCreator: string;
}) {
  const styles = useAppStyles();
  const insets = useSafeAreaInsets();
  const shimmer = useShimmerOpacity();
  const [deck, setDeck] = useState<Deck | null>(null);
  const [creator, setCreator] = useState<string | null>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [remixError, setRemixError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchPublicDeck(deckId)
      .then((result) => {
        if (cancelled) {
          return;
        }
        setDeck(result.deck);
        setCreator(result.creator ?? (hintedCreator.length > 0 ? hintedCreator : null));
        setPhase('ready');
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        setPhase('error');
      });
    return () => {
      cancelled = true;
    };
  }, [deckId, hintedCreator]);

  const cards = useMemo(() => (deck ? promptsFor(deck) : []), [deck]);

  const remix = useCallback(() => {
    if (!deck || savingRef.current) {
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setRemixError(null);
    try {
      const id = copyImportedDeck(deck, coverUrl.length > 0 ? coverUrl : null);
      router.replace({ pathname: '/deck/[id]', params: { id } });
    } catch {
      savingRef.current = false;
      setSaving(false);
      setRemixError('Couldn’t copy that deck onto this phone.');
    }
  }, [coverUrl, deck]);

  const paddingBottom = insets.bottom + 24;
  const pulse = useAnimatedStyle(() => ({ opacity: shimmer.value }));

  if (phase === 'loading') {
    return (
      <View accessibilityLabel="Loading deck" style={[styles.previewBody, { paddingBottom }]}>
        <Animated.View style={[styles.previewShimmerBar, pulse]} />
        <View style={styles.previewHeap}>
          <ShimmerCard styles={styles} shimmer={shimmer} />
        </View>
        <Animated.View style={[styles.previewShimmerButton, pulse]} />
      </View>
    );
  }

  if (phase === 'error' || !deck) {
    return (
      <View style={[styles.previewBody, { paddingBottom }]}>
        <Text style={styles.discoverySoon}>Couldn’t reach discovery.</Text>
      </View>
    );
  }

  return (
    <View style={[styles.previewBody, { paddingBottom }]}>
      <View>
        <Text style={styles.discoveryTitle}>{deck.title}</Text>
        {creator ? <Text style={styles.meta}>{creator}</Text> : null}
      </View>
      <View style={styles.previewHeap}>
        {cards.length > 0 ? (
          <CardHeap cards={cards} styles={styles} />
        ) : (
          <Text style={styles.discoverySoon}>No cards yet.</Text>
        )}
      </View>
      <SheenButton label={REMIX_LABEL} onPress={remix} disabled={saving} styles={styles} />
      {remixError ? <Text style={styles.error}>{remixError}</Text> : null}
    </View>
  );
}

const SheenButton = memo(function SheenButton({
  label,
  onPress,
  disabled,
  styles,
}: {
  label: string;
  onPress: () => void;
  disabled: boolean;
  styles: AppStyles;
}) {
  const reduced = useReducedMotion();
  const travel = useSharedValue(0);
  const width = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      cancelAnimation(travel);
      travel.value = 0;
      return;
    }
    travel.value = 0;
    travel.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) }), -1, false);
    return () => {
      cancelAnimation(travel);
    };
  }, [reduced, travel]);

  const sheenStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -64 + travel.value * (width.value + 64) }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onLayout={(event) => {
        width.value = event.nativeEvent.layout.width;
      }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        styles.sheenHost,
        pressed && !disabled ? styles.primaryPressed : undefined,
        disabled ? styles.disabled : undefined,
      ]}
    >
      <Text style={styles.primaryButtonText}>{label}</Text>
      {reduced ? null : <Animated.View pointerEvents="none" style={[styles.sheen, sheenStyle]} />}
    </Pressable>
  );
});
