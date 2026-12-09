// Full-screen blank-deck setup: name, visibility, optional cover, live Home-tile preview.

import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { loadAccount } from '@/api/account';
import { discoveryConfigured, syncPublicDeck } from '@/api/discovery';
import { persistCoverImage, sampleCoverTone } from '@/db/cover';
import { createDeck } from '@/db/decks';
import { createId } from '@/db/ids';
import type { CoverTone, Visibility } from '@/domain';
import { Button } from '@/ui/button';
import { DeckTile } from '@/ui/deck-tile';
import { useAppStyles, usePalette } from '@/ui/theme';

export default function NewDeckScreen() {
  const styles = useAppStyles();
  const palette = usePalette();
  const [title, setTitle] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [coverTone, setCoverTone] = useState<CoverTone | null>(null);
  const [busy, setBusy] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const draftKey = useMemo(() => createId(), []);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      loadAccount()
        .then((account) => {
          if (!cancelled) {
            setSignedIn(account != null);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setSignedIn(false);
          }
        });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const previewTitle = title.trim() || 'Untitled deck';

  const pickCover = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Photos', 'Allow photo access to set a deck cover.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (result.canceled || !result.assets[0]?.uri) {
      return;
    }
    try {
      const uri = await persistCoverImage(result.assets[0].uri, draftKey);
      setCoverUri(uri);
      setCoverTone(await sampleCoverTone(uri));
    } catch {
      Alert.alert('Cover', 'Could not save that image on this phone.');
    }
  }, [draftKey]);

  const clearCover = useCallback(() => {
    setCoverUri(null);
    setCoverTone(null);
  }, []);

  const continueCreate = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const id = createDeck({
        title: previewTitle,
        visibility,
        coverUri,
        coverTone,
      });
      if (visibility === 'public') {
        syncPublicDeck(id);
      }
      router.replace({ pathname: '/deck/[id]', params: { id } });
    } finally {
      setBusy(false);
    }
  }, [busy, coverTone, coverUri, previewTitle, visibility]);

  return (
    <>
      <Stack.Screen options={{ title: 'New deck' }} />
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.listContent, styles.stack, { paddingBottom: 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.stack}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            accessibilityLabel="Deck name"
            onChangeText={setTitle}
            placeholder="Untitled deck"
            placeholderTextColor={palette.secondary}
            style={styles.input}
            value={title}
          />
        </View>

        <View style={styles.stack}>
          <Text style={styles.label}>Visibility</Text>
          <View style={styles.radioRow}>
            {(['private', 'public'] as const).map((option) => {
              const selected = visibility === option;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setVisibility(option)}
                  style={styles.radioOption}
                >
                  <View style={[styles.radioOuter, selected ? styles.radioOuterSelected : null]}>
                    {selected ? <View style={styles.radioInner} /> : null}
                  </View>
                  <Text style={styles.body}>{option === 'private' ? 'Private' : 'Public'}</Text>
                </Pressable>
              );
            })}
          </View>
          {visibility === 'public' ? (
            <Text style={styles.meta}>
              {!discoveryConfigured()
                ? 'Discovery is coming. Public decks still stay on this phone until sync exists.'
                : signedIn
                  ? 'This deck is published for discovery. Study on this phone stays local.'
                  : 'Sign in from Settings to publish this deck. Study on this phone stays local.'}
            </Text>
          ) : null}
        </View>

        <View style={styles.stack}>
          <Text style={styles.label}>Cover</Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Pressable accessibilityRole="button" onPress={pickCover} style={styles.dashedBox}>
              <Text style={styles.meta}>{coverUri ? 'Change cover image' : 'Add cover image'}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={coverUri ? clearCover : pickCover} style={styles.coverThumb}>
              {coverUri ? (
                <Image source={{ uri: coverUri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
              ) : null}
            </Pressable>
          </View>
        </View>

        <View style={styles.stack}>
          <Text style={styles.label}>Preview</Text>
          <View style={{ maxWidth: 200, alignSelf: 'center', width: '55%' }}>
            <DeckTile
              item={{ id: 'preview', title: previewTitle, cardCount: 0, coverUri, coverTone }}
              styles={styles}
              onPress={() => undefined}
              showMetaOnCover
            />
          </View>
        </View>

        <Button label="Continue" kind="primary" onPress={continueCreate} styles={styles} disabled={busy} />
      </ScrollView>
    </>
  );
}
