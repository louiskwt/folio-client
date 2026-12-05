// Tall 3:4 preview card. Flip by tapping the card; Front/Back badge; no Flip button.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { contentForFace, type CardFace, type Recipe } from '@/domain';
import { getCard, getDeckDetail } from '@/db/decks';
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
  const [face, setFace] = useState<CardFace>('front');

  const content = useMemo(() => {
    if (!boot.recipe) {
      return { primary: '', secondary: '' };
    }
    return contentForFace(boot.values, boot.fields, boot.recipe, face);
  }, [boot.fields, boot.recipe, boot.values, face]);

  const flip = useCallback(() => {
    setFace((current) => (current === 'front' ? 'back' : 'front'));
  }, []);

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
        <Pressable accessibilityRole="button" accessibilityLabel="Tap to flip" onPress={flip} style={styles.flipCard}>
          <View style={styles.faceBadge}>
            <Text style={styles.faceBadgeText}>{face === 'front' ? 'Front' : 'Back'}</Text>
          </View>
          <Text style={styles.prompt}>{content.primary}</Text>
          {content.secondary ? <Text style={[styles.body, { marginTop: 16 }]}>{content.secondary}</Text> : null}
          <Text style={styles.flipHint}>Tap to flip</Text>
        </Pressable>
      </View>
    </>
  );
}
