import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';
import {
  languageCodes,
  translations,
  type LanguageCode,
  type TranslationKey,
} from '../i18n/translations';
import {
  getLiveTrainStatus,
  getPnrStatus,
  type LiveTrainStatus,
} from './railwayService';
import {
  isPastJourneyDate,
  saveRecentTrainSearch,
  type RecentPnrSearch,
  type RecentTrainSearch,
} from './recentSearchService';
import {
  getStationName,
  resolveStationCode,
} from './railwayReferenceService';

export type AlertKind = 'train' | 'pnr';

export type AlertItem = {
  id: string;
  kind: AlertKind;
  title: string;
  body: string;
  titleKey?: TranslationKey;
  bodyKey?: TranslationKey;
  bodyParams?: Record<string, string>;
  reference: string;
  referenceDate?: string;
  createdAt: number;
};

type AlertEvent = Pick<
  AlertItem,
  'title' | 'body' | 'titleKey' | 'bodyKey' | 'bodyParams'
>;

const alertsStorageKey = 'suretrip:alerts';
const alertRefreshEnabledStorageKey = 'suretrip:alerts:refresh-enabled';
const lastRefreshStorageKey = 'suretrip:alert-refresh:last-run';
const languageStorageKey = 'suretrip:selected-language';
const trainRecentPrefix = 'suretrip:recent-train-searches:';
const pnrRecentPrefix = 'suretrip:recent-pnr-searches:';
const maxAlerts = 80;
const trainRefreshMs = 10 * 60 * 1000;
const pnrRefreshMs = 3 * 60 * 60 * 1000;
const destinationAlertWindowMinutes = 15;
const stationAlertWindowMinutes = 15;
const alarmLeadMs = stationAlertWindowMinutes * 60 * 1000;

type LastRefreshMap = Record<string, number>;

type NativeAlertModule = {
  startBackgroundRefresh?: () => void;
  stopBackgroundRefresh?: () => void;
  showNotification?: (title: string, body: string) => void;
  scheduleAlarmNotification?: (
    title: string,
    body: string,
    runAtMs: number,
    requestCode: number,
  ) => void;
  cancelAlarmNotification?: (requestCode: number) => void;
};

const nativeAlertModule = NativeModules.SureTripAlertModule as
  | NativeAlertModule
  | undefined;

const parseList = <T>(value: string | null): T[] => {
  if (!value) {
    return [];
  }

  try {
    const parsed = JSON.parse(value) as T[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export async function getAlerts(kind: AlertKind | 'all' = 'all') {
  const alerts = parseList<AlertItem>(
    await AsyncStorage.getItem(alertsStorageKey),
  );
  const filtered =
    kind === 'all' ? alerts : alerts.filter(item => item.kind === kind);

  return filtered.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveAlert(alert: Omit<AlertItem, 'id' | 'createdAt'>) {
  const createdAt = Date.now();
  const nextAlert: AlertItem = {
    ...alert,
    id: `${alert.kind}:${alert.reference}:${createdAt}`,
    createdAt,
  };
  const current = await getAlerts();
  const next = [nextAlert, ...current].slice(0, maxAlerts);

  await AsyncStorage.setItem(alertsStorageKey, JSON.stringify(next));

  return nextAlert;
}

export async function isAlertRefreshEnabled() {
  const stored = await AsyncStorage.getItem(alertRefreshEnabledStorageKey);

  return stored === null ? true : stored === 'true';
}

export async function setAlertRefreshEnabled(enabled: boolean) {
  await AsyncStorage.setItem(alertRefreshEnabledStorageKey, String(enabled));
}

export async function startAlertBackgroundRefresh() {
  if (!(await isAlertRefreshEnabled())) {
    return;
  }

  nativeAlertModule?.startBackgroundRefresh?.();
}

export function stopAlertBackgroundRefresh() {
  nativeAlertModule?.stopBackgroundRefresh?.();
}

export function showAlertNotification(title: string, body: string) {
  if (Platform.OS === 'android') {
    nativeAlertModule?.showNotification?.(title, body);
  }
}

const isLanguageCode = (value: string): value is LanguageCode =>
  languageCodes.includes(value as LanguageCode);

async function getStoredLanguage(): Promise<LanguageCode> {
  const storedLanguage = await AsyncStorage.getItem(languageStorageKey);

  return storedLanguage && isLanguageCode(storedLanguage)
    ? storedLanguage
    : 'en';
}

const localizedAlertParamText = (
  value: string | undefined,
  language: LanguageCode,
) => {
  if (value === 'confirmedAlertStatus') {
    return translations[language].confirmedAlertStatus;
  }

  if (value === 'partiallyConfirmedAlertStatus') {
    return translations[language].partiallyConfirmedAlertStatus;
  }

  return value ?? '';
};

const localizeAlertTemplate = (
  template: string,
  params: Record<string, string> | undefined,
  language: LanguageCode,
) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
    localizedAlertParamText(params?.[key], language),
  );

async function showLocalizedAlertNotification(alert: AlertEvent) {
  if (!alert.titleKey || !alert.bodyKey) {
    showAlertNotification(alert.title, alert.body);
    return;
  }

  const language = await getStoredLanguage();
  const title = translations[language][alert.titleKey] ?? alert.title;
  const body = localizeAlertTemplate(
    translations[language][alert.bodyKey] ?? alert.body,
    alert.bodyParams,
    language,
  );

  showAlertNotification(title, body);
}

type StoredMonitorItem<T> = {
  storageKey: string;
  item: T;
};

async function readRecentMonitorItems<T extends { id: string }>(
  prefix: string,
): Promise<StoredMonitorItem<T>[]> {
  const keys = await AsyncStorage.getAllKeys();
  const monitorKeys = keys.filter(key => key.startsWith(prefix));
  const storedItems = await Promise.all(
    monitorKeys.map(async storageKey => ({
      storageKey,
      items: parseList<T>(await AsyncStorage.getItem(storageKey)),
    })),
  );
  const items = storedItems.flatMap(({ storageKey, items: stored }) =>
    stored.map(item => ({ storageKey, item })),
  );

  return Array.from(
    new Map(
      items.map(entry => [`${entry.storageKey}:${entry.item.id}`, entry]),
    ).values(),
  );
}

async function updateStoredTrainSnapshot(
  storageKey: string,
  trainId: string,
  updates: Partial<RecentTrainSearch>,
) {
  const current = parseList<RecentTrainSearch>(
    await AsyncStorage.getItem(storageKey),
  );
  const next = current.map(item =>
    item.id === trainId
      ? {
          ...item,
          ...updates,
        }
      : item,
  );

  await AsyncStorage.setItem(storageKey, JSON.stringify(next));
}

async function removeStoredTrainSnapshot(storageKey: string, trainId: string) {
  const current = parseList<RecentTrainSearch>(
    await AsyncStorage.getItem(storageKey),
  );
  const next = current.filter(item => item.id !== trainId);

  await AsyncStorage.setItem(storageKey, JSON.stringify(next));
}

async function updateStoredPnrSnapshot(
  storageKey: string,
  pnr: string,
  updates: Partial<RecentPnrSearch>,
) {
  const current = parseList<RecentPnrSearch>(
    await AsyncStorage.getItem(storageKey),
  );
  const next = current.map(item =>
    item.id === pnr
      ? {
          ...item,
          ...updates,
        }
      : item,
  );

  await AsyncStorage.setItem(storageKey, JSON.stringify(next));
}

async function removeStoredPnrSnapshot(storageKey: string, pnr: string) {
  const current = parseList<RecentPnrSearch>(
    await AsyncStorage.getItem(storageKey),
  );
  const next = current.filter(item => item.id !== pnr);

  await AsyncStorage.setItem(storageKey, JSON.stringify(next));
}

async function pruneExpiredTrainMonitorItems(
  entries: StoredMonitorItem<RecentTrainSearch>[],
) {
  const today = new Date().toDateString();
  const isActiveTrainMonitor = (item: RecentTrainSearch) =>
    item.runState !== 'completed' &&
    (item.runDate
      ? !isPastJourneyDate(item.runDate)
      : new Date(item.savedAt).toDateString() === today);
  const grouped = new Map<string, RecentTrainSearch[]>();

  entries.forEach(({ storageKey, item }) => {
    const current = grouped.get(storageKey) ?? [];
    current.push(item);
    grouped.set(storageKey, current);
  });

  await Promise.all(
    Array.from(grouped.entries()).map(async ([storageKey, items]) => {
      const activeItems = items.filter(isActiveTrainMonitor);
      await AsyncStorage.setItem(storageKey, JSON.stringify(activeItems));
    }),
  );

  return entries.filter(({ item }) => isActiveTrainMonitor(item));
}

async function pruneExpiredPnrMonitorItems(
  entries: StoredMonitorItem<RecentPnrSearch>[],
) {
  const grouped = new Map<string, RecentPnrSearch[]>();

  entries.forEach(({ storageKey, item }) => {
    const current = grouped.get(storageKey) ?? [];
    current.push(item);
    grouped.set(storageKey, current);
  });

  await Promise.all(
    Array.from(grouped.entries()).map(async ([storageKey, items]) => {
      const activeItems = items.filter(
        item => !isPastJourneyDate(item.journeyDate),
      );
      await AsyncStorage.setItem(storageKey, JSON.stringify(activeItems));
    }),
  );

  return entries.filter(({ item }) => !isPastJourneyDate(item.journeyDate));
}

async function getLastRefreshMap() {
  const stored = await AsyncStorage.getItem(lastRefreshStorageKey);

  if (!stored) {
    return {};
  }

  try {
    return JSON.parse(stored) as LastRefreshMap;
  } catch {
    return {};
  }
}

const shouldRefresh = (
  lastRefresh: LastRefreshMap,
  key: string,
  intervalMs: number,
  fallbackTime = 0,
) => Date.now() - (lastRefresh[key] ?? fallbackTime) >= intervalMs;

const trainHasBaseline = (train: RecentTrainSearch) =>
  Boolean(train.currentStation || train.nextStation || train.delay);

const hasTrainStatusChanged = (
  previous: RecentTrainSearch,
  next: Awaited<ReturnType<typeof getLiveTrainStatus>>,
) =>
  previous.currentStation !== next.currentStation ||
  previous.nextStation !== next.nextStation ||
  previous.delay !== next.delay;

const normalizeAlertText = (value?: string) => value?.trim() ?? '';

const trainStatusText = (
  status: Awaited<ReturnType<typeof getLiveTrainStatus>>,
) =>
  [
    status.trainId,
    status.trainName,
    status.currentStation,
    status.nextStation,
    status.delay,
    JSON.stringify(status.apiFields ?? []),
  ]
    .join(' ')
    .toLowerCase();

const isTrainCancelled = (
  status: Awaited<ReturnType<typeof getLiveTrainStatus>>,
) => /cancel(?:led|ed|lation)?/.test(trainStatusText(status));

const isTrainDelayed = (
  status: Awaited<ReturnType<typeof getLiveTrainStatus>>,
) => {
  const delay = normalizeAlertText(status.delay).toLowerCase();

  return Boolean(
    delay &&
      delay !== '--' &&
      !delay.includes('right time') &&
      !delay.includes('no delay') &&
      (delay.includes('delay') ||
        delay.includes('late') ||
        /\d+\s*(?:m|min|minute|h|hr|hour)/.test(delay)),
  );
};

const parseApiDateStart = (value?: string) => {
  const match = value?.match(/\b(\d{1,2})-(\d{1,2})-(\d{4})\b/);

  if (!match) {
    return undefined;
  }

  const date = new Date(
    Number(match[3]),
    Number(match[2]) - 1,
    Number(match[1]),
  );

  return Number.isNaN(date.getTime()) ? undefined : date;
};

const monthIndexes: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const parseDayMonthDate = (value: string | undefined, runDate: Date) => {
  const match = value?.match(/\b(\d{1,2})[-/\s]+([A-Za-z]{3,9})\b/);

  if (!match) {
    return new Date(runDate);
  }

  const month = monthIndexes[match[2].toLowerCase()];

  if (month === undefined) {
    return new Date(runDate);
  }

  const date = new Date(runDate.getFullYear(), month, Number(match[1]));

  if (date.getTime() + 180 * 24 * 60 * 60 * 1000 < runDate.getTime()) {
    date.setFullYear(date.getFullYear() + 1);
  }

  return date;
};

const parseRouteClock = (value?: string) => {
  const match = value?.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);

  if (!match) {
    return undefined;
  }

  return {
    hours: Number(match[1]),
    minutes: Number(match[2]),
  };
};

const parseDelayMinutes = (value?: string) => {
  const text = normalizeAlertText(value).toLowerCase();
  if (
    !text ||
    text === '--' ||
    text.includes('right time') ||
    text.includes('no delay')
  ) {
    return 0;
  }

  const hourMatch = text.match(/(\d+)\s*(?:h|hr|hrs|hour|hours)/);
  const minuteMatch = text.match(/(\d+)\s*(?:m|min|mins|minute|minutes)/);

  return (
    Number(hourMatch?.[1] ?? 0) * 60 + Number(minuteMatch?.[1] ?? 0)
  );
};

const addDelay = (timeMs: number, delay?: string) =>
  timeMs + parseDelayMinutes(delay) * 60000;

const destinationArrivalDate = (
  status: Awaited<ReturnType<typeof getLiveTrainStatus>>,
) => {
  const runDate = parseApiDateStart(status.runDate);
  const destination = status.route[status.route.length - 1];
  const clock = parseRouteClock(destination?.arrives || destination?.departs);

  if (!runDate || !destination || !clock) {
    return undefined;
  }

  const arrivalDate = parseDayMonthDate(destination.dayDate, runDate);
  arrivalDate.setHours(clock.hours, clock.minutes, 0, 0);

  return arrivalDate;
};

const destinationProximityAlert = (
  status: Awaited<ReturnType<typeof getLiveTrainStatus>>,
): AlertEvent | undefined => {
  if (status.runState !== 'running') {
    return undefined;
  }

  const destination = status.route[status.route.length - 1];
  const arrivalDate = destinationArrivalDate(status);

  if (!destination || !arrivalDate) {
    return undefined;
  }

  const minutesLeft = Math.ceil((arrivalDate.getTime() - Date.now()) / 60000);

  if (minutesLeft < 0 || minutesLeft > destinationAlertWindowMinutes) {
    return undefined;
  }

  const trainLabel = `${status.trainId} ${status.trainName}`.trim();

  return {
    title: 'Destination Nearby',
    body: `${trainLabel} is expected to reach ${
      destination.station
    } in ${Math.max(minutesLeft, 0)} min.`,
  };
};

const normalizeStationMatchText = (value?: string) =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const stationMatchCandidates = (value?: string) => {
  const code = resolveStationCode(value);
  const name = getStationName(code);

  return Array.from(
    new Set(
      [value, code, name]
        .map(normalizeStationMatchText)
        .filter(item => item.length > 2),
    ),
  );
};

const isStationMatch = (
  stop: LiveTrainStatus['route'][number],
  station?: string,
) => {
  const stopText = normalizeStationMatchText(stop.station);
  const candidates = stationMatchCandidates(station);

  return candidates.some(
    candidate => stopText === candidate || stopText.includes(candidate),
  );
};

const stationStopDate = (
  status: LiveTrainStatus,
  station: string | undefined,
  timeKind: 'departure' | 'arrival',
) => {
  return stationStopDateFromRoute(
    status.runDate,
    status.route,
    station,
    timeKind,
  );
};

const stationStopDateFromRoute = (
  runDateValue: string | undefined,
  route: LiveTrainStatus['route'],
  station: string | undefined,
  timeKind: 'departure' | 'arrival',
) => {
  const runDate = parseApiDateStart(runDateValue);
  const stop = route.find(item => isStationMatch(item, station));
  const time =
    timeKind === 'departure'
      ? stop?.departs || stop?.arrives
      : stop?.arrives || stop?.departs;
  const clock = parseRouteClock(time);

  if (!runDate || !stop || !clock) {
    return undefined;
  }

  const stopDate = parseDayMonthDate(stop.dayDate, runDate);
  stopDate.setHours(clock.hours, clock.minutes, 0, 0);

  return {
    stop,
    date: stopDate,
  };
};

export const stationDepartureAlarmTime = (
  status: LiveTrainStatus,
  station: string | undefined,
  delay?: string,
) => {
  const stopInfo = stationStopDate(status, station, 'departure');

  return stopInfo
    ? addDelay(stopInfo.date.getTime(), delay) - alarmLeadMs
    : undefined;
};

export const journeyAlarmTimeFromClock = (
  runDateValue: string | undefined,
  clockValue: string | undefined,
  delay?: string,
  dayOffset = 0,
) => {
  const runDate = parseApiDateStart(runDateValue);
  const clock = parseRouteClock(clockValue);

  if (!runDate || !clock) {
    return undefined;
  }

  const date = new Date(runDate);
  date.setDate(date.getDate() + dayOffset);
  date.setHours(clock.hours, clock.minutes, 0, 0);

  return addDelay(date.getTime(), delay) - alarmLeadMs;
};

const scheduleJourneyAlarm = (
  title: string,
  body: string,
  runAtMs: number | undefined,
  requestCode: number,
) => {
  if (Platform.OS !== 'android') {
    return;
  }

  if (!runAtMs || runAtMs <= Date.now()) {
    nativeAlertModule?.cancelAlarmNotification?.(requestCode);
    return;
  }

  nativeAlertModule?.scheduleAlarmNotification?.(
    title,
    body,
    runAtMs,
    requestCode,
  );
};

const alarmRequestCodes = (trainId?: string) => {
  const alarmSeed = Number(String(trainId || '0').replace(/\D/g, '').slice(-5));
  const requestSeed = Number.isFinite(alarmSeed) ? alarmSeed : 0;

  return {
    source: 810000 + requestSeed,
    destination: 820000 + requestSeed,
  };
};

const scheduleLiveJourneyAlarms = (params: {
  trainId?: string;
  trainName?: string;
  runDate?: string;
  route?: LiveTrainStatus['route'];
  from?: string;
  to?: string;
  sourceDepartureTime?: string;
  destinationArrivalTime?: string;
  delay?: string;
}) => {
  if (!params.runDate) {
    return;
  }

  const fromCode = resolveStationCode(params.from);
  const toCode = resolveStationCode(params.to);
  const sourceStop = params.route?.length
    ? stationStopDateFromRoute(
        params.runDate,
        params.route,
        fromCode || params.from,
        'departure',
      )
    : undefined;
  const destinationStop = params.route?.length
    ? stationStopDateFromRoute(
        params.runDate,
        params.route,
        toCode || params.to,
        'arrival',
      )
    : undefined;
  const sourceRunAt = sourceStop
    ? addDelay(sourceStop.date.getTime(), params.delay) - alarmLeadMs
    : journeyAlarmTimeFromClock(
        params.runDate,
        params.sourceDepartureTime,
        params.delay,
      );
  const sourceClock = parseRouteClock(params.sourceDepartureTime);
  const destinationClock = parseRouteClock(params.destinationArrivalTime);
  const fallbackDestinationDayOffset =
    sourceClock &&
    destinationClock &&
    destinationClock.hours * 60 + destinationClock.minutes <=
      sourceClock.hours * 60 + sourceClock.minutes
      ? 1
      : 0;
  const destinationRunAt = destinationStop
    ? addDelay(destinationStop.date.getTime(), params.delay) - alarmLeadMs
    : journeyAlarmTimeFromClock(
        params.runDate,
        params.destinationArrivalTime,
        params.delay,
        fallbackDestinationDayOffset,
      );
  const trainLabel = `${params.trainId || ''} ${params.trainName || ''}`.trim();
  const requestCodes = alarmRequestCodes(params.trainId);

  scheduleJourneyAlarm(
    'Boarding Alarm',
    `${trainLabel} will leave ${
      sourceStop?.stop.station || params.from
    } in 15 minutes.`,
    sourceRunAt,
    requestCodes.source,
  );
  scheduleJourneyAlarm(
    'Destination Alarm',
    `${trainLabel} will reach ${
      destinationStop?.stop.station || params.to
    } in 15 minutes.`,
    destinationRunAt,
    requestCodes.destination,
  );
};

const journeyStationAlert = (
  status: Awaited<ReturnType<typeof getLiveTrainStatus>>,
  train: RecentTrainSearch,
  stationKind: 'source' | 'destination',
): AlertEvent | undefined => {
  const station =
    stationKind === 'source'
      ? train.fromCode || train.from
      : train.toCode || train.to;
  const stopInfo = stationStopDate(
    status,
    station,
    stationKind === 'source' ? 'departure' : 'arrival',
  );

  if (!stopInfo) {
    return undefined;
  }

  const minutesLeft = Math.ceil((stopInfo.date.getTime() - Date.now()) / 60000);
  if (minutesLeft < 0 || minutesLeft > stationAlertWindowMinutes) {
    return undefined;
  }

  const trainLabel = `${status.trainId} ${status.trainName}`.trim();
  const stationLabel = stopInfo.stop.station || station || '';

  if (stationKind === 'source') {
    return {
      title: 'Boarding Alert',
      body: `${trainLabel} is expected to leave ${stationLabel} in ${Math.max(
        minutesLeft,
        0,
      )} min.`,
    };
  }

  return {
    title: 'Destination Alert',
    body: `${trainLabel} is expected to reach ${stationLabel} in ${Math.max(
      minutesLeft,
      0,
    )} min.`,
  };
};

const trainEventAlert = (
  status: Awaited<ReturnType<typeof getLiveTrainStatus>>,
): AlertEvent | undefined => {
  const trainLabel = `${status.trainId} ${status.trainName}`.trim();

  if (isTrainCancelled(status)) {
    return {
      title: 'Train Cancelled',
      body: `${trainLabel} is cancelled.`,
      titleKey: 'trainCancelledAlertTitle',
      bodyKey: 'trainCancelledAlertBody',
      bodyParams: { train: trainLabel },
    };
  }

  if (isTrainDelayed(status)) {
    const delay = status.delay ?? '';

    return {
      title: 'Train Delayed',
      body: `${trainLabel} is delayed by ${delay}.`,
      titleKey: 'trainDelayedAlertTitle',
      bodyKey: 'trainDelayedAlertBody',
      bodyParams: {
        train: trainLabel,
        delay,
      },
    };
  }

  return undefined;
};

export async function saveLiveJourneyAlerts(
  uid: string | undefined,
  params: {
    trainId?: string;
    trainName?: string;
    runDate?: string;
    route?: LiveTrainStatus['route'];
    from?: string;
    to?: string;
    sourceDepartureTime?: string;
    destinationArrivalTime?: string;
    currentStation?: string;
    nextStation?: string;
    delay?: string;
    runState?: RecentTrainSearch['runState'];
  },
) {
  const fromCode = resolveStationCode(params.from);
  const toCode = resolveStationCode(params.to);

  await saveRecentTrainSearch(uid, {
    trainId: params.trainId,
    trainName: params.trainName,
    runDate: params.runDate,
    from: params.from,
    to: params.to,
    fromCode,
    toCode,
    sourceDepartureTime: params.sourceDepartureTime,
    destinationArrivalTime: params.destinationArrivalTime,
    stationAlertsEnabled: Boolean(
      (fromCode || params.from) && (toCode || params.to),
    ),
    currentStation: params.currentStation,
    nextStation: params.nextStation,
    delay: params.delay,
    runState: params.runState,
  });

  scheduleLiveJourneyAlarms(params);

  await setAlertRefreshEnabled(true);
  await startAlertBackgroundRefresh();
}

const pnrPassengerStatuses = (
  status: Awaited<ReturnType<typeof getPnrStatus>>,
) =>
  status.passengers.map(
    passenger => passenger.currentStatus || passenger.status,
  );

const pnrHasBaseline = (pnr: RecentPnrSearch) =>
  Boolean(
    pnr.passengerStatuses?.length ||
      pnr.chartPrepared !== undefined ||
      pnr.coachPosition,
  );

const hasPnrStatusChanged = (
  previous: RecentPnrSearch,
  next: Awaited<ReturnType<typeof getPnrStatus>>,
) => {
  const nextPassengerStatuses = pnrPassengerStatuses(next);
  const previousPassengerStatuses = previous.passengerStatuses ?? [];

  return (
    previous.chartPrepared !== next.chartPrepared ||
    previous.coachPosition !== next.coachPosition ||
    previous.platform !== next.platform ||
    previousPassengerStatuses.length !== nextPassengerStatuses.length ||
    previousPassengerStatuses.some(
      (status, index) => status !== nextPassengerStatuses[index],
    )
  );
};

const isConfirmedStatus = (value: string) =>
  /\b(?:cnf|confirm|confirmed)\b/i.test(value);

const pnrConfirmationLabel = (statuses: string[]) => {
  const confirmedCount = statuses.filter(isConfirmedStatus).length;

  if (!confirmedCount) {
    return undefined;
  }

  return confirmedCount === statuses.length
    ? {
        label: 'confirmed',
        translationKey: 'confirmedAlertStatus' as const,
      }
    : {
        label: 'partially confirmed',
        translationKey: 'partiallyConfirmedAlertStatus' as const,
      };
};

const pnrEventAlert = (
  previous: RecentPnrSearch,
  status: Awaited<ReturnType<typeof getPnrStatus>>,
): AlertEvent | undefined => {
  if (
    status.platform &&
    previous.platform &&
    previous.platform !== status.platform
  ) {
    const train = status.trainNo || `PNR ${status.pnr}`;

    return {
      title: 'Platform Changed',
      body: `New platform for ${train} is PF ${status.platform}.`,
      titleKey: 'platformChangedAlertTitle',
      bodyKey: 'platformChangedAlertBody',
      bodyParams: {
        train,
        platform: status.platform,
      },
    };
  }

  const previousLabel = pnrConfirmationLabel(previous.passengerStatuses ?? []);
  const nextLabel = pnrConfirmationLabel(pnrPassengerStatuses(status));

  if (nextLabel && previousLabel?.label !== nextLabel.label) {
    return {
      title: 'PNR Confirmed',
      body: `Your PNR ${status.pnr} is ${nextLabel.label}.`,
      titleKey: 'pnrConfirmedAlertTitle',
      bodyKey: 'pnrConfirmedAlertBody',
      bodyParams: {
        pnr: status.pnr,
        status: nextLabel.translationKey,
      },
    };
  }

  return undefined;
};

export async function refreshDueAlerts() {
  if (!(await isAlertRefreshEnabled())) {
    return;
  }

  const lastRefresh = await getLastRefreshMap();
  const nextRefresh = { ...lastRefresh };
  const trainSearches = await pruneExpiredTrainMonitorItems(
    await readRecentMonitorItems<RecentTrainSearch>(trainRecentPrefix),
  );
  const pnrSearches = await pruneExpiredPnrMonitorItems(
    await readRecentMonitorItems<RecentPnrSearch>(pnrRecentPrefix),
  );

  for (const { storageKey, item: train } of trainSearches) {
    const refreshKey = `train:${train.trainId}:${train.runDate || 'today'}`;
    if (
      !shouldRefresh(lastRefresh, refreshKey, trainRefreshMs, train.savedAt)
    ) {
      continue;
    }

    try {
      const status = await getLiveTrainStatus(train.trainId, {
        forceRefresh: true,
        date: train.runDate,
      });
      if (status.runState === 'completed') {
        await removeStoredTrainSnapshot(storageKey, train.id);
        continue;
      }

      const eventAlert = trainEventAlert(status);
      const shouldNotify =
        eventAlert &&
        (!trainHasBaseline(train) || hasTrainStatusChanged(train, status));

      await updateStoredTrainSnapshot(storageKey, train.id, {
        trainId: status.trainId,
        trainName: status.trainName,
        runDate: status.runDate || train.runDate,
        runState: status.runState,
        currentStation: status.currentStation,
        nextStation: status.nextStation,
        delay: status.delay,
      });

      if (train.stationAlertsEnabled) {
        scheduleLiveJourneyAlarms({
          trainId: status.trainId,
          trainName: status.trainName || train.trainName,
          runDate: status.runDate || train.runDate,
          route: status.route,
          from: train.fromCode || train.from,
          to: train.toCode || train.to,
          sourceDepartureTime: train.sourceDepartureTime,
          destinationArrivalTime: train.destinationArrivalTime,
          delay: status.delay || train.delay,
        });
      }

      const destinationAlertKey = `train-destination:${status.trainId}:${
        status.runDate || train.runDate || 'today'
      }`;
      const destinationAlert = destinationProximityAlert(status);
      const shouldNotifyDestination =
        destinationAlert &&
        !train.stationAlertsEnabled &&
        !lastRefresh[destinationAlertKey];

      if (train.stationAlertsEnabled) {
        for (const stationKind of ['source', 'destination'] as const) {
          const station =
            stationKind === 'source'
              ? train.fromCode || train.from
              : train.toCode || train.to;
          const stationAlertKey = `train-station:${status.trainId}:${
            status.runDate || train.runDate || 'today'
          }:${stationKind}:${station || ''}`;
          const stationAlert = journeyStationAlert(status, train, stationKind);

          if (stationAlert && !lastRefresh[stationAlertKey]) {
            await saveAlert({
              kind: 'train',
              reference: status.trainId,
              referenceDate: status.runDate || train.runDate,
              title: stationAlert.title,
              body: stationAlert.body,
            });
            await showLocalizedAlertNotification(stationAlert);
            nextRefresh[stationAlertKey] = Date.now();
          }
        }
      }

      if (shouldNotifyDestination) {
        await saveAlert({
          kind: 'train',
          reference: status.trainId,
          referenceDate: status.runDate || train.runDate,
          title: destinationAlert.title,
          body: destinationAlert.body,
        });
        await showLocalizedAlertNotification(destinationAlert);
        nextRefresh[destinationAlertKey] = Date.now();
      }

      if (shouldNotify) {
        await saveAlert({
          kind: 'train',
          reference: status.trainId,
          referenceDate: status.runDate || train.runDate,
          title: eventAlert.title,
          body: eventAlert.body,
          titleKey: eventAlert.titleKey,
          bodyKey: eventAlert.bodyKey,
          bodyParams: eventAlert.bodyParams,
        });
        await showLocalizedAlertNotification(eventAlert);
      }
    } catch {
      // Background refresh must stay quiet when the railway API is unavailable.
    } finally {
      nextRefresh[refreshKey] = Date.now();
    }
  }

  for (const { storageKey, item: pnr } of pnrSearches) {
    const refreshKey = `pnr:${pnr.pnr}`;
    if (!shouldRefresh(lastRefresh, refreshKey, pnrRefreshMs, pnr.savedAt)) {
      continue;
    }

    try {
      const status = await getPnrStatus(pnr.pnr, { forceRefresh: true });
      if (isPastJourneyDate(status.destinationDate || status.journeyDate)) {
        await removeStoredPnrSnapshot(storageKey, pnr.id);
        continue;
      }

      const eventAlert = pnrEventAlert(pnr, status);
      const shouldNotify =
        eventAlert && pnrHasBaseline(pnr) && hasPnrStatusChanged(pnr, status);

      await updateStoredPnrSnapshot(storageKey, pnr.id, {
        pnr: status.pnr,
        trainNo: status.trainNo,
        trainName: status.trainName,
        from: status.from,
        to: status.to,
        fromCode: status.from?.match(/\(([A-Z0-9]+)\)/)?.[1],
        toCode: status.to?.match(/\(([A-Z0-9]+)\)/)?.[1],
        journeyDate: status.destinationDate || status.journeyDate,
        departureTime: status.departureTime,
        travelClass: status.travelClass,
        quota: status.quota,
        platform: status.platform,
        chartPrepared: status.chartPrepared,
        coachPosition: status.coachPosition,
        passengerStatuses: pnrPassengerStatuses(status).slice(0, 6),
      });

      if (shouldNotify) {
        await saveAlert({
          kind: 'pnr',
          reference: status.pnr,
          referenceDate: status.destinationDate || status.journeyDate,
          title: eventAlert.title,
          body: eventAlert.body,
          titleKey: eventAlert.titleKey,
          bodyKey: eventAlert.bodyKey,
          bodyParams: eventAlert.bodyParams,
        });
        await showLocalizedAlertNotification(eventAlert);
      }
    } catch {
      // Background refresh must stay quiet when the railway API is unavailable.
    } finally {
      nextRefresh[refreshKey] = Date.now();
    }
  }

  await AsyncStorage.setItem(
    lastRefreshStorageKey,
    JSON.stringify(nextRefresh),
  );
}
