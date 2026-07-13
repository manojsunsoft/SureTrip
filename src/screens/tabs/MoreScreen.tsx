import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from 'react-native';
import { Header, Screen } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import { RootStackParamList } from '../../navigation/types';
import { styles } from './shared';

const appVersion = '1.0';
const androidPackageName = 'com.suretrip.app';
const appStoreSearchUrl =
  'https://apps.apple.com/search?term=SureTrip&entity=software';
const playStoreUrl = `https://play.google.com/store/apps/details?id=${androidPackageName}`;

export function MoreScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'More'>) {
  const { t } = useLanguage();
  const shareApp = () => {
    Share.share({
      title: 'SureTrip',
      message: t('shareAppMessage'),
    }).catch(() => undefined);
  };

  const rateApp = async () => {
    const storeUrl =
      Platform.OS === 'android'
        ? `market://details?id=${androidPackageName}`
        : appStoreSearchUrl;
    const fallbackUrl = Platform.OS === 'android' ? playStoreUrl : appStoreSearchUrl;

    try {
      const canOpenStore = await Linking.canOpenURL(storeUrl);
      await Linking.openURL(canOpenStore ? storeUrl : fallbackUrl);
    } catch {
      Alert.alert(t('storeUnavailableTitle'), t('storeUnavailableBody'));
    }
  };

  const active = [
    {label: t('appVersion'), value: appVersion, icon: 'i'},
    {label: t('rateApp'), action: rateApp, icon: '★'},
    {label: t('shareApp'), action: shareApp, icon: '↗'},
    {label: t('inviteFriends'), action: shareApp, icon: '+'},
    {label: t('offlineRouteView'), icon: '▣'},
    {
      label: t('trainSchedule'),
      action: () => navigation.navigate('TrainSchedule'),
      icon: '▣',
    },
    {
      label: t('seatAvailability'),
      action: () => navigation.navigate('SeatAvailability'),
      icon: '▣',
    },
    {label: t('fareEnquiry'), icon: '▣'},
    {
      label: t('language'),
      action: () => navigation.navigate('Language'),
      icon: '▣',
    },
  ];
  const soon = [
    t('ticketBooking'),
    t('confirmationProbability'),
    t('whatsAppAlerts'),
    t('refundStatus'),
    t('connectingTrains'),
  ];
  const legalLinks = [
    [t('privacyPolicy'), 'privacy'],
    [t('termsConditions'), 'terms'],
    [t('aboutUs'), 'about'],
    [t('contactUs'), 'contact'],
    [t('supportHelpCenter'), 'support'],
    [t('accountDeletionPolicy'), 'accountDeletion'],
  ] as const;

  return (
    <Screen padded={false}>
      <Header title={t('more')} onBack={navigation.goBack} />
      <ScrollView contentContainerStyle={styles.content}>
        {active.map(item => (
          <Pressable
            key={item.label}
            style={styles.menuRow}
            onPress={item.action}
            disabled={!item.action}
          >
            <Text style={styles.menuIcon}>{item.icon}</Text>
            <Text style={styles.menuText}>{item.label}</Text>
            {item.value ? (
              <Text style={styles.menuValue}>{item.value}</Text>
            ) : (
              <Text style={styles.chevron}>›</Text>
            )}
          </Pressable>
        ))}
        <Text style={styles.sectionTitle}>{t('comingSoonPhase2')}</Text>
        {soon.map(item => (
          <View key={item} style={styles.menuRow}>
            <Text style={styles.menuIconMuted}>▣</Text>
            <Text style={[styles.menuText, styles.disabled]}>{item}</Text>
            <View style={styles.soonPill}>
              <Text style={styles.soonText}>{t('comingSoon')}</Text>
            </View>
          </View>
        ))}
        <Text style={styles.sectionTitle}>{t('legalSupport')}</Text>
        {legalLinks.map(([label, page]) => (
          <Pressable
            key={page}
            style={styles.menuRow}
            onPress={() => navigation.navigate('Legal', { page })}
          >
            <Text style={styles.menuIcon}>§</Text>
            <Text style={styles.menuText}>{label}</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ))}
      </ScrollView>
    </Screen>
  );
}
