import React from 'react';
import {
  Alert,
  BackHandler,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { TrainAutocompleteInput } from '../../components/TrainAutocompleteInput';
import { Card, Header, PrimaryButton, Screen } from '../../components/ui';
import { useAuth } from '../../auth/AuthContext';
import { useLiveTrainStatus } from '../../hooks/useRailwayData';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  journeyAlarmTimeFromClock,
  saveLiveJourneyAlerts,
  stationDepartureAlarmTime,
} from '../../services/alertService';
import { resolveTrainCode } from '../../services/railwayReferenceService';
import { saveRecentTrainSearch } from '../../services/recentSearchService';
import {
  AnimatedReloadIcon,
  LiveJourneyProgress,
  LiveRouteStatusList,
  StackProps,
  StatusBlock,
  styles,
  trainIcon,
  translateOperationalText,
} from './shared';
import { colors } from '../../theme/colors';

type LiveRunDay = 'yesterday' | 'today' | 'tomorrow';

const runDays: LiveRunDay[] = ['yesterday', 'today', 'tomorrow'];

const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);

  return next;
};

const formatDdMmYyyy = (date: Date) =>
  [
    String(date.getDate()).padStart(2, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    date.getFullYear(),
  ].join('-');

const parseDdMmYyyy = (value?: string) => {
  const isoMatch = value?.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const parsed = new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3]),
    );

    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  }

  const match = value?.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (!match) {
    return undefined;
  }

  const first = Number(match[1]);
  const second = Number(match[2]);
  const year = Number(match[3].length === 2 ? `20${match[3]}` : match[3]);
  const day = first > 12 ? first : second;
  const month = first > 12 ? second : first;
  const parsed = new Date(year, month - 1, day);

  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
};

const runDateForDay = (day: LiveRunDay) => {
  const offset = day === 'yesterday' ? -1 : day === 'tomorrow' ? 1 : 0;

  return formatDdMmYyyy(addDays(new Date(), offset));
};

const initialRunDay = (date?: string): LiveRunDay => {
  const parsed = parseDdMmYyyy(date);
  if (!parsed) {
    return 'today';
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  parsed.setHours(0, 0, 0, 0);

  const diffDays = Math.round(
    (parsed.getTime() - today.getTime()) / (24 * 60 * 60 * 1000),
  );

  if (diffDays === -1) {
    return 'yesterday';
  }

  if (diffDays === 1) {
    return 'tomorrow';
  }

  return 'today';
};

const parseDelayMinutes = (value?: string) => {
  const text = value?.toLowerCase() ?? '';
  const hourMatch = text.match(/(\d+)\s*(?:h|hr|hrs|hour|hours)/);
  const minuteMatch = text.match(/(\d+)\s*(?:m|min|mins|minute|minutes)/);

  return Number(hourMatch?.[1] ?? 0) * 60 + Number(minuteMatch?.[1] ?? 0);
};

const addMinutesToClock = (value?: string, minutes = 0) => {
  const match = value?.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (!match) {
    return value;
  }

  const date = new Date();
  date.setHours(Number(match[1]), Number(match[2]) + minutes, 0, 0);

  return `${String(date.getHours()).padStart(2, '0')}:${String(
    date.getMinutes(),
  ).padStart(2, '0')}`;
};

export function LiveStatusScreen({
  navigation,
  route,
}: StackProps<'LiveStatus'>) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const backPromptHandled = React.useRef(false);
  const [selectedRunDay, setSelectedRunDay] = React.useState<LiveRunDay>(
    initialRunDay(route.params?.date),
  );
  const [trainId, setTrainId] = React.useState(route.params?.trainId ?? '');
  const [submittedTrainId, setSubmittedTrainId] = React.useState(
    route.params?.trainId ?? '',
  );
  const [submittedRunDate, setSubmittedRunDate] = React.useState(
    runDateForDay(initialRunDay(route.params?.date)),
  );
  const [validationError, setValidationError] = React.useState('');
  const {
    data: status,
    loading,
    error,
    refresh,
  } = useLiveTrainStatus(submittedTrainId, {
    skipEmpty: true,
    date: submittedRunDate,
  });
  const effectiveFrom = route.params?.from || status?.route[0]?.station;
  const effectiveTo =
    route.params?.to || status?.route[status.route.length - 1]?.station;
  const delayMinutes = parseDelayMinutes(status?.delay);
  const displayStatus =
    status && route.params?.depart
      ? {
          ...status,
          scheduledTime:
            status.scheduledTime && status.scheduledTime !== '--'
              ? status.scheduledTime
              : route.params.depart,
          expectedTime:
            status.expectedTime && status.expectedTime !== '--'
              ? status.expectedTime
              : addMinutesToClock(route.params.depart, delayMinutes) || '--',
        }
      : status;

  const submitTrain = () => {
    const nextTrainId = resolveTrainCode(trainId);
    if (!nextTrainId) {
      setValidationError(t('trainRequired'));
      return;
    }

    setValidationError('');
    setSubmittedTrainId(nextTrainId);
    setSubmittedRunDate(runDateForDay(selectedRunDay));
  };

  const changeRunDay = (day: LiveRunDay) => {
    setSelectedRunDay(day);
    if (submittedTrainId) {
      setSubmittedRunDate(runDateForDay(day));
    }
  };

  const maybeShowJourneyAlertPrompt = React.useCallback(
    (continueBack: () => void) => {
      if (backPromptHandled.current) {
        return false;
      }

      if (!status?.trainId || !effectiveFrom || !effectiveTo) {
        console.log('[LiveStatus] journey alarm popup skipped', {
          reason: 'missing-train-or-stations',
          trainId: status?.trainId,
          from: effectiveFrom,
          to: effectiveTo,
        });
        return false;
      }

      const statusForAlarm = {
        ...status,
        runDate: status.runDate || submittedRunDate,
      };
      const sourceAlarmTime =
        stationDepartureAlarmTime(statusForAlarm, effectiveFrom, status.delay) ??
        journeyAlarmTimeFromClock(
          statusForAlarm.runDate,
          route.params?.depart,
          status.delay,
        );

      if (!sourceAlarmTime || sourceAlarmTime <= Date.now()) {
        backPromptHandled.current = true;
        console.log('[LiveStatus] journey alarm popup skipped', {
          reason: 'source-alarm-time-expired-or-missing',
          trainId: status.trainId,
          from: effectiveFrom,
          depart: route.params?.depart,
          delay: status.delay,
          sourceAlarmTime,
          now: Date.now(),
        });
        return false;
      }

      Alert.alert(
        'Set train alarms?',
        'Do you want SureTrip to ring an alarm 15 minutes before this train leaves your boarding station and 15 minutes before it reaches your destination?',
        [
          {
            text: 'No, thanks',
            style: 'cancel',
            onPress: () => {
              backPromptHandled.current = true;
              saveRecentTrainSearch(user?.uid, {
                trainId: status.trainId,
                trainName: status.trainName,
                runDate: status.runDate || submittedRunDate,
                from: effectiveFrom,
                to: effectiveTo,
                sourceDepartureTime: route.params?.depart,
                destinationArrivalTime: route.params?.arrive,
                stationAlertsEnabled: false,
                currentStation: status.currentStation,
                nextStation: status.nextStation,
                delay: status.delay,
                runState: status.runState,
              }).catch(() => undefined);
              continueBack();
            },
          },
          {
            text: 'Yes, set alarms',
            onPress: () => {
              backPromptHandled.current = true;
              saveLiveJourneyAlerts(user?.uid, {
                trainId: status.trainId,
                trainName: status.trainName,
                runDate: status.runDate || submittedRunDate,
                route: status.route,
                from: effectiveFrom,
                to: effectiveTo,
                sourceDepartureTime: route.params?.depart,
                destinationArrivalTime: route.params?.arrive,
                currentStation: status.currentStation,
                nextStation: status.nextStation,
                delay: status.delay,
                runState: status.runState,
              }).finally(continueBack);
            },
          },
        ],
      );

      return true;
    },
    [
      effectiveFrom,
      effectiveTo,
      route.params?.arrive,
      route.params?.depart,
      status,
      submittedRunDate,
      user?.uid,
    ],
  );

  const handleBack = React.useCallback(() => {
    const prompted = maybeShowJourneyAlertPrompt(navigation.goBack);
    if (!prompted) {
      navigation.goBack();
    }
  }, [maybeShowJourneyAlertPrompt, navigation]);

  React.useEffect(() => {
    if (!status?.trainId) {
      return;
    }

    saveRecentTrainSearch(user?.uid, {
      trainId: status.trainId,
      trainName: status.trainName,
      currentStation: status.currentStation,
      nextStation: status.nextStation,
      delay: status.delay,
      runState: status.runState,
      runDate: submittedRunDate,
      from: effectiveFrom,
      to: effectiveTo,
      sourceDepartureTime: route.params?.depart,
      destinationArrivalTime: route.params?.arrive,
    }).catch(() => undefined);
  }, [
    effectiveFrom,
    effectiveTo,
    route.params?.arrive,
    route.params?.depart,
    status,
    submittedRunDate,
    user?.uid,
  ]);

  React.useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', event => {
      const prompted = maybeShowJourneyAlertPrompt(() =>
        navigation.dispatch(event.data.action),
      );
      if (prompted) {
        event.preventDefault();
      }
    });

    return unsubscribe;
  }, [maybeShowJourneyAlertPrompt, navigation]);

  React.useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => maybeShowJourneyAlertPrompt(navigation.goBack),
    );

    return () => subscription.remove();
  }, [maybeShowJourneyAlertPrompt, navigation]);

  return (
    <Screen 
     padded={false}
          backgroundTopColor={colors.primaryButtonColor}
          backgroundBottomColor={colors.soft}
          backgroundTopRatio={0.25}>
      <Header
        title={t('liveTrainStatus')}
        subtitle={
          status ? `${status.trainId} · ${status.trainName}` : undefined
        }
        onBack={handleBack}
        right={
          status ? (
            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={refresh}
              style={[
                styles.reloadButton,
                loading && styles.disabledReloadButton,
              ]}
            >
              <AnimatedReloadIcon
                spinning={loading}
                style={styles.reloadImage}
              />
            </Pressable>
          ) : null
        }
      />
      <ScrollView
        contentContainerStyle={styles.liveContent}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
      >
        <Card style={styles.liveSearchCard}>
          <Text style={styles.label}>{t('trainNumber')}</Text>
          <TrainAutocompleteInput
            placeholder={t('trainNumberOrName')}
            value={trainId}
            onChangeText={setTrainId}
            icon={trainIcon}
          />
          <View style={styles.liveDaySelector}>
            <Text style={styles.label}>{t('trainRunDay')}</Text>
            <View style={styles.liveDayTabs}>
              {runDays.map(day => {
                const active = day === selectedRunDay;

                return (
                  <Pressable
                    key={day}
                    accessibilityRole="button"
                    onPress={() => changeRunDay(day)}
                    style={[
                      styles.liveDayTab,
                      active && styles.activeLiveDayTab,
                    ]}
                  >
                    <Text
                      style={[
                        styles.liveDayTabTitle,
                        active && styles.activeLiveDayTabTitle,
                      ]}
                    >
                      {t(day)}
                    </Text>
                    <Text
                      style={[
                        styles.liveDayTabDate,
                        active && styles.activeLiveDayTabDate,
                      ]}
                    >
                      {runDateForDay(day)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <PrimaryButton title={t('trackLive')} onPress={submitTrain} />
        </Card>
        <StatusBlock
          loading={loading}
          error={validationError || error}
          empty={
            !loading &&
            !validationError &&
            !error &&
            submittedTrainId &&
            !status
              ? t('noLiveStatus')
              : undefined
          }
        />
        {status ? (
          <>
            <LiveJourneyProgress status={displayStatus ?? status} />
            {status.route.length ? (
              <LiveRouteStatusList
                stops={status.route}
                runState={status.runState}
              />
            ) : null}
            <Text style={styles.updated}>
              {t('lastUpdated')}:{' '}
              {translateOperationalText(status.lastUpdated, t)}
            </Text>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
