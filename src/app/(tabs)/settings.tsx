import { router } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/ui/button';
import { useAppStyles } from '@/ui/theme';

export default function SettingsScreen() {
  const styles = useAppStyles();
  const insets = useSafeAreaInsets();

  const openSeeds = useCallback(() => {
    router.push('/seeds');
  }, []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={[styles.homeHeader, { justifyContent: 'flex-start' }]}>
        <Text style={styles.brandTitle}>Settings</Text>
      </View>
      <View style={[styles.listContent, styles.stack]}>
        <Text style={styles.body}>
          Folio keeps decks on this phone. Studying and export do not use the network. Appearance follows the system
          light or dark setting.
        </Text>
        <Text style={styles.meta}>Public discovery is coming; marking a deck public still stores it only locally.</Text>
        <Button label="Remix a seed" onPress={openSeeds} styles={styles} />
      </View>
    </View>
  );
}
