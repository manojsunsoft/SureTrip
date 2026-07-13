import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  ImageStyle,
  ImageSourcePropType,
  Pressable,
  ScrollView,
  StyleSheet,
  StyleProp,
  Text,
  View,
} from 'react-native';
import { Card } from '../../components/ui';
import type { Train } from '../../data/trains';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import { RootStackParamList } from '../../navigation/types';
import { getStationName } from '../../services/railwayReferenceService';
import {
  type LiveTrainRouteStop,
  type LiveTrainStatus,
} from '../../services/railwayService';
import { colors, shadow } from '../../theme/colors';

export const calendarIcon = require('../../Assets/icons/calendar.webp');
export const reloadIcon = require('../../Assets/icons/reload.webp');
export const seatAvailabilityIcon = require('../../Assets/ActionIcon/seatAvailability.webp');
export const shareIcon = require('../../Assets/icons/share.webp');
export const stationIcon = require('../../Assets/icons/station.webp');
export const trainCoachIcon = require('../../Assets/icons/traincoach.webp');
export const trainIcon = require('../../Assets/TabIcons/train.webp');

export const travelClassOptions = [
  { value: 'SL', label: 'Sleeper' },
  { value: '3A', label: 'AC 3 Tier' },
  { value: '2A', label: 'AC 2 Tier' },
  { value: '1A', label: 'AC First' },
  { value: 'CC', label: 'Chair Car' },
  { value: '2S', label: 'Second Sitting' },
  { value: '3E', label: 'AC 3 Economy' },
  { value: 'EC', label: 'Exec Chair' },
];

export const quotaOptions = [
  { value: 'GN', label: 'General' },
  { value: 'TQ', label: 'Tatkal' },
  { value: 'PT', label: 'Premium Tatkal' },
  { value: 'LD', label: 'Ladies' },
  { value: 'SS', label: 'Senior Citizen' },
  { value: 'HP', label: 'Physically Handicapped' },
];

export type StackProps<RouteName extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, RouteName>;

export const stationCode = (value?: string, fallback = '---') => {
  const match = value?.match(/\(([A-Z0-9]+)\)/);
  return match?.[1] ?? value?.trim().slice(0, 5).toUpperCase() ?? fallback;
};

export const stationLabel = (value?: string, fallback = '---') =>
  value?.trim() || fallback;

export const titleCase = (value: string) =>
  value.toLowerCase().replace(/\b\w/g, item => item.toUpperCase());

export const routeCityName = (value: string) => {
  const trimmed = value.trim();
  const code = stationCode(trimmed, trimmed);
  const stationName = /^[A-Z0-9]{2,5}$/.test(trimmed.toUpperCase())
    ? getStationName(code)
    : trimmed;
  return titleCase(stationName || trimmed);
};

export type SortMode = 'departure' | 'duration' | 'arrival';
export type TrainDecision = {
  train: Train;
  title: string;
  reasons: string[];
};

export type SeatAvailabilityPreviewRow = NonNullable<
  NonNullable<RootStackParamList['SeatAvailability']>['previewRows']
>[number];

export const parseDdMmYyyy = (value: string) => {
  const [day, month, year] = value.split('-').map(Number);
  const parsed = new Date(year || 0, (month || 1) - 1, day || 1);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

export type Translate = (key: TranslationKey) => string;

export const formatLocalizedShortDate = (date: Date, t: Translate) => {
  const weekdays = [
    t('sundayShort'),
    t('mondayShort'),
    t('tuesdayShort'),
    t('wednesdayShort'),
    t('thursdayShort'),
    t('fridayShort'),
    t('saturdayShort'),
  ];
  return `${String(date.getDate()).padStart(2, '0')} ${
    weekdays[date.getDay()]
  }`;
};

export const formatDdMmYyyy = (date: Date) =>
  [
    String(date.getDate()).padStart(2, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    date.getFullYear(),
  ].join('-');

export const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

export const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const isPastJourneyDate = (value: string) => {
  const parsed = parseDdMmYyyy(value);
  return startOfDay(parsed).getTime() < startOfDay(new Date()).getTime();
};

export const parseTimeValue = (value: string) => {
  const [hours, minutes] = value.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
};

export const parseDurationValue = (value: string) => {
  const hours = Number(value.match(/(\d+)h/)?.[1] ?? 0);
  const minutes = Number(value.match(/(\d+)m/)?.[1] ?? 0);
  return hours * 60 + minutes;
};

export const weekDayLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export const weekdayIndex = (date: Date) => {
  const day = date.getDay();
  return day === 0 ? 6 : day - 1;
};

export const isRunningOnDate = (days: string | undefined, date: Date) =>
  /^[01]{7}$/.test(days ?? '') ? days?.[weekdayIndex(date)] === '1' : undefined;

export const bestAvailabilityClass = (train: Train) =>
  train.classes.find(item => item.tone === 'green') ??
  train.classes.find(item => item.status.toUpperCase().includes('RAC')) ??
  train.classes.find(item => item.tone === 'orange') ??
  train.classes[0];

export const isTatkalClass = (item: Train['classes'][number]) =>
  Boolean(item.isTatkal) ||
  item.quota?.trim().toUpperCase() === 'TQ' ||
  item.label.toUpperCase().endsWith('_TQ');

export const hasTatkalOption = (train: Train) =>
  Boolean(train.hasTatkal) || train.classes.some(isTatkalClass);

export const preferredCoachForClass = (
  travelClass?: string,
  coachPosition?: string,
) => {
  const normalizedClass = travelClass?.trim().toUpperCase();
  const coaches =
    coachPosition
      ?.split(/\s+/)
      .map(item => item.trim())
      .filter(Boolean) ?? [];
  const matchers: Record<string, RegExp[]> = {
    SL: [/^S\d+$/i, /^SE\d+$/i],
    '3A': [/^B\d+$/i, /^AB\d+$/i],
    '3E': [/^BE\d+$/i, /^M\d+$/i, /^B\d+$/i],
    '2A': [/^A\d+$/i, /^HA\d+$/i, /^AB\d+$/i],
    '1A': [/^H\d+$/i, /^HA\d+$/i],
    '2S': [/^D\d+$/i, /^GS$/i, /^GEN$/i, /^UR$/i],
    CC: [/^C\d+$/i, /^CC$/i],
    EC: [/^EC$/i, /^E\d*$/i, /^EV$/i, /^EA$/i],
    EA: [/^EA$/i, /^EV$/i],
  };
  const patterns = matchers[normalizedClass || ''] ?? [];

  for (const pattern of patterns) {
    const match = coaches.find(coach => pattern.test(coach));
    if (match) {
      return match;
    }
  }

  return undefined;
};

export const availabilityRank = (train: Train) => {
  const best = bestAvailabilityClass(train);

  if (!best) {
    return 0;
  }

  const status = best.status.toUpperCase();
  if (
    status.includes('NOT AVAILABLE') ||
    status.includes('NO ROOM') ||
    status.includes('REGRET')
  ) {
    return 1;
  }
  if (best.tone === 'green' || /\bAVAILABLE\b/.test(status)) {
    return 4;
  }
  if (status.includes('RAC')) {
    return 3;
  }
  if (best.tone === 'orange') {
    return 2;
  }

  return 1;
};

export const fareValue = (train: Train) => {
  const fares = train.classes
    .map(item => Number(item.fare))
    .filter(item => Number.isFinite(item) && item > 0);

  return fares.length ? Math.min(...fares) : Number.POSITIVE_INFINITY;
};

export const buildTrainBadges = (train: Train, allTrains: Train[]) => {
  const duration = parseDurationValue(train.duration);
  const fastestDuration = Math.min(
    ...allTrains.map(item => parseDurationValue(item.duration)).filter(Boolean),
  );
  const lowestFare = Math.min(
    ...allTrains.map(fareValue).filter(Number.isFinite),
  );
  const badges: string[] = [];

  if (availabilityRank(train) >= 4) {
    badges.push('Best Choice');
  }
  if (duration && duration === fastestDuration) {
    badges.push('Fastest');
  }
  if (Number.isFinite(lowestFare) && fareValue(train) === lowestFare) {
    badges.push('Best fare');
  }
  if (badges.length < 3) {
    const onTime = 86 + (Number(train.id.slice(-2)) % 10);
    badges.push(`On Time ${onTime}%`);
  }

  return badges.slice(0, 3);
};

export const getRecommendedTrain = (trains: Train[]): TrainDecision | null => {
  if (!trains.length) {
    return null;
  }

  const scored = trains
    .map(train => {
      const duration = parseDurationValue(train.duration) || 24 * 60;
      const fare = fareValue(train);
      const score =
        availabilityRank(train) * 30 -
        duration / 20 -
        (Number.isFinite(fare) ? fare / 300 : 3);

      return { train, score };
    })
    .sort((a, b) => b.score - a.score);
  const train = scored[0].train;
  const bestClass = bestAvailabilityClass(train);
  const reasons = [
    parseDurationValue(train.duration)
      ? `Fast journey: ${train.duration}`
      : 'Balanced journey time',
    bestClass
      ? `${bestClass.label}: ${bestClass.status}`
      : 'Best available match',
    Number.isFinite(fareValue(train))
      ? `Fare from ₹ ${fareValue(train)}`
      : 'Good overall route fit',
  ];

  return { train, title: `${train.id} · ${train.name}`, reasons };
};

export const availabilityStatusLabel = (item: Train['classes'][number]) => {
  const status = item.status.trim();
  const upper = status.toUpperCase();

  if (
    upper.includes('NOT AVAILABLE') ||
    upper.includes('NO ROOM') ||
    upper.includes('REGRET')
  ) {
    return 'NOT AVAILABLE';
  }
  if (item.tone === 'green' || /\bAVAILABLE\b/.test(upper)) {
    return 'AVAILABLE';
  }
  if (item.tone === 'yellow' || upper.includes('RAC')) {
    return 'RAC';
  }
  if (item.tone === 'red' || upper.includes('WL') || upper.includes('WAIT')) {
    return 'WAITLIST';
  }

  return status || '--';
};

export const availabilityValueLabel = (item: Train['classes'][number]) => {
  const status = item.status.trim();
  const upper = status.toUpperCase();
  const availableMatch = upper.match(/AVAILABLE\s*(\d+)/);
  const racMatch = upper.match(/RAC\s*(\d+)/);
  const waitlistMatch = upper.match(/(?:WL|WAITLIST)\s*(\d+)/);

  if (
    upper.includes('NOT AVAILABLE') ||
    upper.includes('NO ROOM') ||
    upper.includes('REGRET')
  ) {
    return '--';
  }
  if (availableMatch) {
    return availableMatch[1];
  }
  if (racMatch) {
    return `RAC ${racMatch[1]}`;
  }
  if (waitlistMatch) {
    return `WL ${waitlistMatch[1]}`;
  }

  return status || '--';
};

export const availabilityTone = (item: Train['classes'][number]) => {
  const upper = item.status.toUpperCase();

  return upper.includes('NOT AVAILABLE') ||
    upper.includes('NO ROOM') ||
    upper.includes('REGRET')
    ? 'red'
    : item.tone;
};

export const translateDurationUnits = (value: string, t: Translate) =>
  value
    .replace(/\bhr\b/gi, t('hourShort'))
    .replace(/\bmin\b/gi, t('minuteShort'));

export const translateStatusText = (
  value: string | undefined,
  t: Translate,
) => {
  if (!value) {
    return '--';
  }

  let next = value.trim();
  next = next.replace(/NOT AVAILABLE/gi, t('notAvailableCaps'));
  next = next.replace(/Not Available/gi, t('notAvailable'));
  next = next.replace(/No More Booking/gi, t('noMoreBooking'));
  next = next.replace(
    /NO REFUND AGAINST CANCELLATION/gi,
    t('noRefundAgainstCancellation'),
  );
  next = next.replace(
    /No Refund Against Cancellation/gi,
    t('noRefundAgainstCancellation'),
  );
  next = next.replace(
    /\b(?:CURR_AVL|CURR_AVBL|CURRENT_AVL|CURRENT_AVBL)\b/gi,
    t('available'),
  );
  next = next.replace(/\bAVAILABLE\b/gi, t('available'));
  next = next.replace(/\bAvailable\b/g, t('available'));
  next = next.replace(/Right Time/gi, t('rightTime'));
  next = next.replace(
    /Delay by\s+([^,\n]+)/gi,
    (_, delayValue: string) =>
      `${t('delayBy')} ${translateDurationUnits(delayValue, t)}`,
  );
  next = next.replace(/Chart Prepared/gi, t('chartPrepared'));
  next = next.replace(/Chart Not Prepared/gi, t('chartNotPrepared'));
  next = next.replace(/Best Choice/gi, t('bestChoice'));
  next = next.replace(/Fastest/gi, t('fastest'));
  next = next.replace(/Best fare/gi, t('bestFare'));
  next = next.replace(/On Time/gi, t('onTime'));
  next = next.replace(/Fare from/gi, t('fareFrom'));
  next = next.replace(/Balanced journey time/gi, t('balancedJourneyTime'));
  next = next.replace(/Fast journey/gi, t('fastJourney'));
  next = next.replace(/Good overall route fit/gi, t('goodRouteFit'));
  next = next.replace(/Not started yet/gi, t('notStartedYet'));
  next = next.replace(/Journey completed/gi, t('journeyCompleted'));
  next = next.replace(/Confirmed/gi, t('confirmed'));
  next = next.replace(/Waitlisted/gi, t('waitlisted'));
  next = next.replace(/\bDay\b/g, t('day'));
  next = next.replace(
    /(\d+)% Chance/gi,
    (_, chance: string) => `${chance}% ${t('chance')}`,
  );

  return translateDurationUnits(next, t);
};

export const translateOperationalText = (
  value: string | undefined,
  t: Translate,
) =>
  translateStatusText(value, t)
    .replace(/\bDay\b/g, t('day'))
    .replace(/\bArr\b/g, t('arr'))
    .replace(/\bDep\b/g, t('dep'))
    .replace(/Just now/gi, t('justNow'));

const monthLabels: Record<string, string> = {
  jan: 'Jan',
  january: 'Jan',
  feb: 'Feb',
  february: 'Feb',
  mar: 'Mar',
  march: 'Mar',
  apr: 'Apr',
  april: 'Apr',
  may: 'May',
  jun: 'Jun',
  june: 'Jun',
  jul: 'Jul',
  july: 'Jul',
  aug: 'Aug',
  august: 'Aug',
  sep: 'Sep',
  sept: 'Sep',
  september: 'Sep',
  oct: 'Oct',
  october: 'Oct',
  nov: 'Nov',
  november: 'Nov',
  dec: 'Dec',
  december: 'Dec',
};

const liveStopDateLabel = (value: string | undefined, t: Translate) => {
  const text = value?.replace(/[.,]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) {
    return t('dateUnavailable');
  }

  const dayMatch = text.match(/\bday\s*(\d+)\b/i);
  if (dayMatch) {
    return `${t('day')} ${dayMatch[1]}`;
  }

  const dateMatch = text.match(/\b(\d{1,2})[-/\s]+([A-Za-z]{3,9})\b/);
  if (dateMatch) {
    const month = monthLabels[dateMatch[2].toLowerCase()];
    return month ? `${dateMatch[1]} ${month}` : t('dateUnavailable');
  }

  return t('dateUnavailable');
};

export const pnrSummaryLabel = (
  waitlistedCount: number,
  chartPrepared: boolean | undefined,
  t: Translate,
) => {
  if (chartPrepared && waitlistedCount) {
    return `${waitlistedCount} ${t('waitlistedAfterChart')}`;
  }
  if (chartPrepared) {
    return t('chartPrepared');
  }
  if (waitlistedCount) {
    return `${waitlistedCount} ${t('waitlisted')}`;
  }
  return t('statusAvailable');
};

export const seatLabelText = (label: string, t: Translate) => {
  switch (label) {
    case 'LOWER':
      return t('lower');
    case 'MIDDLE':
      return t('middle');
    case 'UPPER':
      return t('upper');
    case 'S.LOWER':
      return t('sideLower');
    case 'S.UPPER':
      return t('sideUpper');
    case 'WINDOW':
      return t('window');
    case 'CHAIR':
      return t('chair');
    default:
      return label;
  }
};

export const buildSeatAvailabilityPreviewRows = (
  train: Train,
): SeatAvailabilityPreviewRow[] =>
  train.classes.map(item => ({
    classCode: item.label,
    available: availabilityValueLabel(item),
    status: availabilityStatusLabel(item),
    tone: availabilityTone(item),
  }));

export const trainClassesForDetails = (
  train?: Train,
  fallbackClasses?: NonNullable<
    NonNullable<RootStackParamList['TrainDetails']>['classes']
  >,
) => (train?.classes.length ? train.classes : fallbackClasses ?? []);

export const routeStopMatchKey = (value?: string) =>
  value
    ?.toLowerCase()
    .replace(/\bjn\b/g, 'junction')
    .replace(/\bcant\b/g, 'cantonment')
    .replace(/[^a-z0-9]/g, '') ?? '';

export const isRouteStopMatch = (
  stop: Train['stops'][number],
  station?: string,
) => {
  const stationKey = routeStopMatchKey(station);
  const stopKey = routeStopMatchKey(`${stop.station} ${stop.code}`);

  return Boolean(
    stationKey &&
      (stopKey.includes(stationKey) || stationKey.includes(stopKey)),
  );
};

export const resolveTimelineCurrentStation = (
  stops: Train['stops'],
  liveStatus?: LiveTrainStatus,
) => {
  if (!liveStatus) {
    return undefined;
  }

  const exactStop = stops.find(stop =>
    isRouteStopMatch(stop, liveStatus.currentStation),
  );
  if (exactStop) {
    return `${exactStop.station} ${exactStop.code}`;
  }

  const currentIndex = liveStatus.route.findIndex(stop => stop.isCurrent);
  if (currentIndex < 0) {
    return liveStatus.currentStation;
  }

  for (let offset = 1; offset < liveStatus.route.length; offset += 1) {
    const nextRouteStop = liveStatus.route[currentIndex + offset];
    const previousRouteStop = liveStatus.route[currentIndex - offset];
    const nearestStop =
      (nextRouteStop &&
        stops.find(stop => isRouteStopMatch(stop, nextRouteStop.station))) ||
      (previousRouteStop &&
        stops.find(stop => isRouteStopMatch(stop, previousRouteStop.station)));

    if (nearestStop) {
      return `${nearestStop.station} ${nearestStop.code}`;
    }
  }

  return liveStatus.currentStation;
};

export const coachInfo = (coach: string) => {
  const code = coach.trim().toUpperCase();

  if (/^HA\d*$/i.test(code)) {
    return { name: 'First AC + AC 2-Tier', kind: 'twoTier' };
  }
  if (/^AB\d*$/i.test(code)) {
    return { name: 'AC 2-Tier + AC 3-Tier', kind: 'threeTier' };
  }
  if (/^H\d+$/i.test(code)) {
    return { name: 'First Class AC', kind: 'first' };
  }
  if (/^A\d+$/i.test(code)) {
    return { name: 'AC 2-Tier', kind: 'twoTier' };
  }
  if (/^B\d+$/i.test(code)) {
    return { name: 'AC 3-Tier', kind: 'threeTier' };
  }
  if (/^BE\d+$/i.test(code) || /^M\d+$/i.test(code)) {
    return { name: 'AC 3 Economy', kind: 'threeTier' };
  }
  if (/^S\d+$/i.test(code)) {
    return { name: 'Sleeper', kind: 'threeTier' };
  }
  if (/^SE\d+$/i.test(code)) {
    return { name: 'Sleeper Economy', kind: 'threeTier' };
  }
  if (/^D\d+$/i.test(code)) {
    return { name: 'Second Sitting', kind: 'chair' };
  }
  if (/^C\d+$/i.test(code) || code === 'CC') {
    return { name: 'AC Chair Car', kind: 'chair' };
  }
  if (['EC', 'EA', 'EV', 'E'].includes(code) || /^E\d+$/i.test(code)) {
    return { name: 'Executive Chair Car', kind: 'chair' };
  }
  if (['GS', 'GEN', 'UR'].includes(code)) {
    return { name: 'General Compartment', kind: 'general' };
  }
  if (code === 'PC') {
    return { name: 'Pantry Car', kind: 'pantry' };
  }
  if (['SLR', 'SLRD', 'LSLRD', 'LDSLR', 'L', 'LPR'].includes(code)) {
    return { name: 'Seating/Luggage', kind: 'luggage' };
  }
  if (['EOG', 'VP', 'VPU', 'BV', 'LV'].includes(code)) {
    return { name: 'Parcel / Utility Coach', kind: 'utility' };
  }
  if (['VS', 'EVS'].includes(code)) {
    return { name: 'Vistadome Coach', kind: 'chair' };
  }
  if (['MIL', 'INS', 'SAL'].includes(code)) {
    return { name: 'Special Use Coach', kind: 'unknown' };
  }

  return { name: 'Coach Layout', kind: 'unknown' };
};

export const coachTypeName = (coach: string) => coachInfo(coach).name;

export const localizedCoachTypeName = (coach: string, t: Translate) => {
  const kind = coachLayoutKind(coach);
  if (kind === 'pantry') {
    return t('pantryCar');
  }
  if (kind === 'general') {
    return t('generalCompartment');
  }
  if (kind === 'luggage') {
    return t('seatingLuggage');
  }
  if (kind === 'utility') {
    return t('parcelUtilityCoach');
  }
  if (kind === 'unknown') {
    return t('coachLayout');
  }
  return coachTypeName(coach);
};

export const coachLayoutKind = (coach: string) => coachInfo(coach).kind;

export const parseCoachPosition = (value?: string) =>
  value
    ?.split(/\s+/)
    .map(item => item.trim())
    .filter(Boolean) ?? [];

export const seatLabelFor = (kind: string, offset: number) => {
  if (kind === 'twoTier' || kind === 'first') {
    if (kind === 'twoTier' && offset === 4) {
      return 'S.LOWER';
    }

    if (kind === 'twoTier' && offset === 5) {
      return 'S.UPPER';
    }

    return offset % 4 === 0 || offset % 4 === 2 ? 'LOWER' : 'UPPER';
  }

  const labels = [
    'LOWER',
    'MIDDLE',
    'UPPER',
    'LOWER',
    'MIDDLE',
    'UPPER',
    'S.LOWER',
    'S.UPPER',
  ];
  return labels[offset % labels.length];
};

export function SeatLayout({ kind }: { kind: string }) {
  if (kind === 'chair') {
    return (
      <View style={styles.seatLayout}>
        {Array.from({ length: 12 }, (_, rowIndex) => {
          const start = rowIndex * 5 + 1;

          return (
            <View key={rowIndex} style={styles.chairSeatRow}>
              {[0, 1].map(offset => (
                <SeatBox key={offset} number={start + offset} label="WINDOW" />
              ))}
              <View style={styles.chairAisle} />
              {[2, 3, 4].map(offset => (
                <SeatBox key={offset} number={start + offset} label="CHAIR" />
              ))}
            </View>
          );
        })}
      </View>
    );
  }

  const rows = kind === 'first' ? 7 : 9;
  const perRow = kind === 'threeTier' ? 8 : 6;

  return (
    <View style={styles.seatLayout}>
      {Array.from({ length: rows }, (_, rowIndex) => {
        const start = rowIndex * perRow + 1;
        const mainSeats =
          kind === 'threeTier' ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3];
        const sideSeats =
          kind === 'threeTier' ? [6, 7] : kind === 'twoTier' ? [4, 5] : [];

        return (
          <View key={rowIndex} style={styles.seatBay}>
            <View
              style={[
                styles.mainSeatGroup,
                (kind === 'twoTier' || kind === 'first') &&
                  styles.twoTierMainSeatGroup,
              ]}
            >
              {mainSeats.map(offset => (
                <SeatBox
                  key={offset}
                  number={start + offset}
                  label={seatLabelFor(kind, offset)}
                />
              ))}
            </View>
            {sideSeats.length ? (
              <View style={styles.sideSeatGroup}>
                {sideSeats.map(offset => (
                  <SeatBox
                    key={offset}
                    number={start + offset}
                    label={seatLabelFor(kind, offset)}
                  />
                ))}
              </View>
            ) : (
              <Text style={styles.cabinLabel}>
                Cabin-{String.fromCharCode(65 + rowIndex)}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

export function SeatBox({ number, label }: { number: number; label: string }) {
  const { t } = useLanguage();

  return (
    <View style={styles.seatBox}>
      <Image source={seatAvailabilityIcon} style={styles.seatIconImage} />
      <Text style={styles.seatNumber}>{number}</Text>
      <Text style={styles.seatLabel}>{seatLabelText(label, t)}</Text>
    </View>
  );
}

export function StatusBlock({
  loading,
  error,
  empty,
}: {
  loading?: boolean;
  error?: string;
  empty?: string;
}) {
  if (loading) {
    return (
      <View style={styles.fullScreenLoader}>
        <ActivityIndicator size="large" color={colors.blue} />
      </View>
    );
  }

  if (error) {
    return (
      <Card style={styles.statusCard}>
        <Text style={styles.errorText}>{error}</Text>
      </Card>
    );
  }

  if (empty) {
    return (
      <Card style={styles.statusCard}>
        <Text style={styles.muted}>{empty}</Text>
      </Card>
    );
  }

  return null;
}

export function TrainResultCard({
  train,
  allTrains,
  from,
  to,
  journeyDate,
  onViewRoute,
  onTrackLive,
  onAvailability,
  labels,
}: {
  train: Train;
  allTrains: Train[];
  from: string;
  to: string;
  journeyDate: Date;
  onViewRoute: () => void;
  onTrackLive: () => void;
  onAvailability: () => void;
  labels: { viewRoute: string; trackLive: string; availability: string };
}) {
  const { t } = useLanguage();
  const isNearby = stationCode(train.from) !== stationCode(from);
  const badges = buildTrainBadges(train, allTrains);

  return (
    <Card style={styles.trainCard}>
      <View style={styles.trainHeader}>
        <View style={styles.trainTitleWrap}>
          <View style={styles.trainIdentityRow}>
            <Text style={styles.trainNumber}>{train.id}</Text>
            <View style={[styles.trainBadge, isNearby && styles.nearbyBadge]}>
              <Text
                style={[
                  styles.trainBadgeText,
                  isNearby && styles.nearbyBadgeText,
                ]}
              >
                {isNearby ? t('nearby') : t('direct')}
              </Text>
            </View>
          </View>
          <Text style={styles.trainTitle} numberOfLines={2}>
            {train.name}
          </Text>
        </View>
        <View style={styles.trainMeta}>
          <RunningStatus days={train.runningDays} date={journeyDate} />
        </View>
      </View>

      <View style={styles.qualityRow}>
        {badges.map(badge => (
          <View key={badge} style={styles.qualityBadge}>
            <Text style={styles.qualityBadgeText}>
              {translateStatusText(badge, t)}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.timeRow}>
        <View style={styles.timeSide}>
          <Text style={styles.time}>{train.depart}</Text>
          <Text style={styles.station}>{stationCode(train.from || from)}</Text>
          <Text style={styles.stationName} numberOfLines={1}>
            {train.fromCityName || stationLabel(train.from || from)}
          </Text>
        </View>
        <View style={styles.durationBox}>
          <Text style={styles.duration}>{train.duration}</Text>
          <View style={styles.routeLineWrap}>
            <View style={styles.routeDot} />
            <View style={styles.routeLine} />
            <View style={styles.routeDot} />
          </View>
          <Text style={styles.distanceText}>
            {train.distance !== '--'
              ? `${train.distance} km`
              : t('distanceUnavailable')}
          </Text>
        </View>
        <View style={[styles.timeSide, styles.rightTime]}>
          <Text style={styles.time}>{train.arrive}</Text>
          <Text style={styles.station}>{stationCode(train.to || to)}</Text>
          <Text style={styles.stationName} numberOfLines={1}>
            {train.toCityName || stationLabel(train.to || to)}
          </Text>
        </View>
      </View>

      {/* <AvailabilityStrip train={train} /> */}

      <View style={styles.buttonRow}>
        <Pressable style={styles.trackButton} onPress={onTrackLive}>
          <Text style={styles.trackText}>{labels.trackLive}</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={onAvailability}>
          <Text style={styles.secondaryText}>{labels.availability}</Text>
        </Pressable>
        <Pressable style={styles.routeLinkButton} onPress={onViewRoute}>
          <Text style={styles.routeLinkText}>{labels.viewRoute}</Text>
        </Pressable>
      </View>
    </Card>
  );
}

export function RecommendationCard({
  decision,
  onTrackLive,
  onAvailability,
}: {
  decision: TrainDecision;
  onTrackLive: () => void;
  onAvailability: () => void;
}) {
  const { t } = useLanguage();

  return (
    <Card style={styles.recommendationCard}>
      <View style={styles.recommendationHeader}>
        <View>
          <Text style={styles.recommendationEyebrow}>
            {t('recommendedForYou')}
          </Text>
          <Text style={styles.recommendationTitle} numberOfLines={1}>
            {decision.title}
          </Text>
        </View>
        <View style={styles.recommendationScore}>
          <Text style={styles.recommendationScoreText}>{t('smartPick')}</Text>
        </View>
      </View>
      {/* <View style={styles.recommendationReasons}>
        {decision.reasons.map(reason => (
          <View key={reason} style={styles.reasonChip}>
            <Text style={styles.reasonText}>
              {translateStatusText(reason, t)}
            </Text>
          </View>
        ))}
      </View> */}
      <View style={styles.recommendationActions}>
        <Pressable style={styles.recommendationPrimary} onPress={onTrackLive}>
          <Text style={styles.trackText}>{t('trackLive')}</Text>
        </Pressable>
        <Pressable
          style={styles.recommendationSecondary}
          onPress={onAvailability}
        >
          <Text style={styles.secondaryText}>{t('checkSeats')}</Text>
        </Pressable>
      </View>
    </Card>
  );
}

export function RunningStatus({ days, date }: { days?: string; date: Date }) {
  const { t } = useLanguage();
  const runsToday = isRunningOnDate(days, date);
  const label =
    runsToday === undefined
      ? t('scheduleVaries')
      : runsToday
      ? t('runsToday')
      : t('notToday');
  const activeDays = /^[01]{7}$/.test(days ?? '')
    ? weekDayLabels.filter((_, index) => days?.[index] === '1').join(' ')
    : t('checkSchedule');

  return (
    <View
      style={[
        styles.runningStatus,
        runsToday === false && styles.notRunningStatus,
      ]}
    >
      <Text
        style={[
          styles.runningStatusText,
          runsToday === false && styles.notRunningText,
        ]}
      >
        {label}
      </Text>
      <Text style={styles.runningDaysText} numberOfLines={1}>
        {activeDays}
      </Text>
    </View>
  );
}

export function AvailabilityStrip({ train }: { train: Train }) {
  const { t } = useLanguage();

  if (!train.classes.length) {
    return (
      <View style={styles.emptyAvailability}>
        <Text style={styles.muted}>{t('noAvailabilityClasses')}</Text>
      </View>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.availabilityRow}
    >
      {train.classes.map(item => {
        const isGreen = item.tone === 'green';
        const isYellow = item.tone === 'yellow';
        const isOrange = item.tone === 'orange';
        const isBlue = item.tone === 'blue';
        const isRed = item.tone === 'red';

        return (
          <View
            key={`${item.label}-${item.quota}-${item.fare}-${item.status}`}
            style={[
              styles.availabilityCard,
              isGreen && styles.greenAvailabilityCard,
              isYellow && styles.racAvailabilityCard,
              isOrange && styles.orangeAvailabilityCard,
              isBlue && styles.blueAvailabilityCard,
              isRed && styles.redAvailabilityCard,
            ]}
          >
            <View style={styles.availabilityTopRow}>
              <View style={styles.availabilityClassWrap}>
                {/* <View
                style={[
                  styles.availabilityDot,
                  isGreen && styles.greenDot,
                  isYellow && styles.racDot,
                  isOrange && styles.orangeDot,
                  isBlue && styles.blueDot,
                  isRed && styles.redDot,
                ]}
              /> */}
                <Text style={styles.availabilityClass} numberOfLines={1}>
                  {item.label}
                </Text>
                {item.quota === 'TQ' ? (
                  <Text style={styles.tatkalBadge} numberOfLines={1}>
                    {t('tatkal')}
                  </Text>
                ) : null}
              </View>
              {item.fare ? (
                <Text style={styles.fareText} numberOfLines={1}>
                  ₹ {item.fare}
                </Text>
              ) : null}
            </View>
            <Text
              style={[
                styles.availabilityStatus,
                isGreen && styles.greenStatus,
                isYellow && styles.racStatus,
                isOrange && styles.orangeStatus,
                isBlue && styles.blueStatus,
                isRed && styles.redStatus,
              ]}
              numberOfLines={2}
            >
              {translateStatusText(item.status, t)}
            </Text>
            {item.prediction ? (
              <Text
                style={[
                  styles.predictionText,
                  isGreen && styles.greenStatus,
                  isYellow && styles.racStatus,
                  isOrange && styles.orangeStatus,
                  isBlue && styles.blueStatus,
                  isRed && styles.redStatus,
                ]}
                numberOfLines={1}
              >
                {translateStatusText(item.prediction, t)}
              </Text>
            ) : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

export function FilterToggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={styles.toggleWrap}
      onPress={onChange}
    >
      <View style={[styles.toggleTrack, value && styles.activeToggleTrack]}>
        <View style={[styles.toggleKnob, value && styles.activeToggleKnob]} />
      </View>
      <Text style={styles.toggleLabel}>{label}</Text>
    </Pressable>
  );
}

export function Timeline({
  stops,
  compact = false,
  currentStation,
}: {
  stops: Train['stops'];
  compact?: boolean;
  currentStation?: string;
}) {
  const { t } = useLanguage();
  const currentKey = routeStopMatchKey(currentStation);

  return (
    <View style={[styles.timeline, compact && styles.compactTimeline]}>
      {stops.map((stop, index) => {
        const first = index === 0;
        const last = index === stops.length - 1;
        const stopKey = routeStopMatchKey(`${stop.station} ${stop.code}`);
        const isCurrentStop = Boolean(
          currentKey &&
            (stopKey.includes(currentKey) || currentKey.includes(stopKey)),
        );
        const displayTime =
          stop.depart && stop.depart !== '--:--'
            ? stop.depart
            : stop.arrive && stop.arrive !== '--:--'
            ? stop.arrive
            : t('timeTba');
        const meta = [
          stop.arrive && stop.arrive !== displayTime
            ? `${t('arr')} ${stop.arrive}`
            : undefined,
          stop.halt ? `${stop.halt} ${t('halt')}` : undefined,
        ]
          .filter(Boolean)
          .join(' · ');

        return (
          <View key={`${stop.code}-${index}`} style={styles.stopRow}>
            <View style={styles.timelineRail}>
              <View
                style={[
                  styles.dot,
                  (first || last) && styles.activeDot,
                  isCurrentStop && styles.trainStopDot,
                ]}
              >
                {isCurrentStop ? (
                  <Image source={trainIcon} style={styles.trainStopIcon} />
                ) : (
                  <Text
                    style={[
                      styles.dotText,
                      (first || last) && styles.activeDotText,
                    ]}
                  >
                    {first ? 'S' : last ? 'E' : ''}
                  </Text>
                )}
              </View>
              {!last ? <View style={styles.verticalLine} /> : null}
            </View>
            <View
              style={[
                styles.stopCard,
                first && styles.firstStopCard,
                last && styles.lastStopCard,
                compact && first && styles.highlightStop,
              ]}
            >
              <View style={styles.stopTimeColumn}>
                <Text style={styles.stopTime}>{displayTime}</Text>
                {stop.day ? (
                  <Text style={styles.stopDay}>
                    {translateOperationalText(stop.day, t)}
                  </Text>
                ) : null}
              </View>
              <View style={styles.stopText}>
                <View style={styles.stopNameRow}>
                  <Text style={styles.stopName} numberOfLines={2}>
                    {stop.station}
                  </Text>
                  <Text style={styles.stopCodePill}>{stop.code}</Text>
                </View>
                {meta ? (
                  <Text style={styles.stopMeta} numberOfLines={1}>
                    {meta}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const liveRouteCurrentIndex = (route: LiveTrainRouteStop[]) => {
  const activeIndex = route.findIndex(stop => stop.isCurrent);

  return activeIndex >= 0 ? activeIndex : 0;
};

const liveRouteDayGroups = (stops: LiveTrainRouteStop[]) => {
  const groups: {
    label?: string;
    stops: { stop: LiveTrainRouteStop; index: number }[];
  }[] = [];

  stops.forEach((stop, index) => {
    const label = stop.dayDate?.trim();
    const currentGroup = groups[groups.length - 1];

    if (!currentGroup || currentGroup.label !== label) {
      groups.push({ label, stops: [{ stop, index }] });
      return;
    }

    currentGroup.stops.push({ stop, index });
  });

  return groups;
};

export function LiveJourneyProgress({ status }: { status: LiveTrainStatus }) {
  const { t } = useLanguage();
  const currentIndex = liveRouteCurrentIndex(status.route);
  const previousStop =
    currentIndex > 0 ? status.route[currentIndex - 1] : undefined;
  const currentStop = status.route[currentIndex];
  const nextStop = status.route[currentIndex + 1];
  const totalStops = status.route.length;
  const progress =
    totalStops > 1 ? Math.round((currentIndex / (totalStops - 1)) * 100) : 0;

  return (
    <Card style={styles.liveJourneyCard}>
      <View style={styles.liveJourneyHeader}>
        <View style={styles.liveTrainBadge}>
          <Image source={trainIcon} style={styles.liveTrainBadgeIcon} />
        </View>
        <View style={styles.liveJourneyTitleWrap}>
          <Text style={styles.liveJourneyEyebrow}>
            {status.runState === 'notStarted'
              ? t('notStartedYet')
              : status.runState === 'completed'
              ? t('journeyCompleted')
              : t('currentlyHere')}
          </Text>
          <Text style={styles.liveJourneyTitle} numberOfLines={2}>
            {status.currentStation}
          </Text>
        </View>
        <View style={styles.liveDelayPill}>
          <Text
            style={[
              styles.liveDelayText,
              status.delay.toLowerCase().includes('delay') &&
                styles.liveDelayTextLate,
            ]}
          >
            {translateStatusText(status.delay, t)}
          </Text>
        </View>
      </View>

      <View style={styles.liveProgressBlock}>
        <View style={styles.liveLocationLine}>
          <Image source={trainIcon} style={styles.liveLocationTrainIcon} />
          <Text style={styles.liveLocationText} numberOfLines={2}>
            {status.runState === 'completed'
              ? `${t('journeyCompleted')}: ${status.currentStation}`
              : status.runState === 'notStarted'
              ? `${t('notStartedYet')}: ${status.currentStation}`
              : `${t('currentlyHere')}: ${status.currentStation}`}
          </Text>
        </View>
        <View style={styles.liveProgressTrack}>
          <View style={styles.liveProgressBaseTrack} />
          <View style={[styles.liveProgressFill, { width: `${progress}%` }]} />
          <View style={styles.liveProgressStartDot} />
          <View style={[styles.liveProgressTrainDot, { left: `${progress}%` }]}>
            <Image source={trainIcon} style={styles.liveProgressTrainIcon} />
          </View>
          <View style={styles.liveProgressEndDot} />
        </View>
        <View style={styles.liveProgressStops}>
          <Text style={styles.liveProgressStation} numberOfLines={1}>
            {status.route[0]?.station ?? previousStop?.station ?? '--'}
          </Text>
          <Text
            style={[styles.liveProgressStation, styles.liveProgressEnd]}
            numberOfLines={1}
          >
            {status.route[totalStops - 1]?.station ?? nextStop?.station ?? '--'}
          </Text>
        </View>
        <View style={styles.liveProgressSummaryRow}>
          <Text style={styles.liveProgressPercent}>
            {progress}% journey completed
          </Text>
          <Text style={styles.liveProgressHint}>
            {Math.min(currentIndex + 1, totalStops)}/{totalStops} stops
          </Text>
        </View>
      </View>

      <View style={styles.liveCheckpointGrid}>
        <View style={styles.liveCheckpoint}>
          <Text style={styles.summaryLabel}>{t('previousStop')}</Text>
          <Text style={styles.summaryValue} numberOfLines={1}>
            {previousStop?.station ?? t('notAvailable')}
          </Text>
        </View>
        <View style={styles.liveCheckpoint}>
          <Text style={styles.summaryLabel}>{t('next')}</Text>
          <Text style={styles.summaryValue} numberOfLines={1}>
            {status.runState === 'completed'
              ? t('journeyCompleted')
              : nextStop?.station ?? status.nextStation}
          </Text>
        </View>
      </View>

      <View style={styles.liveTimingGrid}>
        <Metric
          label={t('scheduled')}
          value={translateOperationalText(
            currentStop?.departs || status.scheduledTime,
            t,
          )}
        />
        <Metric
          label={t('expected')}
          value={translateOperationalText(status.expectedTime, t)}
        />
        <Metric label={t('speed')} value={status.speed} />
        <Metric label={t('nextHalt')} value={status.nextHaltDistance} />
      </View>
    </Card>
  );
}

export function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'red';
}) {
  return (
    <View>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[styles.summaryValue, tone === 'red' && styles.redText]}>
        {value}
      </Text>
    </View>
  );
}

export function PnrActionButton({
  label,
  icon,
  disabled,
  spinning,
  onPress,
}: {
  label: string;
  icon: string | ImageSourcePropType;
  disabled?: boolean;
  spinning?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.pnrActionButton, disabled && styles.disabledReloadButton]}
    >
      {typeof icon === 'string' ? (
        <Text style={styles.pnrActionIcon}>{icon}</Text>
      ) : icon === reloadIcon ? (
        <AnimatedReloadIcon spinning={spinning} style={styles.pnrActionImage} />
      ) : (
        <Image source={icon} style={styles.pnrActionImage} />
      )}
      <Text style={styles.pnrActionLabel}>{label}</Text>
    </Pressable>
  );
}

export function AnimatedReloadIcon({
  spinning,
  style,
}: {
  spinning?: boolean;
  style?: StyleProp<ImageStyle>;
}) {
  const rotateValue = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (!spinning) {
      rotateValue.stopAnimation();
      rotateValue.setValue(0);
      return;
    }

    rotateValue.setValue(0);
    const animation = Animated.loop(
      Animated.timing(rotateValue, {
        toValue: 1,
        duration: 700,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [rotateValue, spinning]);

  const rotate = rotateValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Animated.Image
      source={reloadIcon}
      style={[style, { transform: [{ rotate }] }]}
    />
  );
}

export function LiveRouteStatusList({
  runState,
  stops,
}: {
  runState?: LiveTrainStatus['runState'];
  stops: LiveTrainRouteStop[];
}) {
  const { t } = useLanguage();
  const currentIndex = liveRouteCurrentIndex(stops);
  const dayGroups = liveRouteDayGroups(stops);

  return (
    <Card style={styles.liveRouteCard}>
      <Text style={styles.sectionTitle}>{t('stationRunningStatus')}</Text>
      {dayGroups.map((group, groupIndex) => {
        const dayTitle = `${t('day')} ${groupIndex + 1}`;
        const dateLabel = group.label ? liveStopDateLabel(group.label, t) : '';
        const showDateLabel =
          dateLabel &&
          dateLabel !== dayTitle &&
          dateLabel !== t('dateUnavailable');

        return (
          <View
            key={`${group.label}-${groupIndex}`}
            style={styles.liveDayGroup}
          >
            <Text style={styles.liveDayGroupTitle}>
              {dayTitle}
              {showDateLabel ? ` · ${dateLabel}` : ''}
            </Text>
            {group.stops.map(({ stop, index }) => {
              const isPassed = index < currentIndex;
              const isCurrent = index === currentIndex;
              const isCompletedRun = runState === 'completed';
              const isNotStartedRun = runState === 'notStarted';
              const isInactiveRun = isCompletedRun || isNotStartedRun;
              const shouldShowInactiveRunLabel =
                (isNotStartedRun && index === 0) ||
                (isCompletedRun && index === stops.length - 1);
              const stopStatusLabel =
                isCompletedRun && shouldShowInactiveRunLabel
                  ? t('journeyCompleted')
                  : isNotStartedRun && shouldShowInactiveRunLabel
                  ? t('notStartedYet')
                  : isInactiveRun
                  ? ''
                  : translateStatusText(stop.delay, t);
              const stopStateLabel = isInactiveRun
                ? shouldShowInactiveRunLabel
                  ? isCompletedRun
                    ? t('journeyCompleted')
                    : t('notStartedYet')
                  : ''
                : isCurrent
                ? t('currentlyHere')
                : isPassed
                ? t('departed')
                : t('upcoming');

              return (
                <View
                  key={`${stop.station}-${index}`}
                  style={styles.liveTimelineRow}
                >
                  <View style={styles.liveTimelineRail}>
                    <View
                      style={[
                        styles.liveTimelineLine,
                        index === 0 && styles.liveTimelineLineHidden,
                        (isPassed || isCurrent) && styles.liveTimelineLineDone,
                      ]}
                    />
                    <View
                      style={[
                        styles.liveTimelineDot,
                        isPassed && styles.liveTimelineDotDone,
                        isCurrent && styles.liveTimelineDotCurrent,
                      ]}
                    >
                      {isCurrent ? (
                        <Image
                          source={trainIcon}
                          style={styles.liveTimelineTrainIcon}
                        />
                      ) : (
                        <View style={[styles.liveTimelineinnerDot]} />
                      )}
                    </View>
                    <View
                      style={[
                        styles.liveTimelineLine,
                        index === stops.length - 1 &&
                          styles.liveTimelineLineHidden,
                        isPassed && styles.liveTimelineLineDone,
                      ]}
                    />
                  </View>
                  <View style={styles.liveStopBody}>
                    <View
                      style={[
                        styles.liveStopRow,
                        isPassed && styles.passedLiveStopRow,
                        isCurrent && styles.activeLiveStopRow,
                      ]}
                    >
                      <View style={styles.liveStopBody}>
                        <View style={styles.liveStopHeader}>
                          <View style={styles.liveStopTitleWrap}>
                            <Text
                              style={styles.liveStopStation}
                              numberOfLines={1}
                            >
                              {stop.station}
                            </Text>
                            {stopStateLabel ? (
                              <Text style={styles.liveStopState}>
                                {stopStateLabel}
                              </Text>
                            ) : null}
                          </View>
                          {stopStatusLabel ? (
                            <Text
                              style={[
                                styles.liveStopDelay,
                                stopStatusLabel
                                  .toLowerCase()
                                  .includes('delay') && styles.redText,
                              ]}
                            >
                              {stopStatusLabel}
                            </Text>
                          ) : null}
                        </View>
                        <View style={styles.liveStopTimes}>
                          <Text style={styles.liveStopMeta}>
                            {liveStopDateLabel(stop.dayDate, t)}
                          </Text>
                          <Text style={styles.liveStopMeta}>
                            {t('arr')}{' '}
                            {translateOperationalText(stop.arrives, t)}
                          </Text>
                          <Text style={styles.liveStopMeta}>
                            {t('dep')}{' '}
                            {translateOperationalText(stop.departs, t)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        );
      })}
    </Card>
  );
}

export function Passenger({
  number,
  name,
  status,
  seat,
  bookingStatus,
  currentStatus,
  warning,
}: {
  number: string;
  name: string;
  status: string;
  seat: string;
  bookingStatus?: string;
  currentStatus?: string;
  warning?: boolean;
}) {
  const { t } = useLanguage();
  const hasSeat = Boolean(seat && seat !== '--');
  const showBookingStatus = Boolean(
    bookingStatus && bookingStatus !== (currentStatus || status),
  );

  return (
    <View style={styles.passenger}>
      <Text style={styles.passengerNumber}>{number}</Text>
      <View style={styles.flex}>
        <View style={styles.passengerTopRow}>
          <Text style={styles.passengerName}>{name}</Text>
          <Text
            style={[
              styles.passengerStatusBadge,
              warning && styles.passengerWarningBadge,
            ]}
          >
            {warning ? t('waitlisted') : t('confirmed')}
          </Text>
        </View>
        <View style={styles.passengerDetailGrid}>
          <View style={styles.passengerDetailItem}>
            <Text style={styles.passengerDetailLabel}>
              {t('currentStatus')}
            </Text>
            <Text
              style={[styles.passengerDetailValue, warning && styles.redText]}
            >
              {translateStatusText(currentStatus || status, t)}
            </Text>
          </View>
          {showBookingStatus ? (
            <View style={styles.passengerDetailItem}>
              <Text style={styles.passengerDetailLabel}>
                {t('bookingStatus')}
              </Text>
              <Text style={styles.passengerDetailValue}>
                {translateStatusText(bookingStatus, t)}
              </Text>
            </View>
          ) : null}
          {hasSeat ? (
            <View style={styles.passengerDetailItem}>
              <Text style={styles.passengerDetailLabel}>{t('coachBerth')}</Text>
              <Text style={styles.passengerDetailValue}>{seat}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

export function OptionSelector({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.optionBlock}>
      <Text style={styles.label}>{label}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.optionRow}
      >
        {options.map(option => {
          const active = option.value === value;

          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              onPress={() => onChange(option.value)}
              style={[styles.optionChip, active && styles.activeOptionChip]}
            >
              <Text
                style={[styles.optionCode, active && styles.activeOptionText]}
              >
                {option.value}
              </Text>
              <Text
                style={[styles.optionLabel, active && styles.activeOptionLabel]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export const styles = StyleSheet.create({
  content: {
    padding: 12,
    paddingBottom: 36,
    gap: 12,
    // backgroundColor: colors.surface,
    // margin:20,
    // borderRadius: 8,
  },
  liveContent: { paddingBottom: 36 },
  flex: { flex: 1 },
  formCard: { gap: 12 },
  optionBlock: { gap: 8 },
  optionRow: { gap: 8, paddingRight: 4 },
  optionChip: {
    minWidth: 84,
    minHeight: 54,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  activeOptionChip: {
    borderColor: colors.SecondaryButtonColor,
    backgroundColor: colors.SecondaryButtonColor,
  },
  optionCode: { fontSize: 14, color: colors.ink, fontWeight: '900' },
  optionLabel: {
    fontSize: 10,
    color: colors.muted,
    marginTop: 2,
    fontWeight: '700',
  },
  pnrcard:{backgroundColor:colors.surface, borderRadius:8, padding:12, gap:12},
  activeOptionText: { color: colors.surface },
  activeOptionLabel: { color: colors.softBlueText },
  recentPnrList: { gap: 12 },
  recentPnrCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.blueLine,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  recentRouteHeader: {
    height: 36,
    backgroundColor: colors.routeBlue,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  recentRouteCode: { fontSize: 17, color: colors.surface, fontWeight: '900' },
  recentRouteTime: { fontSize: 15, color: colors.surface, fontWeight: '900' },
  recentPnrBody: { minHeight: 132, flexDirection: 'row' },
  recentAccent: { width: 16, backgroundColor: colors.yellow },
  recentPnrMain: { flex: 1, paddingHorizontal: 12, paddingVertical: 12 },
  recentTrainName: { fontSize: 15, color: colors.ink, fontWeight: '800' },
  recentPnrLine: { fontSize: 15, color: colors.ink, marginTop: 7 },
  recentUpdated: {
    fontSize: 14,
    color: colors.green,
    fontWeight: '800',
    marginTop: 10,
    fontStyle: 'italic',
  },
  recentStatusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  recentStatusChip: {
    borderRadius: 5,
    backgroundColor: colors.routeBlue,
    color: colors.surface,
    fontSize: 12,
    fontWeight: '900',
    paddingHorizontal: 8,
    paddingVertical: 5,
    overflow: 'hidden',
  },
  recentActionRail: {
    width: 52,
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 8,
  },
  recentActionButton: {
    width: 42,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  recentActionIcon: {
    fontSize: 24,
    color: colors.actionBlue,
    fontWeight: '900',
  },
  recentActionImage: {
    width: 24,
    height: 24,
    resizeMode: 'contain',
    tintColor: colors.actionBlue,
  },
  resultsHero: {
    minHeight: 62,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  resultsRoute: {
    fontSize: 11,
    color: colors.blue,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  resultsTitle: {
    fontSize: 17,
    color: colors.ink,
    fontWeight: '900',
    marginTop: 2,
  },
  resultCountPill: {
    borderRadius: 8,
    backgroundColor: colors.sky,
    paddingHorizontal: 10,
    paddingVertical: 7,
    alignItems: 'flex-end',
  },
  resultCountText: { fontSize: 12, color: colors.blue, fontWeight: '900' },
  resultDateText: {
    fontSize: 10,
    color: colors.muted,
    fontWeight: '800',
    marginTop: 2,
  },
  datePanel: {
    borderRadius: 8,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  dateRow: { paddingLeft: 52 },
  availabilityDateRow: { paddingHorizontal: 8 },
  dateItem: {
    width: 96,
    height: 62,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  activeDateItem: { borderBottomColor: colors.SecondaryButtonColor },
  dateText: { fontSize: 14, color: colors.grayText, fontWeight: '700' },
  activeDateText: { color: colors.SecondaryButtonColor },
  seatHint: {
    fontSize: 11,
    color: colors.grayText,
    fontWeight: '800',
    marginTop: 4,
  },
  availabilityDateHint: {
    fontSize: 11,
    color: colors.muted,
    fontWeight: '800',
    marginTop: 4,
  },
  quickFilterHeader: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  quickFilterOptions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 14,
  },
  quickFilterTitle: { fontSize: 16, color: colors.ink, fontWeight: '900' },
  toggleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  toggleTrack: {
    width: 31,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.subtleToggle,
    padding: 2,
    justifyContent: 'center',
  },
  activeToggleTrack: { backgroundColor: colors.SecondaryButtonColor },
  toggleKnob: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.surface,
  },
  activeToggleKnob: { alignSelf: 'flex-end' },
  toggleLabel: {
    fontSize: 12,
    color: colors.grayText,
    fontWeight: '800',
    flexShrink: 1,
  },
  sortHeader: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  sortRow: {
    flexDirection: 'row',
    gap: 8,
    padding: 10,
  },
  sortChip: {
    flex: 1,
    minHeight: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  activeSortChip: { borderColor: colors.SecondaryButtonColor, backgroundColor: colors.SecondaryButtonColor },
  sortChipText: {
    fontSize: 12,
    color: colors.grayText,
    fontWeight: '800',
    textAlign: 'center',
  },
  activeSortText: { color: colors.surface },
  nearbyNotice: { fontSize: 12, color: colors.grayText, fontWeight: '800' },
  filterText: { fontWeight: '800', color: colors.ink },
  recommendationCard: {
    gap: 12,
    borderRadius: 8,
    padding: 14,
    borderColor: colors.SecondaryButtonColor,
    backgroundColor: colors.SecondarybackgroundColor,
  },
  recommendationHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  recommendationEyebrow: {
    fontSize: 11,
    color: colors.SecondaryButtonColor,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  recommendationTitle: {
    fontSize: 16,
    color: colors.ink,
    fontWeight: '900',
    marginTop: 3,
    maxWidth: 220,
  },
  recommendationScore: {
    borderRadius: 8,
    backgroundColor: colors.blue,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  recommendationScoreText: {
    fontSize: 11,
    color: colors.surface,
    fontWeight: '900',
  },
  recommendationReasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  reasonChip: {
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  reasonText: { fontSize: 11, color: colors.grayText, fontWeight: '800' },
  recommendationActions: { flexDirection: 'row', gap: 8 },
  recommendationPrimary: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recommendationSecondary: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.SecondaryButtonColor,
    backgroundColor: colors.SecondaryButtonColor,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trainCard: { gap: 10, borderRadius: 8, padding: 13 },
  trainHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  trainIdentityRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  trainTitleWrap: { flex: 1, gap: 3 },
  trainNumber: {
    fontSize: 12,
    color: colors.blue,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  trainTitle: {
    fontSize: 15,
    color: colors.surface,
    fontWeight: '900',
    lineHeight: 19,
  },
  trainMeta: { alignItems: 'flex-end' },
  trainBadge: {
    borderRadius: 999,
    backgroundColor: colors.cardSoft,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  nearbyBadge: { backgroundColor: colors.sky },
  trainBadgeText: { fontSize: 10, color: colors.ink, fontWeight: '900' },
  nearbyBadgeText: { color: colors.blue },
  runningStatus: {
    minWidth: 92,
    borderRadius: 8,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.successLine,
    paddingHorizontal: 8,
    paddingVertical: 5,
    alignItems: 'flex-end',
  },
  notRunningStatus: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.redLine,
  },
  runningStatusText: { fontSize: 11, color: colors.green, fontWeight: '900' },
  notRunningText: { color: colors.red },
  runningDaysText: {
    fontSize: 9,
    color: colors.muted,
    fontWeight: '800',
    marginTop: 2,
    maxWidth: 96,
  },
  qualityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  qualityBadge: {
    borderRadius: 7,
    backgroundColor: colors.cardSoft,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  qualityBadgeText: { fontSize: 10, color: colors.ink, fontWeight: '900' },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  timeSide: { width: 72 },
  time: { fontSize: 19, color: colors.ink, fontWeight: '900' },
  station: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
    fontWeight: '800',
  },
  stationName: { fontSize: 9, color: colors.muted, marginTop: 1 },
  durationBox: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  duration: { fontSize: 11, color: colors.muted, fontWeight: '800' },
  routeLineWrap: {
    height: 10,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    marginTop: 2,
  },
  routeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.blue,
  },
  routeLine: { height: 2, backgroundColor: colors.blueLine, flex: 1 },
  distanceText: { fontSize: 9, color: colors.muted },
  rightTime: { alignItems: 'flex-end' },
  availabilityRow: { gap: 8, paddingRight: 12 },
  availabilityCard: {
    width: 138,
    minHeight: 74,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cardSoft,
    paddingHorizontal: 9,
    paddingVertical: 10,
  },
  greenAvailabilityCard: {
    borderColor: colors.successLine,
    backgroundColor: colors.successSoft,
  },
  racAvailabilityCard: {
    borderColor: colors.warningLine,
    backgroundColor: colors.warningSoft,
  },
  orangeAvailabilityCard: {
    borderColor: colors.warningLine,
    backgroundColor: colors.warningSoft,
  },
  blueAvailabilityCard: {
    borderColor: colors.blueLine,
    backgroundColor: colors.sky,
  },
  redAvailabilityCard: {
    borderColor: colors.redLine,
    backgroundColor: colors.redSoft,
  },
  availabilityTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  availabilityClassWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  availabilityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.line,
  },
  greenDot: { backgroundColor: colors.green },
  racDot: { backgroundColor: colors.orange },
  orangeDot: { backgroundColor: colors.orange },
  blueDot: { backgroundColor: colors.blue },
  redDot: { backgroundColor: colors.red },
  availabilityClass: {
    fontSize: 13,
    color: colors.ink,
    fontWeight: '900',
    flexShrink: 0,
  },
  tatkalBadge: {
    borderRadius: 4,
    backgroundColor: colors.blue,
    color: colors.surface,
    fontSize: 10,
    fontWeight: '900',
    paddingHorizontal: 5,
    paddingVertical: 1,
    overflow: 'hidden',
    maxWidth: 48,
  },
  fareText: {
    fontSize: 10,
    color: colors.ink,
    fontWeight: '900',
    flexShrink: 1,
    maxWidth: 58,
    textAlign: 'right',
  },
  availabilityStatus: {
    fontSize: 13,
    color: colors.red,
    fontWeight: '900',
    marginTop: 9,
    lineHeight: 16,
  },
  greenStatus: { color: colors.green },
  racStatus: { color: colors.orange },
  orangeStatus: { color: colors.orange },
  blueStatus: { color: colors.blue },
  redStatus: { color: colors.red },
  predictionText: {
    fontSize: 11,
    color: colors.red,
    fontWeight: '700',
    marginTop: 2,
  },
  emptyAvailability: {
    borderRadius: 8,
    backgroundColor: colors.sky,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  buttonRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  secondaryButton: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.SecondaryButtonColor,
    backgroundColor: colors.SecondaryButtonColor,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { color: colors.surface, fontWeight: '900', fontSize: 12 },
  trackButton: {
    flex: 1.1,
    height: 38,
    borderRadius: 8,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackText: { color: colors.surface, fontWeight: '900' },
  routeLinkButton: {
   flex: 1,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.SecondaryButtonColor,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeLinkText: { color: colors.SecondaryButtonColor, fontSize: 12, fontWeight: '900' },
  headerIcon: { fontSize: 24, color: colors.ink },
  tabs: {
    height: 52,
    flexDirection: 'row',
    // backgroundColor: colors.surface,
    // borderBottomWidth: 1,
    // borderBottomColor: colors.line,
  },
  tabButton: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tab: {
    width: '100%',
    textAlign: 'center',
    color: colors.soft,
    fontWeight: '800',
    paddingVertical: 16,
  },
  activeTab: {
    color: colors.SecondaryButtonColor,
    borderBottomWidth: 3,
    borderBottomColor: colors.SecondaryButtonColor,
  },
  timeline: { gap: 0 },
  compactTimeline: { marginTop: 2 },
  stopRow: { flexDirection: 'row' },
  timelineRail: { width: 34, alignItems: 'center' },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.blueLine,
    backgroundColor: colors.surface,
    zIndex: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotText: { fontSize: 8, color: colors.muted, fontWeight: '900' },
  activeDot: { borderColor: colors.blue, backgroundColor: colors.blue },
  activeDotText: { color: colors.surface },
  trainStopDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderColor: colors.blue,
    backgroundColor: colors.surface,
  },
  trainStopIcon: { width: 18, height: 18, resizeMode: 'contain' },
  verticalLine: {
    width: 2,
    flex: 1,
    minHeight: 62,
    backgroundColor: colors.blueRouteLine,
  },
  stopCard: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 72,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    marginBottom: 10,
  },
  firstStopCard: {
    borderColor: colors.successLine,
    backgroundColor: colors.successSoft,
  },
  lastStopCard: { borderColor: colors.blueLine, backgroundColor: colors.sky },
  highlightStop: {
    backgroundColor: colors.sky,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  stopTimeColumn: { width: 72 },
  stopTime: { fontSize: 14, color: colors.ink, fontWeight: '900' },
  stopDay: {
    fontSize: 11,
    color: colors.muted,
    fontWeight: '800',
    marginTop: 4,
  },
  muted: { fontSize: 12, color: colors.soft },
  stopText: { flex: 1, minWidth: 0 },
  stopNameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  stopName: {
    fontSize: 15,
    color: colors.ink,
    fontWeight: '900',
    flex: 1,
    lineHeight: 19,
  },
  stopCodePill: {
    borderRadius: 7,
    backgroundColor: colors.sky,
    color: colors.blue,
    fontSize: 11,
    fontWeight: '900',
    paddingHorizontal: 7,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  stopMeta: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: '700',
    marginTop: 7,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  pnrCard: { padding: 0, overflow: 'hidden', borderRadius: 8 },
  pnrHero: { backgroundColor: colors.cardSoft, padding: 14, gap: 12 },
  pnrHeroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  pnrEyebrow: {
    fontSize: 11,
    color: colors.blue,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  pnrTrainTitle: {
    fontSize: 18,
    color: colors.ink,
    fontWeight: '900',
    lineHeight: 23,
    marginTop: 3,
  },
  pnrStatusPill: {
    maxWidth: 132,
    borderRadius: 8,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.successLine,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  pnrWarningPill: {
    backgroundColor: colors.warningSoft,
    borderColor: colors.warningLine,
  },
  pnrStatusPillText: {
    fontSize: 11,
    color: colors.green,
    fontWeight: '900',
    textAlign: 'right',
  },
  pnrWarningPillText: { color: colors.orange },
  pnrJourneyPanel: {
    minHeight: 96,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.blueLine,
    backgroundColor: colors.surface,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pnrStationText: {
    fontSize: 14,
    color: colors.ink,
    fontWeight: '900',
    lineHeight: 18,
    marginTop: 4,
  },
  pnrTimeText: {
    fontSize: 11,
    color: colors.muted,
    fontWeight: '800',
    marginTop: 5,
  },
  pnrJourneyLine: {
    width: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pnrJourneyDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.blue,
  },
  pnrJourneyBar: { height: 2, flex: 1, backgroundColor: colors.blueRouteLine },
  pnrMetaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  pnrMetaChip: {
    borderRadius: 7,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.ink,
    fontSize: 11,
    fontWeight: '900',
    paddingHorizontal: 9,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  passengerSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 14,
  },
  pnrActionRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  pnrActionButton: {
    flex: 1,
    minHeight: 58,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.blueLine,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  pnrActionIcon: {
    fontSize: 19,
    color: colors.blue,
    fontWeight: '900',
    lineHeight: 22,
  },
  pnrActionImage: {
    width: 22,
    height: 22,
    resizeMode: 'contain',
    tintColor: colors.blue,
  },
  pnrActionLabel: {
    fontSize: 10,
    color: colors.ink,
    fontWeight: '900',
    marginTop: 3,
  },
  pnrInfo: {
    marginHorizontal: 14,
    marginBottom: 14,
    borderRadius: 8,
    backgroundColor: colors.warningSoft,
    color: colors.yellowDark,
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  summaryLabel: { fontSize: 12, color: colors.muted },
  summaryValue: {
    fontSize: 14,
    color: colors.ink,
    fontWeight: '900',
    marginTop: 4,
  },
  liveSearchCard: { margin: 20, gap: 12 },
  liveDaySelector: { gap: 8 },
  liveDayTabs: {
    flexDirection: 'row',
    gap: 8,
  },
  liveDayTab: {
    flex: 1,
    minHeight: 58,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  activeLiveDayTab: {
    borderColor: colors.SecondaryButtonColor,
    backgroundColor: colors.SecondaryButtonColor,
  },
  liveDayTabTitle: {
    fontSize: 12,
    color: colors.ink,
    fontWeight: '900',
    textAlign: 'center',
  },
  activeLiveDayTabTitle: { color: colors.surface },
  liveDayTabDate: {
    marginTop: 3,
    fontSize: 10,
    color: colors.muted,
    fontWeight: '800',
    textAlign: 'center',
  },
  activeLiveDayTabDate: { color: colors.softBlueText },
  liveJourneyCard: { margin: 20, marginTop: 16, gap: 16 },
  liveJourneyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  liveTrainBadge: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: colors.sky,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveTrainBadgeIcon: {
    width: 25,
    height: 25,
    resizeMode: 'contain',
    tintColor: colors.blue,
  },
  liveJourneyTitleWrap: { flex: 1, minWidth: 0 },
  liveJourneyEyebrow: {
    fontSize: 11,
    color: colors.blue,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  liveJourneyTitle: {
    fontSize: 20,
    color: colors.ink,
    fontWeight: '900',
    marginTop: 3,
  },
  liveDelayPill: {
    maxWidth: 106,
    borderRadius: 999,
    backgroundColor: colors.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  liveDelayText: {
    fontSize: 11,
    color: colors.green,
    fontWeight: '900',
    textAlign: 'center',
  },
  liveDelayTextLate: { color: colors.red },
  liveProgressBlock: {
    borderRadius: 8,
    backgroundColor: colors.cardSoft,
    paddingHorizontal: 12,
    paddingVertical: 14,
    gap: 12,
  },
  liveLocationLine: {
    minHeight: 44,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.blueLine,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  liveLocationTrainIcon: {
    width: 24,
    height: 24,
    resizeMode: 'contain',
    tintColor: colors.blue,
  },
  liveLocationText: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    lineHeight: 21,
    color: colors.ink,
    fontWeight: '900',
  },
  liveProgressTrack: {
    height: 30,
    justifyContent: 'center',
    position: 'relative',
  },
  liveProgressBaseTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.blueLine,
  },
  liveProgressFill: {
    position: 'absolute',
    left: 0,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.blue,
  },
  liveProgressStartDot: {
    position: 'absolute',
    left: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.blue,
  },
  liveProgressEndDot: {
    position: 'absolute',
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.inactive,
  },
  liveProgressTrainDot: {
    position: 'absolute',
    width: 34,
    height: 34,
    marginLeft: -17,
    borderRadius: 17,
    backgroundColor: colors.surface,
    borderWidth: 3,
    borderColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveProgressTrainIcon: {
    width: 18,
    height: 18,
    resizeMode: 'contain',
    tintColor: colors.blue,
  },
  liveProgressStops: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
  },
  liveProgressStation: {
    flex: 1,
    minWidth: 0,
    fontSize: 11,
    color: colors.muted,
    fontWeight: '900',
  },
  liveProgressEnd: { textAlign: 'right' },
  liveProgressSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  liveProgressPercent: {
    fontSize: 13,
    color: colors.blue,
    fontWeight: '900',
  },
  liveProgressHint: {
    fontSize: 11,
    color: colors.muted,
    fontWeight: '800',
  },
  liveCheckpointGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  liveCheckpoint: {
    flex: 1,
    minWidth: 0,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: colors.surface,
  },
  liveTimingGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 14,
    columnGap: 8,
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  liveCard: { margin: 20, marginTop: 16, gap: 16 },
  reloadButton: {
    // width: 34,
    // height: 34,
    // borderRadius: 17,
    // borderWidth: 1,
    // borderColor: colors.line,
    // backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledReloadButton: { opacity: 0.5 },
  reloadText: {
    fontSize: 20,
    color: colors.blue,
    fontWeight: '900',
    lineHeight: 22,
  },
  reloadImage: {
    width: 25,
    height: 25,
    resizeMode: 'contain',
    tintColor: colors.blue,
  },
  inlineReloadButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveRouteCard: { marginHorizontal: 20, gap: 12 },
  sectionTitle: { fontSize: 14, color: colors.ink, fontWeight: '900' },
  liveDayGroup: { gap: 8 },
  liveDayGroupTitle: {
    alignSelf: 'flex-start',
    borderRadius: 7,
    backgroundColor: colors.orangeSoft,
    borderWidth: 1,
    borderColor: colors.warningLine,
    color: colors.yellowDark,
    fontSize: 12,
    fontWeight: '900',
    paddingHorizontal: 9,
    paddingVertical: 5,
    overflow: 'hidden',
  },
  liveTimelineRow: {
    flexDirection: 'row',
    gap: 10,
    minHeight: 78,
  },
  liveTimelineRail: {
    width: 24,
    alignItems: 'center',
  },
  liveTimelineLine: {
    flex: 1,
    width: 14,
    marginTop: -5,
    marginBottom: -5,
    // borderRadius: 2,
    backgroundColor: colors.blueLine,
    zIndex: 0,
  },
  liveTimelineLineDone: { backgroundColor: colors.blue },
  liveTimelineLineHidden: { opacity: 0 },
  liveTimelineDot: {
    width: 24,
    height: 24,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colors.inactive,
    backgroundColor: colors.surface,
    zIndex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  liveTimelineDotDone: {
    borderColor: colors.blue,
    backgroundColor: colors.blue,
  },
  liveTimelineinnerDot: {
    width: 15,
    height: 15,
    borderRadius: 15,
    backgroundColor: colors.muted,
  },
  liveTimelineDotCurrent: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 3,
    borderColor: colors.surface,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: shadow.shadowColor,
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  liveTimelineTrainIcon: {
    width: 17,
    height: 17,
    resizeMode: 'contain',
    tintColor: colors.surface,
  },
  liveStopRow: {
    minHeight: 58,
    flexDirection: 'row',
    gap: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cardSoft,
    padding: 10,
  },
  passedLiveStopRow: {
    borderColor: colors.successLine,
    backgroundColor: colors.successSoft,
  },
  activeLiveStopRow: { borderColor: colors.blue, backgroundColor: colors.sky },
  liveStopIcon: { width: 18, height: 18, resizeMode: 'contain', marginTop: 2 },
  activeLiveStopIcon: { tintColor: colors.blue },
  inactiveLiveStopIcon: { tintColor: colors.inactive },
  liveStopBody: { flex: 1, minWidth: 0, gap: 6 },
  liveStopTitleWrap: { flex: 1, minWidth: 0 },
  liveStopHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  liveStopStation: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    color: colors.ink,
    fontWeight: '900',
  },
  liveStopDelay: {
    fontSize: 12,
    color: colors.green,
    fontWeight: '900',
    textAlign: 'right',
  },
  liveStopState: {
    marginTop: 3,
    fontSize: 10,
    color: colors.muted,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  liveStopTimes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  liveStopMeta: { fontSize: 11, color: colors.muted, fontWeight: '800' },
  bigTitle: { fontSize: 20, color: colors.ink, fontWeight: '900' },
  nextRow: { flexDirection: 'row', justifyContent: 'space-between' },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
  },
  updatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  updatedInline: { fontSize: 12, color: colors.muted },
  updated: {
    fontSize: 12,
    color: colors.muted,
    marginHorizontal: 20,
    marginTop: 16,
  },
  label: { fontSize: 13, color: colors.ink, fontWeight: '800' },
  fullScreenLoader: {
    minHeight: 520,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusCard: { gap: 6 },
  errorText: { fontSize: 13, color: colors.red, fontWeight: '800' },
  apiDetails: { gap: 8, paddingTop: 2 },
  apiHeader: {
    minHeight: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  apiToggle: { fontSize: 12, color: colors.blue, fontWeight: '900' },
  apiPreview: { fontSize: 11, color: colors.muted, paddingHorizontal: 2 },
  apiGrid: { gap: 8, paddingTop: 2 },
  apiField: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.sky,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  apiLabel: { fontSize: 11, color: colors.muted, fontWeight: '800' },
  apiValue: {
    fontSize: 13,
    color: colors.ink,
    fontWeight: '800',
    marginTop: 2,
    lineHeight: 18,
  },
  rawCard: { gap: 8 },
  rawTitle: { fontSize: 13, color: colors.ink, fontWeight: '900' },
  probabilityCard: { padding: 18, gap: 2 },
  probabilityHint: {
    fontSize: 13,
    color: colors.grayText,
    fontWeight: '800',
    marginTop: 2,
  },
  percent: {
    fontSize: 28,
    color: colors.green,
    fontWeight: '900',
    marginTop: 10,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.line,
    marginTop: 18,
    overflow: 'hidden',
  },
  progressFill: {
    height: 8,
    width: '92%',
    borderRadius: 4,
    backgroundColor: colors.green,
  },
  passenger: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  passengerNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.sky,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: colors.blue,
    fontWeight: '900',
  },
  passengerTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  passengerName: {
    fontSize: 16,
    color: colors.ink,
    fontWeight: '900',
    flex: 1,
    lineHeight: 21,
  },
  passengerStatusBadge: {
    borderRadius: 7,
    backgroundColor: colors.successSoft,
    color: colors.green,
    fontSize: 11,
    fontWeight: '900',
    paddingHorizontal: 8,
    paddingVertical: 5,
    overflow: 'hidden',
  },
  passengerWarningBadge: {
    backgroundColor: colors.dangerSoft,
    color: colors.red,
  },
  passengerDetailGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  passengerDetailItem: {
    minWidth: 128,
    flexGrow: 1,
    borderRadius: 8,
    backgroundColor: colors.cardSoft,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  passengerDetailLabel: {
    fontSize: 10,
    color: colors.muted,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  passengerDetailValue: {
    fontSize: 14,
    color: colors.ink,
    fontWeight: '900',
    marginTop: 4,
  },
  orangeText: { color: colors.orange },
  redText: { color: colors.red },
  coachShareButton: {
    minWidth: 74,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  coachShareText: { fontSize: 12, color: colors.blue, fontWeight: '900' },
  coachStripWrap: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  coachStrip: { gap: 0, paddingHorizontal: 12, paddingVertical: 5 },
  coachItem: { width: 108, alignItems: 'center', gap: 5 },
  coachCode: { fontSize: 13, color: colors.ink, fontWeight: '900' },
  activeCoachCode: { color: colors.blue },
  coachCarImage: { width: 108, height: 40, resizeMode: 'contain' },
  coachIndex: {
    width: 26,
    height: 26,
    borderRadius: 13,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: colors.ink,
    fontWeight: '900',
  },
  activeCoachIndex: { backgroundColor: colors.blue, color: colors.surface },
  coachLayoutContent: {
    padding: 12,
    paddingBottom: 42,
    backgroundColor: colors.soft,
    minHeight: 620,
  },
  coachWarning: {
    borderRadius: 8,
    backgroundColor: colors.coachWarning,
    color: colors.surface,
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  seatLayout: { gap: 10, paddingHorizontal: 0 },
  seatBay: {
    minHeight: 150,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.railLine,
    paddingHorizontal: 10,
  },
  mainSeatGroup: {
    width: 218,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  twoTierMainSeatGroup: { width: 144 },
  sideSeatGroup: { width: 70, gap: 8 },
  chairSeatRow: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  chairAisle: { width: 22 },
  seatBox: {
    width: 70,
    height: 70,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  seatIconImage: {
    position: 'absolute',
    width: 70,
    height: 70,
    resizeMode: 'contain',
  },
  seatNumber: {
    fontSize: 19,
    color: colors.ink,
    fontWeight: '900',
    lineHeight: 22,
    // marginTop: 8,
  },
  seatLabel: {
    fontSize: 10,
    color: colors.ink,
    fontWeight: '900',
    backgroundColor: colors.cardSoft,
    paddingHorizontal: 2,
    overflow: 'hidden',
    marginTop: 4,
    textAlign: 'center',
  },
  cabinLabel: {
    flex: 1,
    textAlign: 'center',
    color: colors.ink,
    fontSize: 18,
    fontWeight: '800',
  },
  specialCoachEmpty: {
    minHeight: 500,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  specialCoachIcon: {
    fontSize: 34,
    color: colors.grayText,
    fontWeight: '900',
    letterSpacing: 1,
  },
  specialCoachTitle: {
    fontSize: 21,
    color: colors.grayText,
    fontWeight: '800',
  },
  unavailableCoach: {
    minHeight: 500,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  unavailableCoachText: {
    fontSize: 26,
    color: colors.grayText,
    textAlign: 'center',
    lineHeight: 38,
  },
  table: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    overflow: 'hidden',
  },
  availabilityResultWrap: { gap: 10 },
  availabilityHeroCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    padding: 14,
    gap: 12,
  },
  availabilityHeroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  availabilityTitleWrap: { flex: 1, minWidth: 0, gap: 4 },
  availabilityRoute: {
    fontSize: 13,
    color: colors.muted,
    fontWeight: '700',
    lineHeight: 18,
  },
  fareBadge: {
    minWidth: 78,
    borderRadius: 8,
    backgroundColor: colors.sky,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'flex-end',
  },
  fareLabel: { fontSize: 10, color: colors.muted, fontWeight: '900' },
  fareValue: {
    fontSize: 14,
    color: colors.ink,
    fontWeight: '900',
    marginTop: 2,
  },
  availabilityMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  availabilityMetaChip: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: colors.ink,
    fontSize: 12,
    fontWeight: '900',
    backgroundColor: colors.surface,
  },
  availabilityTable: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    overflow: 'hidden',
  },
  availabilityTableHead: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.sky,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  availabilityTableRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  dateCell: {
    width: 92,
    fontSize: 12,
    color: colors.muted,
    fontWeight: '900',
    paddingHorizontal: 10,
  },
  availableCell: {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    color: colors.muted,
    fontWeight: '900',
    paddingHorizontal: 8,
    textAlign: 'center',
  },
  chanceHeaderCell: {
    width: 118,
    fontSize: 12,
    color: colors.muted,
    fontWeight: '900',
    paddingHorizontal: 10,
    textAlign: 'right',
  },
  chanceCell: { width: 118, alignItems: 'flex-end', paddingHorizontal: 10 },
  dateCellStrong: {
    width: 92,
    fontSize: 14,
    color: colors.ink,
    fontWeight: '900',
    paddingHorizontal: 10,
  },
  availableCellStrong: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    color: colors.ink,
    fontWeight: '900',
    paddingHorizontal: 8,
    textAlign: 'center',
  },
  compactAvailabilityCard: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
  },
  compactTable: { marginTop: 8 },
  tableHead: {
    flexDirection: 'row',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  tableRow: {
    flexDirection: 'row',
    minHeight: 58,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  cell: { flex: 1, fontSize: 13, color: colors.muted, paddingHorizontal: 10 },
    cell1: { flex: 1, fontSize: 13, color: colors.muted, paddingHorizontal: 10 ,textAlign: 'left'},

    cell2: { flex: 1, fontSize: 13, color: colors.muted, paddingHorizontal: 10 ,textAlign: 'center'},
  cell3: { flex: 1, fontSize: 13, color: colors.muted, paddingHorizontal: 10 ,textAlign: 'right'},

  cellStrong: {
    flex: 1,
    fontSize: 14,
    color: colors.ink,
    fontWeight: '900',
    paddingHorizontal: 10,
  },
  fareClassCell: {
    flex: 1,
    fontSize: 13,
    color: colors.muted,
    paddingHorizontal: 10,
    textAlign: 'left',
  },
  fareStatusCell: {
    flex: 1,
    fontSize: 13,
    color: colors.muted,
    paddingHorizontal: 10,
    textAlign: 'center',
  },
  fareAmountCell: {
    flex: 1,
    fontSize: 13,
    color: colors.muted,
    paddingHorizontal: 10,
    textAlign: 'right',
  },
  fareClassValue: {
    flex: 1,
    fontSize: 14,
    color: colors.ink,
    fontWeight: '900',
    paddingHorizontal: 10,
    textAlign: 'left',
  },
  fareStatusValue: {
    flex: 1,
    fontSize: 14,
    color: colors.muted,
    paddingHorizontal: 10,
    textAlign: 'center',
  },
  fareAmountValue: {
    flex: 1,
    fontSize: 14,
    color: colors.ink,
    fontWeight: '900',
    paddingHorizontal: 10,
    textAlign: 'right',
  },
});
