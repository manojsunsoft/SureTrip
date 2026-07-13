import { CommonActions } from '@react-navigation/native';
import React from 'react';
import {
  Alert,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Switch,
  Text,
  View,
} from 'react-native';
import { useAuth } from '../../auth/AuthContext';
import { Screen } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  isAlertRefreshEnabled,
  setAlertRefreshEnabled,
  startAlertBackgroundRefresh,
  stopAlertBackgroundRefresh,
} from '../../services/alertService';
import { colors } from '../../theme/colors';
import { profileMenuIcons, ProfileMenuRow, styles, TabProps } from './shared';

const appVersion = '1.0';
const androidPackageName = 'com.suretrip.app';
const appStoreSearchUrl =
  'https://apps.apple.com/search?term=SureTrip&entity=software';
const playStoreUrl = `https://play.google.com/store/apps/details?id=${androidPackageName}`;

export function ProfileScreen({ navigation }: TabProps<'Profile'>) {
  const { languageName, t } = useLanguage();
  const { user, signOut, deleteAccount, authError } = useAuth();
  const [notificationsEnabled, setNotificationsEnabled] = React.useState(true);
  const rows: ProfileMenuRow[] = [
    {
      icon: profileMenuIcons.suretripLogo,
      label: t('appVersion'),
      value: appVersion,
    },
    {
      icon: profileMenuIcons.question,
      label: t('rateApp'),
      action: 'rateApp',
    },
    {
      icon: profileMenuIcons.share,
      label: t('shareApp'),
      action: 'shareApp',
    },
    {
      icon: profileMenuIcons.invite,
      label: t('inviteFriends'),
      action: 'shareApp',
    },
    {
      icon: profileMenuIcons.myBookings,
      label: t('myBookings'),
      action: 'comingSoon',
    },
    {
      icon: profileMenuIcons.passengerDetails,
      label: t('passengerDetails'),
      action: 'comingSoon',
    },
    {
      icon: profileMenuIcons.savedSearches,
      label: t('savedSearches'),
      route: 'SavedSearches',
    },
    {
      icon: profileMenuIcons.paymentMethod,
      label: t('paymentMethods'),
      action: 'comingSoon',
    },
    {
      icon: profileMenuIcons.language,
      label: t('language'),
      route: 'Language',
      value: languageName,
    },
  ];
  const legalLinks = [
    {
      label: t('privacyPolicy'),
      page: 'privacy' as const,
      icon: profileMenuIcons.privacyPolicy,
    },
    {
      label: t('termsConditions'),
      page: 'terms' as const,
      icon: profileMenuIcons.termsConditions,
    },
    {
      label: t('aboutUs'),
      page: 'about' as const,
      icon: profileMenuIcons.aboutUs,
    },
    {
      label: t('contactUs'),
      page: 'contact' as const,
      icon: profileMenuIcons.contactUs,
    },
    {
      label: t('supportHelpCenter'),
      page: 'support' as const,
      icon: profileMenuIcons.helpCenter,
    },
    {
      label: t('accountDeletionPolicy'),
      page: 'accountDeletion' as const,
      icon: profileMenuIcons.accountDeletion,
    },
  ] as const;

  const resetToAuth = () => {
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: 'Auth' }],
      }),
    );
  };

  React.useEffect(() => {
    let active = true;

    isAlertRefreshEnabled()
      .then(enabled => {
        if (active) {
          setNotificationsEnabled(enabled);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const toggleNotifications = (enabled: boolean) => {
    setNotificationsEnabled(enabled);
    setAlertRefreshEnabled(enabled)
      .then(() => {
        if (enabled) {
          return startAlertBackgroundRefresh();
        }

        stopAlertBackgroundRefresh();
        return undefined;
      })
      .catch(() => setNotificationsEnabled(current => !current));
  };

  const showComingSoon = () => {
    Alert.alert(t('comingSoonFeatureTitle'), t('comingSoonFeatureBody'));
  };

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

  const confirmSignOut = () => {
    Alert.alert(t('signOutConfirmTitle'), t('signOutConfirmBody'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('signOut'),
        style: 'destructive',
        onPress: () => {
          signOut()
            .then(resetToAuth)
            .catch(() => undefined);
        },
      },
    ]);
  };

  const confirmDeleteAccount = () => {
    Alert.alert(t('deleteAccountConfirmTitle'), t('deleteAccountConfirmBody'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: () => {
          deleteAccount()
            .then(resetToAuth)
            .catch(() => undefined);
        },
      },
    ]);
  };

  return (
    <Screen
    //  padded={false}
          backgroundTopColor={colors.primaryButtonColor}
          backgroundBottomColor={colors.soft}
          backgroundTopRatio={0.3}
    
    >
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.profileTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {user?.name?.slice(0, 2).toUpperCase() ?? 'ST'}
            </Text>
          </View>
          <View>
            <Text style={[styles.title,{color: colors.SecondaryButtonColor}]}>{user?.name ?? 'SureTrip User'}</Text>
            <Text style={[styles.body,{color: colors.soft}]}>
              {user?.phone ?? t('trainCompanionAccount')}
            </Text>
            <Text style={[styles.body,{color: colors.soft}]}>{user?.email ?? t('signInToSync')}</Text>
          </View>
        </View>
        {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
        {rows.map(({ icon, label, route, action, value }) => (
          <Pressable
            key={label}
            style={styles.menuRow}
            onPress={() => {
              if (action === 'comingSoon') {
                showComingSoon();
                return;
              }

              if (action === 'rateApp') {
                rateApp();
                return;
              }

              if (action === 'shareApp') {
                shareApp();
                return;
              }

              if (route) {
                navigation.navigate(route);
              }
            }}
            disabled={!route && !action}
          >
            <Image source={icon} style={styles.menuImageIcon} />
            <Text style={styles.menuText}>{label}</Text>
            {value ? <Text style={styles.menuValue}>{value}</Text> : null}
            {route || action ? <Text style={styles.chevron}>›</Text> : null}
          </Pressable>
        ))}
        <View style={styles.menuRow}>
          <Image
            source={profileMenuIcons.notifications}
            style={styles.menuImageIcon}
          />
          <Text style={styles.menuText}>{t('notifications')}</Text>
          <Text style={styles.menuValue}>
            {notificationsEnabled ? t('on') : t('off')}
          </Text>
          <Switch
            value={notificationsEnabled}
            onValueChange={toggleNotifications}
            trackColor={{ false: colors.line, true: colors.SecondaryButtonColor }}
            thumbColor={colors.surface}
            ios_backgroundColor={colors.line}
          />
        </View>
        <Text style={styles.sectionTitle}>{t('legalRequiredPages')}</Text>
        {legalLinks.map(({ label, page, icon }) => (
          <Pressable
            key={page}
            accessibilityRole="button"
            style={styles.menuRow}
            onPress={() => navigation.navigate('Legal', { page })}
          >
            <Image source={icon} style={styles.menuImageIcon} />
            <Text style={styles.menuText}>{label}</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          style={styles.menuRow}
          onPress={confirmSignOut}
        >
          <Image
            source={profileMenuIcons.signOut}
            style={styles.menuImageIcon}
          />
          <Text style={styles.menuText}>{t('signOut')}</Text>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          style={styles.dangerRow}
          onPress={confirmDeleteAccount}
        >
          <Image
            source={profileMenuIcons.deleteAccount}
            style={styles.dangerImageIcon}
          />
          <Text style={styles.dangerText}>{t('deleteAccount')}</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}
