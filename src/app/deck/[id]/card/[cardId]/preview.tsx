// Tall 3:4 preview card. Flip by tapping the card; Front/Back badge; no Flip button.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Text, View } from 'react-native';

import { contentForFace, type Recipe } from '@/domain';
import { getCard, getDeckDetail } from '@/db/decks';
import { FlipCard } from '@/ui/flip-card';
import { headerCtaItems } from '@/ui/header-cta';
import { routeParam } from '@/ui/route-param';
import { useAppStyles } from '@/ui/theme';

type Boot = {
  missing: boolean;
  fields: string[];
  recipe: Recipe | null;
  values: Record<string, string>;
};

function bootPreview(id: string, cardId: string): Boot {
  const detail = getDeckDetail(id);
  if (!detail) {
    return { missing: true, fields: [], recipe: null, values: {} };
  }
  const card = getCard(cardId);
  if (!card) {
    return { missing: true, fields: [], recipe: null, values: {} };
  }
  return {
    missing: false,
    fields: detail.fields,
    recipe: detail.recipe,
    values: card.values,
  };
}

export default function CardPreviewScreen() {
  const styles = useAppStyles();
  const params = useLocalSearchParams<{ id: string; cardId: string }>();
  const id = routeParam(params.id);
  const cardId = routeParam(params.cardId);

  const boot = useMemo(() => bootPreview(id, cardId), [cardId, id]);

  const front = useMemo(() => {
    if (!boot.recipe) {
      return { primary: '', secondary: '' };
    }
    return contentForFace(boot.values, boot.fields, boot.recipe, 'front');
  }, [boot.fields, boot.recipe, boot.values]);

  const back = useMemo(() => {
    if (!boot.recipe) {
      return { primary: '', secondary: '' };
    }
    return contentForFace(boot.values, boot.fields, boot.recipe, 'back');
  }, [boot.fields, boot.recipe, boot.values]);

  const done = useCallback(() => {
    router.back();
  }, []);

  if (boot.missing) {
    return (
      <View style={styles.screen}>
        <View style={styles.listContent}>
          <Text style={styles.body}>This card is not on the phone.</Text>
        </View>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Preview',
          headerBackButtonDisplayMode: 'minimal',
          unstable_headerRightItems: () => headerCtaItems('Done', done),
        }}
      />
      <View style={[styles.screen, { alignItems: 'center', justifyContent: 'center' }]}>
        <FlipCard
          flipOnCardPress
          cardStyle={styles.flipCard}
          front={
            <>
              <View style={styles.faceBadge}>
                <Text style={styles.faceBadgeText}>Front</Text>
              </View>
              <Text style={styles.prompt}>{front.primary}</Text>
              {front.secondary ? <Text style={[styles.body, { marginTop: 16 }]}>{front.secondary}</Text> : null}
            </>
          }
          back={
            <>
              <View style={styles.faceBadge}>
                <Text style={styles.faceBadgeText}>Back</Text>
              </View>
              <Text style={styles.prompt}>{back.primary}</Text>
              {back.secondary ? <Text style={[styles.body, { marginTop: 16 }]}>{back.secondary}</Text> : null}
            </>
          }
          flipHint={<Text style={styles.flipHint}>Tap to flip</Text>}
        />
      </View>
    </>
  );
}
