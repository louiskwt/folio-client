import { Text, TextInput, View } from 'react-native';

import { SessionClozeTileBank } from '@/ui/session-cloze-tile-bank';
import type { AppStyles } from '@/ui/theme';
import type { GestureType } from 'react-native-gesture-handler';

type SessionExampleClozeProps = {
  before: string;
  after: string;
  caption: string;
  styles: AppStyles;
  paletteSecondary: string;
  cardPan: GestureType;
  mode: 'tiles' | 'type';
  fill: string | null;
  draft: string;
  bank: readonly string[];
  phrase: boolean;
  scored: boolean;
  onDraftChange: (value: string) => void;
  onCheck: () => void;
  onPlaceWord: (bankIndex: number) => void;
  onReturnWord: () => void;
  onDragActiveChange: (active: boolean) => void;
};

export function SessionExampleCloze({
  before,
  after,
  caption,
  styles,
  paletteSecondary,
  cardPan,
  mode,
  fill,
  draft,
  bank,
  phrase,
  scored,
  onDraftChange,
  onCheck,
  onPlaceWord,
  onReturnWord,
  onDragActiveChange,
}: SessionExampleClozeProps) {
  return (
    <View style={styles.clozeBlock}>
      {mode === 'tiles' ? (
        <SessionClozeTileBank
          before={before}
          after={after}
          fill={fill}
          bank={bank}
          cardPan={cardPan}
          styles={styles}
          onPlaceWord={onPlaceWord}
          onReturnWord={onReturnWord}
          onDragActiveChange={onDragActiveChange}
        />
      ) : (
        <View style={styles.clozeSentence}>
          {before ? <Text style={styles.clozeText}>{before}</Text> : null}
          <TextInput
            value={draft}
            onChangeText={onDraftChange}
            style={styles.clozeInput}
            placeholder="________"
            placeholderTextColor={paletteSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            blurOnSubmit={!phrase}
            onSubmitEditing={!phrase && !scored ? onCheck : undefined}
          />
          {after ? <Text style={styles.clozeText}>{after}</Text> : null}
        </View>
      )}
      {caption ? <Text style={styles.sessionSecondary}>{caption}</Text> : null}
    </View>
  );
}