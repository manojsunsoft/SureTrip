import React from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Card, Header, Screen } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  AlertKind,
  getAlerts,
  type AlertItem,
} from '../../services/alertService';
import { styles, TabProps } from './shared';
import { colors } from '../../theme/colors';

type AlertTab = 'all' | AlertKind;

const alertParamText = (
  value: string | undefined,
  t: ReturnType<typeof useLanguage>['t'],
) => {
  if (value === 'confirmedAlertStatus') {
    return t('confirmedAlertStatus');
  }

  if (value === 'partiallyConfirmedAlertStatus') {
    return t('partiallyConfirmedAlertStatus');
  }

  return value ?? '';
};

const interpolateAlertText = (
  template: string,
  params: Record<string, string> | undefined,
  t: ReturnType<typeof useLanguage>['t'],
) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
    alertParamText(params?.[key], t),
  );

const getLegacyAlertDisplayText = (
  alert: AlertItem,
  t: ReturnType<typeof useLanguage>['t'],
) => {
  const delayed = alert.body.match(/^(.+) is delayed by (.+)\.$/);
  if (alert.title === 'Train Delayed' && delayed) {
    return {
      title: t('trainDelayedAlertTitle'),
      body: interpolateAlertText(
        t('trainDelayedAlertBody'),
        { train: delayed[1], delay: delayed[2] },
        t,
      ),
    };
  }

  const cancelled = alert.body.match(/^(.+) is cancelled\.$/);
  if (alert.title === 'Train Cancelled' && cancelled) {
    return {
      title: t('trainCancelledAlertTitle'),
      body: interpolateAlertText(
        t('trainCancelledAlertBody'),
        { train: cancelled[1] },
        t,
      ),
    };
  }

  const platformChanged = alert.body.match(
    /^New platform for (.+) is PF (.+)\.$/,
  );
  if (alert.title === 'Platform Changed' && platformChanged) {
    return {
      title: t('platformChangedAlertTitle'),
      body: interpolateAlertText(
        t('platformChangedAlertBody'),
        { train: platformChanged[1], platform: platformChanged[2] },
        t,
      ),
    };
  }

  const pnrConfirmed = alert.body.match(
    /^Your PNR (.+) is (confirmed|partially confirmed)\.$/,
  );
  if (alert.title === 'PNR Confirmed' && pnrConfirmed) {
    return {
      title: t('pnrConfirmedAlertTitle'),
      body: interpolateAlertText(
        t('pnrConfirmedAlertBody'),
        {
          pnr: pnrConfirmed[1],
          status:
            pnrConfirmed[2] === 'confirmed'
              ? 'confirmedAlertStatus'
              : 'partiallyConfirmedAlertStatus',
        },
        t,
      ),
    };
  }

  return {
    title: alert.title,
    body: alert.body,
  };
};

const getAlertDisplayText = (
  alert: AlertItem,
  t: ReturnType<typeof useLanguage>['t'],
) => {
  if (alert.titleKey && alert.bodyKey) {
    return {
      title: t(alert.titleKey),
      body: interpolateAlertText(t(alert.bodyKey), alert.bodyParams, t),
    };
  }

  return getLegacyAlertDisplayText(alert, t);
};

export function AlertsScreen({ navigation }: TabProps<'Alerts'>) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = React.useState<AlertTab>('all');
  const [alerts, setAlerts] = React.useState<AlertItem[]>([]);
  const tabs: { key: AlertTab; label: string }[] = [
    { key: 'all', label: t('all') },
    { key: 'train', label: t('train') },
    { key: 'pnr', label: t('pnr') },
    // System alerts are intentionally hidden for now.
  ];

  const loadAlerts = React.useCallback(() => {
    let active = true;

    getAlerts(activeTab)
      .then(items => {
        if (active) {
          setAlerts(items);
        }
      })
      .catch(() => {
        if (active) {
          setAlerts([]);
        }
      });

    return () => {
      active = false;
    };
  }, [activeTab]);

  useFocusEffect(loadAlerts);

  const openAlert = (alert: AlertItem) => {
    if (alert.kind === 'train') {
      navigation.navigate('LiveStatus', {
        trainId: alert.reference,
        date: alert.referenceDate,
      });
      return;
    }

    if (alert.kind === 'pnr') {
      navigation.navigate('PnrDetails', { pnr: alert.reference });
    }
  };

  return (
    <Screen padded={false}
    
              backgroundTopColor={colors.primaryButtonColor}
              backgroundBottomColor={colors.soft}
              backgroundTopRatio={0.25}
    >
      <Header title={t('alerts')} />
      <View style={styles.tabs}>
        {tabs.map(tab => (
          <Pressable
            key={tab.key}
            accessibilityRole="button"
            onPress={() => setActiveTab(tab.key)}
            style={styles.alertTabButton}
          >
            <Text
              style={[styles.tab, activeTab === tab.key && styles.activeTab]}
            >
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {alerts.length ? (
          alerts.map(alert => {
            const displayText = getAlertDisplayText(alert, t);

            return (
              <Pressable
                key={alert.id}
                accessibilityRole="button"
                onPress={() => openAlert(alert)}
              >
                <Card style={styles.alertCard}>
                  <View
                    style={[
                      styles.alertIcon,
                      alert.kind === 'train'
                        ? styles.blueAlert
                        : styles.greenAlert,
                    ]}
                  >
                    <Text style={styles.alertGlyph}>
                      {alert.kind === 'train' ? 'T' : 'P'}
                    </Text>
                  </View>
                  <View style={styles.flex}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.alertTitle} numberOfLines={1}>
                        {displayText.title}
                      </Text>
                      <Text style={styles.alertTime}>
                        {new Date(alert.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    </View>
                    <Text style={styles.body}>{displayText.body}</Text>
                  </View>
                </Card>
              </Pressable>
            );
          })
        ) : (
          <Card style={styles.alertCard}>
            <Text style={styles.body}>{t('noLiveAlerts')}</Text>
          </Card>
        )}
      </ScrollView>
    </Screen>
  );
}
