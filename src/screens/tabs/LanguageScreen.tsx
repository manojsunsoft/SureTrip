import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Header, Screen } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import { LanguageCode, languageOptions } from '../../i18n/translations';
import { RootStackParamList } from '../../navigation/types';
import { styles } from './shared';
import { colors } from '../../theme/colors';

export function LanguageScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Language'>) {
  const { language, setLanguage, t } = useLanguage();

  return (
    <Screen  padded={false}
          backgroundTopColor={colors.primaryButtonColor}
          backgroundBottomColor={colors.soft}
          backgroundTopRatio={0.25}>
      <Header
        title={t('chooseLanguage')}
        subtitle={t('indiaOnly')}
        onBack={navigation.goBack}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {languageOptions.map(item => {
          const selected = item.code === language;

          return (
            <Pressable
              key={item.code}
              accessibilityRole="button"
              style={[styles.languageRow, selected && styles.selectedLanguage]}
              onPress={() => setLanguage(item.code as LanguageCode)}
            >
              <View style={styles.languageBadge}>
                <Text style={styles.languageCode}>
                  {item.code.toUpperCase()}
                </Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>{item.nativeLabel}</Text>
                <Text style={styles.body}>{item.label}</Text>
              </View>
              {selected ? (
                <Text style={styles.selectedText}>✓ {t('selected')}</Text>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </Screen>
  );
}
