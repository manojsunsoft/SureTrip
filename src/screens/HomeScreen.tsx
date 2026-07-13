import React from 'react';
import {
  Image,
  ImageSourcePropType,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  useFocusEffect,
  type CompositeScreenProps,
} from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../auth/AuthContext';
import { StationAutocompleteInput } from '../components/StationAutocompleteInput';
import { Card, DatePickerField, PrimaryButton, Screen } from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import type { TranslationKey } from '../i18n/translations';
import { RootStackParamList, TabParamList } from '../navigation/types';
import {
  clearRecentSearches,
  getRecentPnrSearches,
  getRecentSearches,
  getRecentTrainSearches,
  isPastJourneyDate,
  removeRecentPnrSearch,
  removeRecentSearch,
  removeRecentTrainSearch,
  type RecentPnrSearch,
  type RecentSearch,
  type RecentTrainSearch,
} from '../services/recentSearchService';
import { isAlertRefreshEnabled } from '../services/alertService';
import {
  getStationName,
  resolveStationCode,
} from '../services/railwayReferenceService';
import { colors } from '../theme/colors';

type Props = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, 'Home'>,
  NativeStackScreenProps<RootStackParamList>
>;

type QuickActionRoute =
  | 'LiveStatus'
  | 'PnrStatus'
  | 'TrainSchedule'
  | 'SeatAvailability';

const actions: readonly [
  TranslationKey,
  TranslationKey,
  ImageSourcePropType,
  QuickActionRoute,
][] = [
  [
    'liveTrain',
    'status',
    require('../Assets/ActionIcon/LiveTrainStatus.webp'),
    'LiveStatus',
  ],
  [
    'pnr',
    'status',
    require('../Assets/ActionIcon/PNRStatus.webp'),
    'PnrStatus',
  ],
  [
    'train',
    'schedule',
    require('../Assets/ActionIcon/TrainSchedule.webp'),
    'TrainSchedule',
  ],
  [
    'seat',
    'availability',
    require('../Assets/ActionIcon/seatAvailability.webp'),
    'SeatAvailability',
  ],
] as const;

const stationIcon = require('../Assets/icons/station.webp');
const calendarIcon = require('../Assets/icons/calendar.webp');
const swapIcon = require('../Assets/icons/swap.webp');
const bellIcon = require('../Assets/ActionIcon/bell.webp');
const silentIcon = require('../Assets/ActionIcon/silent.webp');

const formatDdMmYyyy = (date: Date) =>
  [
    String(date.getDate()).padStart(2, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    date.getFullYear(),
  ].join('-');

const currentOrToday = (value?: string) =>
  value && !isPastJourneyDate(value) ? value : formatDdMmYyyy(new Date());

type PersonalInsight = {
  id: string;
  kind: 'pnr' | 'train' | 'route';
  reference: string;
  tone: 'blue' | 'green' | 'orange' | 'red';
  message: string;
  action: () => void;
};

type PersonalInsightBase = {
  message: string;
  target: 'live' | 'pnr' | 'search';
};

const interpolate = (template: string, params: Record<string, string>) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => params[key] ?? '');

const greetingKey = (): TranslationKey => {
  const hour = new Date().getHours();

  if (hour < 12) {
    return 'goodMorning';
  }

  if (hour < 17) {
    return 'goodAfternoon';
  }

  if (hour < 21) {
    return 'goodEvening';
  }

  return 'goodDay';
};

const parseJourneyDate = (value?: string) => {
  const parts = cleanDateParts(value);
  if (!parts) {
    return undefined;
  }

  const [day, month, year] = parts;
  return new Date(year, month - 1, day);
};

const cleanDateParts = (value?: string) => {
  const match = value?.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (!match) {
    return undefined;
  }

  const first = Number(match[1]);
  const second = Number(match[2]);
  const year = Number(match[3].length === 2 ? `20${match[3]}` : match[3]);

  return first > 12 ? [first, second, year] : [second, first, year];
};

const departureDelta = (
  journeyDate: string | undefined,
  departureTime: string | undefined,
  t: (key: TranslationKey) => string,
) => {
  const date = parseJourneyDate(journeyDate);
  const timeMatch = departureTime?.match(/(\d{1,2}):(\d{2})/);

  if (!date || !timeMatch) {
    return undefined;
  }

  date.setHours(Number(timeMatch[1]), Number(timeMatch[2]), 0, 0);
  const diffMinutes = Math.round((date.getTime() - Date.now()) / 60000);

  if (diffMinutes <= 0 || diffMinutes > 24 * 60) {
    return undefined;
  }

  const hours = Math.floor(diffMinutes / 60);
  const minutes = diffMinutes % 60;

  if (hours && minutes) {
    return interpolate(t('hoursMinutesShort'), {
      hours: String(hours),
      minutes: String(minutes),
    });
  }

  if (hours) {
    return interpolate(t('hoursShortFull'), { hours: String(hours) });
  }

  return interpolate(t('minutesShortFull'), { minutes: String(minutes) });
};

const isConfirmedPnrStatus = (value: string) =>
  /\b(?:CNF|CONFIRM|CONFIRMED)\b/i.test(value);

const isWaitingPnrStatus = (value: string) =>
  /\b(?:WL|WAIT|WAITING|GNWL|TQWL|PQWL|RLWL)\b/i.test(value);

const isRacPnrStatus = (value: string) => /\bRAC\b/i.test(value);

const confirmedCoachFromStatuses = (statuses: string[]) => {
  const coaches = statuses
    .filter(isConfirmedPnrStatus)
    .map(status => status.match(/\b[A-Z]{1,3}\d{1,2}\b/)?.[0])
    .filter(Boolean) as string[];
  const unique = Array.from(new Set(coaches));

  return unique.length && unique.length <= 2 ? unique.join(', ') : undefined;
};

const statusSummary = (statuses: string[]) =>
  statuses.filter(Boolean).slice(0, 3).join(', ');

const pnrInsightTone = (statuses: string[]) => {
  if (statuses.length && statuses.every(isConfirmedPnrStatus)) {
    return 'green' as const;
  }

  if (
    statuses.some(
      status => isRacPnrStatus(status) || isWaitingPnrStatus(status),
    )
  ) {
    return 'orange' as const;
  }

  return 'blue' as const;
};

const hasRealDelay = (delay?: string) => {
  const normalized = delay?.trim().toLowerCase();

  return Boolean(
    normalized &&
      normalized !== '--' &&
      !normalized.includes('right time') &&
      !normalized.includes('on time') &&
      !normalized.includes('no delay'),
  );
};

const buildTrainFacts = (
  params: {
    delta?: string;
    platform?: string;
    delay?: string;
  },
  t: (key: TranslationKey) => string,
) =>
  [
    params.delta
      ? interpolate(t('personalDepartureFact'), { time: params.delta })
      : '',
    params.platform
      ? interpolate(t('personalPlatformFact'), { platform: params.platform })
      : '',
    hasRealDelay(params.delay)
      ? interpolate(t('personalDelayFact'), { delay: params.delay ?? '' })
      : '',
  ].filter(Boolean);

const buildPnrInsight = (
  pnr: RecentPnrSearch,
  train: RecentTrainSearch | undefined,
  t: (key: TranslationKey) => string,
): PersonalInsightBase => {
  const passengerStatuses = pnr.passengerStatuses ?? [];
  const confirmedCount = passengerStatuses.filter(isConfirmedPnrStatus).length;
  const hasStatuses = passengerStatuses.length > 0;
  const allConfirmed =
    hasStatuses && confirmedCount === passengerStatuses.length;
  const partiallyConfirmed = confirmedCount > 0 && !allConfirmed;
  const rac = passengerStatuses.some(isRacPnrStatus);
  const waiting = passengerStatuses.some(isWaitingPnrStatus);
  const status = statusSummary(passengerStatuses) || t('statusUnavailable');
  const trainLabel = [pnr.trainNo, pnr.trainName].filter(Boolean).join(' ');
  const trainText =
    trainLabel || interpolate(t('personalPnrLabel'), { pnr: pnr.pnr });
  const coach = confirmedCoachFromStatuses(passengerStatuses);
  const delta = departureDelta(pnr.journeyDate, pnr.departureTime, t);
  const facts = buildTrainFacts(
    {
      delta,
      platform: pnr.platform,
      delay: train?.delay,
    },
    t,
  );

  if (pnr.chartPrepared && allConfirmed) {
    return {
      target: pnr.trainNo ? 'live' : 'pnr',
      message: [
        interpolate(
          t(coach ? 'personalChartConfirmedCoach' : 'personalChartConfirmed'),
          {
            train: trainText,
            coach: coach ?? '',
          },
        ),
        ...facts,
        pnr.trainNo ? t('tapForLiveLocation') : t('tapForPnrDetails'),
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  if (pnr.chartPrepared && (waiting || rac)) {
    return {
      target: 'pnr',
      message: interpolate(t('personalChartWaiting'), {
        pnr: pnr.pnr,
        status,
      }),
    };
  }

  if (allConfirmed) {
    return {
      target: pnr.trainNo ? 'live' : 'pnr',
      message: [
        interpolate(
          t(coach ? 'personalConfirmedCoach' : 'personalConfirmedNoCoach'),
          {
            train: trainText,
            coach: coach ?? '',
          },
        ),
        ...facts,
        pnr.trainNo ? t('tapForLiveLocation') : t('tapForPnrDetails'),
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  if (partiallyConfirmed) {
    return {
      target: 'pnr',
      message: interpolate(t('personalPartiallyConfirmed'), {
        pnr: pnr.pnr,
        status,
      }),
    };
  }

  if (rac) {
    return {
      target: 'pnr',
      message: interpolate(t('personalRacStatus'), {
        pnr: pnr.pnr,
        status,
      }),
    };
  }

  if (waiting) {
    return {
      target: 'pnr',
      message: interpolate(t('personalWaitingStatus'), {
        pnr: pnr.pnr,
        status,
      }),
    };
  }

  return {
    target: 'pnr',
    message: interpolate(t('personalPnrGeneric'), { pnr: pnr.pnr }),
  };
};

const buildTrainInsight = (
  train: RecentTrainSearch,
  t: (key: TranslationKey) => string,
): string => {
  const trainLabel = [train.trainId, train.trainName].filter(Boolean).join(' ');
  const base = hasRealDelay(train.delay)
    ? interpolate(t('personalTrainDelayed'), {
        train: trainLabel,
        delay: train.delay ?? '',
      })
    : interpolate(t('personalTrainOnTime'), { train: trainLabel });
  const station = train.currentStation
    ? interpolate(t('personalCurrentStation'), {
        station: train.currentStation,
      })
    : train.nextStation
    ? interpolate(t('personalNextStation'), {
        station: train.nextStation,
      })
    : '';

  return [base, station, t('tapForLiveLocation')].filter(Boolean).join(' ');
};

export function HomeScreen({ navigation }: Props) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const firstName = user?.name?.trim().split(/\s+/)[0] ?? 'SureTrip User';
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [date, setDate] = React.useState(() => formatDdMmYyyy(new Date()));
  const [validationError, setValidationError] = React.useState('');
  const [recentSearches, setRecentSearches] = React.useState<RecentSearch[]>(
    [],
  );
  const [recentPnrs, setRecentPnrs] = React.useState<RecentPnrSearch[]>([]);
  const [recentTrains, setRecentTrains] = React.useState<RecentTrainSearch[]>(
    [],
  );
  const [notificationsEnabled, setNotificationsEnabled] = React.useState(true);
  const [dismissedPersonalInsights, setDismissedPersonalInsights] =
    React.useState<string[]>([]);

  const loadRecentSearches = React.useCallback(() => {
    let active = true;

    Promise.all([
      getRecentSearches(user?.uid),
      getRecentPnrSearches(user?.uid),
      getRecentTrainSearches(user?.uid),
    ])
      .then(([items, pnrs, trains]) => {
        if (active) {
          setRecentSearches(items);
          setRecentPnrs(pnrs);
          setRecentTrains(trains);
        }
      })
      .catch(() => {
        if (active) {
          setRecentSearches([]);
          setRecentPnrs([]);
          setRecentTrains([]);
        }
      });

    return () => {
      active = false;
    };
  }, [user?.uid]);

  useFocusEffect(loadRecentSearches);

  useFocusEffect(
    React.useCallback(() => {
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
    }, []),
  );

  const searchTrains = () => {
    const nextFrom = resolveStationCode(from);
    const nextTo = resolveStationCode(to);
    const nextDate = date.trim();

    if (!nextFrom || !nextTo || !nextDate) {
      setValidationError(t('sourceDestinationDateRequired'));
      return;
    }

    setValidationError('');
    navigation.navigate('SearchResults', {
      from: nextFrom,
      to: nextTo,
      date: nextDate,
    });
  };

  const swapStations = () => {
    setFrom(to);
    setTo(from);
  };

  const clearAllRecentSearches = () => {
    clearRecentSearches(user?.uid)
      .then(() => setRecentSearches([]))
      .catch(() => undefined);
  };

  const openRecentSearch = (item: RecentSearch) => {
    navigation.navigate('SearchResults', {
      from: item.from,
      to: item.to,
      date: currentOrToday(item.date),
    });
  };

  const recentRouteDetails = (item: RecentSearch) => {
    const fromCode = resolveStationCode(item.from);
    const toCode = resolveStationCode(item.to);

    return {
      fromCode,
      toCode,
      fromName: getStationName(fromCode),
      toName: getStationName(toCode),
    };
  };

  const personalInsight = React.useMemo<PersonalInsight | undefined>(() => {
    const pnrInsights = recentPnrs.map(pnr => {
      const matchingTrain = recentTrains.find(
        train => train.trainId === pnr.trainNo,
      );
      const insight = buildPnrInsight(pnr, matchingTrain, t);
      const id = `pnr:${pnr.pnr}:${insight.message}`;

      return {
        id,
        kind: 'pnr' as const,
        reference: pnr.pnr,
        tone: pnrInsightTone(pnr.passengerStatuses ?? []),
        message: insight.message,
        action: () =>
          insight.target === 'live' && pnr.trainNo
            ? navigation.navigate('LiveStatus', {
                trainId: pnr.trainNo,
                date: pnr.journeyDate,
                from: pnr.fromCode || pnr.from,
                to: pnr.toCode || pnr.to,
              })
            : navigation.navigate('PnrDetails', { pnr: pnr.pnr }),
      };
    });
    const trainInsights = recentTrains.map(train => {
      const message = buildTrainInsight(train, t);

      return {
        id: `train:${train.trainId}:${train.runDate ?? ''}:${message}`,
        kind: 'train' as const,
        reference: train.trainId,
        tone: hasRealDelay(train.delay) ? ('red' as const) : ('green' as const),
        message,
        action: () =>
          navigation.navigate('LiveStatus', {
            trainId: train.trainId,
            date: currentOrToday(train.runDate),
            from: train.from,
            to: train.to,
          }),
      };
    });
    const routeInsights = recentSearches.map(item => {
      const route = recentRouteDetails(item);
      const message = interpolate(t('personalRouteSearch'), {
        from: route.fromName,
        to: route.toName,
        date: item.date,
      });

      return {
        id: `route:${item.id}:${message}`,
        kind: 'route' as const,
        reference: item.id,
        tone: 'blue' as const,
        message,
        action: () =>
          navigation.navigate('SearchResults', {
            from: item.from,
            to: item.to,
            date: currentOrToday(item.date),
          }),
      };
    });

    return [...pnrInsights, ...trainInsights, ...routeInsights].find(
      insight => !dismissedPersonalInsights.includes(insight.id),
    );
  }, [
    dismissedPersonalInsights,
    navigation,
    recentPnrs,
    recentSearches,
    recentTrains,
    t,
  ]);

  const dismissPersonalInsight = () => {
    if (personalInsight) {
      setDismissedPersonalInsights(current =>
        current.includes(personalInsight.id)
          ? current
          : [...current, personalInsight.id],
      );
      if (personalInsight.kind === 'pnr') {
        removeRecentPnrSearch(user?.uid, personalInsight.reference)
          .then(setRecentPnrs)
          .catch(() => undefined);
      } else if (personalInsight.kind === 'train') {
        removeRecentTrainSearch(user?.uid, personalInsight.reference)
          .then(setRecentTrains)
          .catch(() => undefined);
      } else {
        removeRecentSearch(user?.uid, personalInsight.reference)
          .then(setRecentSearches)
          .catch(() => undefined);
      }
    }
  };

  return (
    <Screen
      backgroundTopColor={colors.primaryButtonColor}
      backgroundBottomColor={colors.soft}
      backgroundTopRatio={0.5}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.top}>
          <View>
            <Text style={styles.hello}>
              {t(greetingKey())}, {firstName}
            </Text>
            <Text style={styles.muted}>{t('whereToGo')}</Text>
          </View>
          <Image
            source={notificationsEnabled ? bellIcon : silentIcon}
            style={styles.bellIcon}
          />
        </View>
        {personalInsight ? (
          <View
            style={[
              styles.personalCard,
              personalInsight.tone === 'green' && styles.greenPersonalCard,
              personalInsight.tone === 'orange' && styles.orangePersonalCard,
              personalInsight.tone === 'red' && styles.redPersonalCard,
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={dismissPersonalInsight}
              hitSlop={8}
              style={[
                styles.personalCloseButton,
                personalInsight.tone === 'green' &&
                  styles.greenPersonalCloseButton,
                personalInsight.tone === 'orange' &&
                  styles.orangePersonalCloseButton,
                personalInsight.tone === 'red' && styles.redPersonalCloseButton,
              ]}
            >
              <Text style={styles.personalCloseText}>×</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={personalInsight.action}
              style={styles.personalMessageButton}
            >
              <Text style={styles.personalText}>{personalInsight.message}</Text>
            </Pressable>
          </View>
        ) : null}
        <Card style={styles.searchCard}>
          <View style={styles.stationFields}>
            <StationAutocompleteInput
              placeholder={t('from')}
              value={from}
              onChangeText={setFrom}
              icon={stationIcon}
            />
            <Pressable
              accessibilityRole="button"
              onPress={swapStations}
              style={styles.swapButton}
            >
              <Image source={swapIcon} style={styles.swapIcon} />
            </Pressable>
            <StationAutocompleteInput
              placeholder={t('to')}
              value={to}
              onChangeText={setTo}
              icon={stationIcon}
            />
          </View>
          <View style={styles.dateSection}>
            <DatePickerField
              placeholder={t('date')}
              value={date}
              onChangeText={setDate}
              icon={calendarIcon}
            />
          </View>
          {validationError ? (
            <Text style={styles.errorText}>{validationError}</Text>
          ) : null}
          <PrimaryButton title={t('searchTrains')} onPress={searchTrains} />
        </Card>
        <View style={styles.rowTitle}>
          <Text style={styles.sectionTitle}>{t('quickActions')}</Text>
        </View>
        <View style={styles.actions}>
          {actions.map(([a, b, icon, route]) => (
            <Pressable
              key={route}
              style={styles.action}
              onPress={() => navigation.navigate(route)}
            >
              <View style={styles.actionIcon}>
                <Image source={icon} style={styles.actionImage} />
              </View>
              <Text style={styles.actionText}>
                {t(a as TranslationKey)}
                {'\n'}
                {t(b as TranslationKey)}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.rowTitle}>
          <Text style={styles.sectionTitle}>{t('recentSearches')}</Text>
          {recentSearches.length ? (
            <Pressable
              accessibilityRole="button"
              onPress={clearAllRecentSearches}
            >
              <Text style={styles.link}>{t('clearAll')}</Text>
            </Pressable>
          ) : null}
        </View>
        {recentSearches.length ? (
          recentSearches.map(item => {
            const route = recentRouteDetails(item);

            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                style={styles.recent}
                onPress={() => openRecentSearch(item)}
              >
                <View style={styles.recentLeft}>
                  <Text style={styles.recentDate}>{item.date}</Text>
                  <Text style={styles.recentNames} numberOfLines={1}>
                    {route.fromName} - {route.toName}
                  </Text>
                </View>
                <View style={styles.recentRight}>
                  <Text style={styles.recentRouteCode}>
                    {route.fromCode} - {route.toCode}
                  </Text>
                  <Text style={styles.recentChevron}>›</Text>
                </View>
              </Pressable>
            );
          })
        ) : (
          <View style={styles.recent}>
            <Text style={styles.muted}>{t('noSearchesYet')}</Text>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  hello: { fontSize: 20, fontWeight: '900', color: colors.surface },
  muted: { fontSize: 13, color: colors.softBlueText, marginTop: 5 },
  errorText: { fontSize: 12, color: colors.red, fontWeight: '800' },
  bellIcon: {
    width: 24,
    height: 24,
    resizeMode: 'contain',
    tintColor: colors.surface,
  },
  personalCard: {
    backgroundColor: colors.sky,
    borderRadius: 8,
    padding: 14,
    paddingRight: 44,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.blueLine,
  },
  greenPersonalCard: {
    backgroundColor: colors.successSoft,
    borderColor: colors.successLine,
  },
  orangePersonalCard: {
    backgroundColor: colors.warningSoft,
    borderColor: colors.warningLine,
  },
  redPersonalCard: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.redLine,
  },
  personalCloseButton: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 32,
    height: 32,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.blueLine,
    zIndex: 2,
  },
  greenPersonalCloseButton: { borderColor: colors.successLine },
  orangePersonalCloseButton: { borderColor: colors.warningLine },
  redPersonalCloseButton: { borderColor: colors.redLine },
  personalCloseText: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 20,
  },
  personalMessageButton: { flex: 1 },
  personalText: {
    color: colors.ink,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '800',
  },
  searchCard: {
    gap: 12,
    marginBottom: 22,
  },
  stationFields: { gap: 12, position: 'relative' },
  dateSection: { gap: 10 },
  swapButton: {
    position: 'absolute',
    right: 14,
    top: 43,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  swapIcon: {
    width: 18,
    height: 18,
    resizeMode: 'contain',
    tintColor: colors.SecondaryButtonColor,
    transform: [{ rotate: Platform.OS === 'android' ? '90deg' : '0deg' }],
  },
  rowTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: colors.ink },
  link: { fontSize: 12, color: colors.SecondaryButtonColor, fontWeight: '700' },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 8,
  },
  action: { flex: 1, alignItems: 'center' },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.sky,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionImage: {
    width: 26,
    height: 26,
    resizeMode: 'contain',
    tintColor: colors.blue,
  },
  actionText: {
    fontSize: 11,
    textAlign: 'center',
    color: colors.ink,
    fontWeight: '700',
    marginTop: 7,
  },
  recent: {
    minHeight: 72,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    marginBottom: 0,
  },
  recentLeft: { flex: 1, paddingRight: 12 },
  recentRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  recentDate: { fontSize: 12, color: colors.muted, marginBottom: 8 },
  recentNames: { fontSize: 13, color: colors.ink, fontWeight: '700' },
  recentRouteCode: { fontSize: 15, color: colors.ink, fontWeight: '700' },
  recentChevron: { fontSize: 32, lineHeight: 32 },
  chevron: { fontSize: 24, color: colors.muted },
});
