import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Header, PrimaryButton, Screen } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import { RootStackParamList } from '../../navigation/types';
import { styles } from './shared';

export function FavoritesScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Favorites'>) {
  const { t } = useLanguage();
  const tabs = [t('trains'), t('stations'), t('pnr')];

  return (
    <Screen padded={false}>
      <Header title={t('favorites')} onBack={navigation.goBack} />
      <View style={styles.tabs}>
        {tabs.map((tab, index) => (
          <Text key={tab} style={[styles.tab, index === 0 && styles.activeTab]}>
            {tab}
          </Text>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.favoriteRow}>
          <Text style={styles.body}>{t('noFavorites')}</Text>
        </View>
        <PrimaryButton
          title={`+  ${t('addNew')}`}
          onPress={() => navigation.goBack()}
        />
      </ScrollView>
    </Screen>
  );
}
