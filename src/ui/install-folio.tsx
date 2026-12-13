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
          ? 'Share, then Add to Home Screen. Open Folio from that icon so it feels like an app.'
          : 'Install Folio from the browser menu so it lives on this device like an app.'}
      </Text>
    </View>
  );
});
