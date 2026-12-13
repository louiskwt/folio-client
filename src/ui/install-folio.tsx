// Quiet Home Screen install moment. iOS only gets Web Push after Add to Home Screen.

import { Image } from 'expo-image';
import { memo } from 'react';
import { Text, View } from 'react-native';

import type { AppStyles } from './theme';

const folioMark = require('../../assets/images/folio-mark.png');

type InstallFolioProps = {
  styles: AppStyles;
  ios: boolean;
};

export const InstallFolio = memo(function InstallFolio({ styles, ios }: InstallFolioProps) {
  return (
    <View style={styles.installPanel} accessibilityRole="summary">
      <Image source={folioMark} style={styles.installMark} accessibilityIgnoresInvertColors />
      <Text style={styles.installTitle}>Keep Folio on the Home Screen</Text>
      <Text style={styles.installBody}>
        {ios
          ? 'Share, then Add to Home Screen. Open Folio from there so Review can reach you when it is due.'
          : 'Install Folio from the browser menu. Reminders only arrive after it lives on the Home Screen.'}
      </Text>
    </View>
  );
});
