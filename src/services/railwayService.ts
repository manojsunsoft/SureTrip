import { railwayApiConfig, isRailwayApiUnlimited } from '../config/railwayApi';
import type { ApiField, Train, TrainClass } from '../data/trains';
import {
  getCachedRailwayData,
  railwayCacheKey,
  setCachedRailwayData,
} from './firebaseCacheService';
import {
  getTrainName,
  resolveStationCode,
  resolveTrainCode,
} from './railwayReferenceService';

export type SearchTrainsParams = {
  from: string;
  to: string;
  date: string;
};

export type LiveTrainStatus = {
  trainId: string;
  trainName: string;
  runDate?: string;
  runState?: 'notStarted' | 'running' | 'completed';
  currentStation: string;
  currentStationLat?: number;
  currentStationLng?: number;
  nextStation: string;
  scheduledTime: string;
  expectedTime: string;
  delay: string;
  speed: string;
  nextHaltDistance: string;
  lastUpdated: string;
  route: LiveTrainRouteStop[];
  apiFields?: ApiField[];
};

export type LiveTrainRouteStop = {
  station: string;
  dayDate: string;
  arrives: string;
  departs: string;
  delay: string;
  latitude?: number;
  longitude?: number;
  isCurrent?: boolean;
};

export type PnrPassenger = {
  number: string;
  name: string;
  status: string;
  seat: string;
  bookingStatus?: string;
  currentStatus?: string;
  coach?: string;
  berth?: string;
  warning?: boolean;
};

export type PnrStatus = {
  pnr: string;
  trip: string;
  trainNo?: string;
  trainName?: string;
  from?: string;
  to?: string;
  journeyDate?: string;
  destinationDate?: string;
  departureTime?: string;
  arrivalTime?: string;
  duration?: string;
  travelClass?: string;
  quota?: string;
  boardingPoint?: string;
  reservationUpto?: string;
  chartPrepared?: boolean;
  fare?: string;
  platform?: string;
  coachPosition?: string;
  informationMessage?: string;
  passengers: PnrPassenger[];
  confirmationProbability: number;
  hasConfirmationProbability?: boolean;
  apiFields?: ApiField[];
};

export type SeatAvailability = {
  trainId: string;
  trainName: string;
  route: string;
  fare?: string;
  distance?: string;
  travelClass?: string;
  quota?: string;
  lastUpdated: string;
  rows: {
    classCode: string;
    available: string;
    status: string;
    tone: 'green' | 'yellow' | 'orange' | 'red' | 'blue';
    apiFields?: ApiField[];
  }[];
  apiFields?: ApiField[];
};

export type SeatAvailabilityParams = {
  trainId?: string;
  from?: string;
  to?: string;
  date?: string;
  travelClass?: string;
  quota?: string;
};

export type AlternateAvailabilityParams = SeatAvailabilityParams & {
  dojs?: string;
  availability?: string;
  percentage?: string;
};

export type RailwayReferenceItem = {
  code: string;
  name: string;
};

type DailyUsage = {
  date: string;
  count: number;
};

let dailyUsage: DailyUsage = {
  date: new Date().toISOString().slice(0, 10),
  count: 0,
};

const todayKey = () => new Date().toISOString().slice(0, 10);

const assertCanUseApi = () => {
  if (
    !railwayApiConfig.enabled ||
    !railwayApiConfig.apiKey ||
    !railwayApiConfig.baseUrl
  ) {
    throw new Error(
      'Railway API key is missing. Add SURETRIP_RAPIDAPI_KEY in .env.',
    );
  }

  if (dailyUsage.date !== todayKey()) {
    dailyUsage = { date: todayKey(), count: 0 };
  }

  if (
    !isRailwayApiUnlimited() &&
    dailyUsage.count >= railwayApiConfig.freeDailyLimit
  ) {
    throw new Error('Railway API daily limit reached.');
  }
};

const markApiCall = () => {
  if (!isRailwayApiUnlimited()) {
    dailyUsage = { ...dailyUsage, count: dailyUsage.count + 1 };
  }
};

const apiHeaders = (contentType = 'application/json') => ({
  Accept: 'application/json',
  'Content-Type': contentType,
  'X-RapidAPI-Key': railwayApiConfig.apiKey,
  ...(railwayApiConfig.apiHost
    ? { 'X-RapidAPI-Host': railwayApiConfig.apiHost }
    : {}),
});

const describeApiError = (status: number, body: string) => {
  const details = body.trim();
  const lowerDetails = details.toLowerCase();

  if (status === 401 || status === 403) {
    if (
      lowerDetails.includes('not subscribed') ||
      lowerDetails.includes('not subscribe')
    ) {
      return 'RapidAPI subscription is not active for this IRCTC API. Open the API page and click Subscribe to Test.';
    }

    if (lowerDetails.includes('invalid') || lowerDetails.includes('key')) {
      return 'RapidAPI key is invalid or expired. Rotate the key and update localRapidApiKey.';
    }

    return 'RapidAPI rejected this request. Check that the key is active and this account is subscribed to irctc-api4.';
  }

  return details
    ? `Railway API failed with ${status}: ${details}`
    : `Railway API failed with ${status}`;
};

const parseJsonPayload = (text: string): unknown => {
  const trimmed = text.trim();
  if (!trimmed) {
    return text;
  }

  try {
    return JSON.parse(trimmed);
  } catch {
    // Some IRCTC API responses arrive as two JSON objects joined together.
    // Parse the first complete JSON object so the app can still render data.
    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let index = 0; index < trimmed.length; index += 1) {
      const char = trimmed[index];

      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (char === '\\') {
          escaped = true;
        } else if (char === '"') {
          inString = false;
        }
        continue;
      }

      if (char === '"') {
        inString = true;
      } else if (char === '{' || char === '[') {
        depth += 1;
      } else if (char === '}' || char === ']') {
        depth -= 1;
        if (depth === 0) {
          try {
            return JSON.parse(trimmed.slice(0, index + 1));
          } catch {
            return text;
          }
        }
      }
    }

    return text;
  }
};

const normalizeApiPayload = (value: unknown): unknown =>
  typeof value === 'string' ? parseJsonPayload(value) : value;

const logLiveStatusResponse = (
  trainNo: string,
  runDate: string,
  data: unknown,
) => {
  console.log('[SureTrip] Live train status response', {
    trainNo,
    runDate,
    data,
  });
};

const logSeatAvailabilityApiHit = (
  params: Required<Pick<
    SeatAvailabilityParams,
    'trainId' | 'from' | 'to' | 'date' | 'travelClass' | 'quota'
  >>,
) => {
  console.log('[SureTrip] Seat availability API hit', {
    endpoint: endpoint('fetchAvailabilityByDate'),
    ...params,
  });
};

const logSeatAvailabilityApiResponse = (data: unknown) => {
  console.log('[SureTrip] Seat availability API response', data);
};

async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST';
    params?: Record<string, string>;
    body?: Record<string, string>;
  } = {},
) {
  assertCanUseApi();

  const url = new URL(path, railwayApiConfig.baseUrl);
  Object.entries(options.params ?? {}).forEach(([key, value]) =>
    url.searchParams.set(key, value),
  );
  const method = options.method ?? 'GET';

  markApiCall();
  const response = await fetch(url.toString(), {
    method,
    headers: apiHeaders(
      method === 'POST'
        ? 'application/x-www-form-urlencoded'
        : 'application/json',
    ),
    body:
      method === 'POST'
        ? new URLSearchParams(options.body ?? {}).toString()
        : undefined,
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(describeApiError(response.status, text));
  }

  if (!text.trim()) {
    throw new Error('Railway API returned an empty response.');
  }

  return parseJsonPayload(text) as T;
}

async function cacheFirstRequest<T>(
  cacheKey: string,
  ttlMs: number,
  request: () => Promise<T>,
  options: { forceRefresh?: boolean } = {},
) {
  const cached = options.forceRefresh
    ? undefined
    : await getCachedRailwayData<T>(cacheKey);

  if (cached !== undefined) {
    return cached;
  }

  const data = await request();
  await setCachedRailwayData(cacheKey, data, ttlMs);

  return data;
}

const endpoint = (key: keyof typeof railwayApiConfig.endpoints) =>
  railwayApiConfig.endpoints[key];

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

const normalizeKey = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]/g, '');

const formatFieldLabel = (key: string) =>
  key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, value => value.toUpperCase());

const stringifyFieldValue = (value: unknown) => {
  if (value === null || value === undefined) {
    return '';
  }

  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return String(value).trim();
  }

  if (Array.isArray(value)) {
    if (
      value.every(item => ['string', 'number', 'boolean'].includes(typeof item))
    ) {
      return value.join(', ');
    }

    return value.length
      ? `${value.length} item${value.length === 1 ? '' : 's'}`
      : '';
  }

  const record = asRecord(value);
  if (record) {
    return Object.keys(record).length
      ? `${Object.keys(record).length} field${
          Object.keys(record).length === 1 ? '' : 's'
        }`
      : '';
  }

  return '';
};

const apiFieldsFromRecord = (
  value: unknown,
  excludeKeys: string[] = [],
): ApiField[] => {
  const record = asRecord(value);
  if (!record) {
    return [];
  }

  const excluded = new Set(excludeKeys.map(normalizeKey));
  const fields: ApiField[] = [];

  const collect = (source: Record<string, unknown>, prefix = '', depth = 0) => {
    Object.entries(source).forEach(([key, item]) => {
      if (!prefix && excluded.has(normalizeKey(key))) {
        return;
      }

      const label = prefix
        ? `${prefix} ${formatFieldLabel(key)}`
        : formatFieldLabel(key);
      const itemRecord = asRecord(item);

      if (itemRecord && depth < 2) {
        collect(itemRecord, label, depth + 1);
        return;
      }

      const field = {
        label,
        value: stringifyFieldValue(item),
      };

      if (field.value.length > 0) {
        fields.push(field);
      }
    });
  };

  collect(record);
  return fields;
};

const readString = (value: unknown, keys: string[]) => {
  const record = asRecord(value);
  if (!record) {
    return '';
  }

  const normalizedKeys = keys.map(normalizeKey);
  const match = Object.entries(record).find(
    ([key, item]) =>
      normalizedKeys.includes(normalizeKey(key)) &&
      item !== null &&
      item !== undefined &&
      String(item).trim().length > 0,
  );

  return match ? String(match[1]).trim() : '';
};

const readExactString = (value: unknown, keys: string[]) => {
  const record = asRecord(value);
  if (!record) {
    return '';
  }

  for (const key of keys) {
    const item = record[key];
    if (item !== null && item !== undefined && String(item).trim().length > 0) {
      return String(item).trim();
    }
  }

  return '';
};

const readNumber = (value: unknown, keys: string[]) => {
  const raw = readString(value, keys);
  if (!raw) {
    return undefined;
  }

  const parsed = Number(raw.replace(/[^\d.-]/g, ''));
  return Number.isFinite(parsed) ? parsed : undefined;
};

const findFirstRecord = (
  value: unknown,
): Record<string, unknown> | undefined => {
  const record = asRecord(value);
  if (!record) {
    return undefined;
  }

  const nestedData = record.data ?? record.result ?? record.response;
  return asRecord(nestedData) ?? record;
};

const findSeatAvailabilityRecord = (
  value: unknown,
): Record<string, unknown> | undefined => {
  const root = asRecord(value);
  const availability = asRecord(root?.availability);
  const availabilityData = asRecord(availability?.data);

  return availabilityData ?? findFirstRecord(value);
};

const findObjectArray = (
  value: unknown,
  visited = new Set<unknown>(),
): Record<string, unknown>[] => {
  if (Array.isArray(value)) {
    return value.filter(asRecord) as Record<string, unknown>[];
  }

  const record = asRecord(value);
  if (!record || visited.has(record)) {
    return [];
  }
  visited.add(record);

  const preferredKeys = [
    'trainList',
    'nearbyTrains',
    'trains',
    'train',
    'data',
    'result',
    'results',
    'route',
    'stations',
    'availability',
    'avlDayList',
    'passengers',
  ];

  for (const key of preferredKeys) {
    const nested = record[key];
    if (Array.isArray(nested)) {
      const records = nested.filter(asRecord) as Record<string, unknown>[];
      if (records.length) {
        return records;
      }
    }

    const nestedRecords = findObjectArray(nested, visited);
    if (nestedRecords.length) {
      return nestedRecords;
    }
  }

  for (const item of Object.values(record)) {
    if (Array.isArray(item)) {
      const records = item.filter(asRecord) as Record<string, unknown>[];
      if (records.length) {
        return records;
      }
    }

    const nestedRecords = findObjectArray(item, visited);
    if (nestedRecords.length) {
      return nestedRecords;
    }
  }

  return [];
};

const formatDuration = (value: string) => {
  const minutes = Number(value);
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return value;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
};

const formatUpdatedAgo = (value: string) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  const minutes = Math.max(
    1,
    Math.round((Date.now() - parsed.getTime()) / 60000),
  );
  if (minutes < 60) {
    return `${minutes} min${minutes === 1 ? '' : 's'} ago`;
  }

  const hours = Math.round(minutes / 60);
  return `${hours} hr${hours === 1 ? '' : 's'} ago`;
};

const formatApiDate = (value: string) => {
  if (/^\d{2}-\d{2}-\d{4}$/.test(value)) {
    return value;
  }

  const parsed = new Date(value.replace(',', ''));
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleDateString('en-GB').replace(/\//g, '-');
};

const parseApiDateStart = (value: string) => {
  const apiDate = formatApiDate(value);
  const match = apiDate.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (!match) {
    return undefined;
  }

  const parsed = new Date(
    Number(match[3]),
    Number(match[2]) - 1,
    Number(match[1]),
  );
  parsed.setHours(0, 0, 0, 0);

  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
};

const formatRouteDateLabel = (value: Date) =>
  `${String(value.getDate()).padStart(2, '0')}-${value.toLocaleString('en-US', {
    month: 'short',
  })}`;

const dayOffsetFromToday = (value: string) => {
  const parsed = parseApiDateStart(value);
  if (!parsed) {
    return 0;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return Math.round(
    (parsed.getTime() - today.getTime()) / (24 * 60 * 60 * 1000),
  );
};

const normalizeWhitespace = (value: string) =>
  value.replace(/\s+/g, ' ').trim();

const readRecordDatePart = (record: Record<string, unknown>) =>
  normalizeWhitespace(
    readString(record, ['day_date', 'dayDate', 'date']) ||
      [
        readString(record, ['arrives', 'arrival']),
        readString(record, ['departs', 'departure']),
      ].find(value => /\b\d{1,2}-[A-Za-z]{3}\b/.test(value)) ||
      '',
  );

const readRecordTimePart = (record: Record<string, unknown>) =>
  normalizeWhitespace(
    [
      readString(record, ['arrives', 'arrival']),
      readString(record, ['departs', 'departure']),
    ].find(value => /^\d{1,2}:\d{2}$/.test(value.trim())) || '',
  );

const routeStopTimePart = (stop: LiveTrainRouteStop) => {
  const time = [stop.departs, stop.arrives].find(value =>
    /^\d{1,2}:\d{2}$/.test(value.trim()),
  );

  return time ?? '';
};

const parseDayMonth = (value: string, year: number) => {
  const dateMatch = value.match(/(\d{1,2})-([A-Za-z]{3})/);
  if (!dateMatch) {
    return undefined;
  }

  const monthIndex = [
    'jan',
    'feb',
    'mar',
    'apr',
    'may',
    'jun',
    'jul',
    'aug',
    'sep',
    'oct',
    'nov',
    'dec',
  ].indexOf(dateMatch[2].toLowerCase());

  if (monthIndex < 0) {
    return undefined;
  }

  const parsed = new Date(year, monthIndex, Number(dateMatch[1]));
  parsed.setHours(0, 0, 0, 0);

  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
};

const routeTimelineForRunDate = (
  route: LiveTrainRouteStop[],
  runDate: string,
) => {
  const runStart = parseApiDateStart(runDate);
  if (!runStart || !route.length) {
    return [];
  }

  const firstDayDate =
    parseDayMonth(route[0]?.dayDate || '', runStart.getFullYear()) ?? runStart;
  let inferredDayOffset = 0;
  let previousMinutes: number | undefined;

  return route.map(stop => {
    const timeMatch = routeStopTimePart(stop).match(/^(\d{1,2}):(\d{2})$/);
    const minutes = timeMatch
      ? Number(timeMatch[1]) * 60 + Number(timeMatch[2])
      : previousMinutes;

    if (
      minutes !== undefined &&
      previousMinutes !== undefined &&
      minutes < previousMinutes &&
      !stop.dayDate
    ) {
      inferredDayOffset += 1;
    }

    const stopDay = parseDayMonth(stop.dayDate, runStart.getFullYear());
    let dayOffset = inferredDayOffset;

    if (stopDay) {
      dayOffset = Math.round(
        (stopDay.getTime() - firstDayDate.getTime()) / (24 * 60 * 60 * 1000),
      );

      if (dayOffset < -180) {
        dayOffset += 365;
      }
    }

    const date = new Date(runStart);
    date.setDate(runStart.getDate() + dayOffset);
    date.setHours(
      minutes !== undefined ? Math.floor(minutes / 60) : 0,
      minutes !== undefined ? minutes % 60 : 0,
      0,
      0,
    );
    previousMinutes = minutes;

    return Number.isNaN(date.getTime()) ? undefined : date;
  });
};

const parseRunningStatusTime = (record: Record<string, unknown>) => {
  const dayDate = readRecordDatePart(record);
  const time = readRecordTimePart(record);
  const dateMatch = dayDate.match(/(\d{1,2})-([A-Za-z]{3})/);
  const timeMatch = time.match(/^(\d{1,2}):(\d{2})$/);

  if (!dateMatch || !timeMatch) {
    return undefined;
  }

  const monthIndex = [
    'jan',
    'feb',
    'mar',
    'apr',
    'may',
    'jun',
    'jul',
    'aug',
    'sep',
    'oct',
    'nov',
    'dec',
  ].indexOf(dateMatch[2].toLowerCase());

  if (monthIndex < 0) {
    return undefined;
  }

  const now = new Date();
  const parsed = new Date(
    now.getFullYear(),
    monthIndex,
    Number(dateMatch[1]),
    Number(timeMatch[1]),
    Number(timeMatch[2]),
  );

  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
};

const normalizeRunningStatusRoute = (data: unknown): LiveTrainRouteStop[] => {
  const root = asRecord(data);
  const rows =
    (Array.isArray(root?.running_status) && root?.running_status) ||
    (Array.isArray(root?.runningStatus) && root?.runningStatus) ||
    findObjectArray(root?.running_status ?? root?.runningStatus ?? data);

  return rows
    .filter(asRecord)
    .map(item => ({
      station:
        normalizeWhitespace(
          readString(item, ['station', 'station_name', 'stationName', 'name']),
        ) || '--',
      dayDate: readRecordDatePart(item),
      arrives:
        normalizeWhitespace(
          readString(item, ['arrives', 'arrival', 'sta', 'actual_arrival']),
        ) || '--',
      departs:
        normalizeWhitespace(
          readString(item, ['departs', 'departure', 'std', 'actual_departure']),
        ) || '--',
      delay:
        normalizeWhitespace(
          readString(item, ['delay', 'late_by', 'lateBy', 'status']),
        ) || '--',
      latitude: readNumber(item, [
        'lat',
        'latitude',
        'station_lat',
        'stationLat',
      ]),
      longitude: readNumber(item, [
        'lng',
        'lon',
        'long',
        'longitude',
        'station_lng',
        'stationLng',
        'station_long',
      ]),
    }))
    .filter(item => item.station !== '--');
};

const pickCurrentRouteIndex = (
  route: LiveTrainRouteStop[],
  runDate: string,
) => {
  if (!route.length) {
    return -1;
  }

  const timeline = routeTimelineForRunDate(route, runDate);
  const firstTime = timeline.find(Boolean);
  const lastTime = [...timeline].reverse().find(Boolean);
  const now = Date.now();

  if (firstTime && now < firstTime.getTime()) {
    return 0;
  }

  if (lastTime && now > lastTime.getTime()) {
    return route.length - 1;
  }

  const times = timeline.length
    ? timeline
    : route.map(item =>
        parseRunningStatusTime({
          day_date: item.dayDate,
          arrives: item.arrives,
          departs: item.departs,
        }),
      );
  let currentIndex =
    times.findIndex(item => item !== undefined && item.getTime() > now) - 1;

  if (currentIndex < -1) {
    currentIndex = route.length - 1;
  }

  if (currentIndex === -1) {
    return 0;
  }

  return Math.min(currentIndex, route.length - 1);
};

const parseChancePercentage = (...values: (number | string | undefined)[]) => {
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }

    const match = String(value ?? '').match(/(\d+(?:\.\d+)?)\s*%/);
    if (match) {
      return Number(match[1]);
    }
  }

  return undefined;
};

const toTone = (
  value: string,
  prediction?: string,
  predictionPercentage?: number,
): 'green' | 'yellow' | 'orange' | 'red' | 'blue' => {
  const text = value.toLowerCase();
  const predictionText = prediction?.toLowerCase() ?? '';
  const combined = `${text} ${predictionText}`;

  if (combined.includes('departed') || combined.includes('train left')) {
    return 'blue';
  }
  if (
    text.includes('not available') ||
    text.includes('no room') ||
    text.includes('regret')
  ) {
    return 'red';
  }
  if (
    text.startsWith('available') ||
    text.includes('curr_avl') ||
    text.includes('current_avl') ||
    /\bavl\s*\d*/.test(text) ||
    predictionText === 'available'
  ) {
    return 'green';
  }
  if (text.includes('rac')) {
    return 'yellow';
  }
  if (combined.includes('wl') || combined.includes('wait')) {
    const chance = parseChancePercentage(
      predictionPercentage,
      prediction,
      value,
    );
    return chance !== undefined && chance >= 50 ? 'orange' : 'red';
  }

  return 'red';
};

const normalizeTrain = (item: unknown): Train | undefined => {
  const record = asRecord(item);
  const trainId = readString(item, [
    'train_no',
    'trainNo',
    'train_number',
    'trainNumber',
    'number',
    'id',
  ]);
  const trainName =
    readString(item, ['train_name', 'trainName', 'name']) ||
    getTrainName(trainId);

  if (!trainId || !trainName) {
    return undefined;
  }

  const from = readString(item, [
    'source',
    'from',
    'source_station',
    'sourceStationName',
    'fromStnCode',
    'fromStnName',
  ]);
  const to = readString(item, [
    'destination',
    'to',
    'destination_station',
    'destinationStationName',
    'toStnCode',
    'toStnName',
  ]);
  const duration = readString(item, ['duration', 'travel_time', 'travelTime']);
  const buildClasses = (
    cache: unknown,
    fallbackQuota: string,
  ): TrainClass[] => {
    const cacheRecord = asRecord(cache);
    if (!cacheRecord) {
      return [];
    }

    return Object.entries(cacheRecord).map(([classCode, availability]) => {
      const availabilityId = readString(availability, ['availabilityId']);
      const rawQuota = readString(availability, ['quota']) || fallbackQuota;
      const isTatkal =
        rawQuota.trim().toUpperCase() === 'TQ' ||
        classCode.toUpperCase().endsWith('_TQ') ||
        availabilityId.toUpperCase().endsWith('-TQ');
      const quota = isTatkal ? 'TQ' : rawQuota;
      const displayName =
        readString(availability, ['availabilityDisplayName']) ||
        readString(availability, ['availability']) ||
        '--';
      const prediction = readString(availability, [
        'predictionDisplayName',
        'prediction',
      ]);
      const fare = readString(availability, ['fare']);
      const cacheTime = readString(availability, ['cacheTime']);
      const predictionPercentage = Number(
        readString(availability, ['predictionPercentage']),
      );
      const tone = toTone(displayName, prediction, predictionPercentage);
      const baseClassLabel = classCode.replace(/_TQ$/i, '');

      return {
        label: formatAvailabilityClassLabel(baseClassLabel, quota),
        status: displayName,
        tone,
        quota,
        isTatkal,
        fare,
        prediction,
        updatedAgo: cacheTime ? formatUpdatedAgo(cacheTime) : '',
      };
    });
  };
  const classes = [
    ...buildClasses(asRecord(item)?.availabilityCache, 'GN'),
    ...buildClasses(asRecord(item)?.availabilityCacheTatkal, 'TQ'),
  ];
  const allowedQuotas = Array.isArray(record?.allowedQuotas)
    ? record.allowedQuotas.map(value => String(value).trim().toUpperCase())
    : [];
  const sortedClasses = Array.isArray(record?.avlClassesSorted)
    ? record.avlClassesSorted.map(value => String(value).trim().toUpperCase())
    : [];
  const hasTatkal =
    allowedQuotas.includes('TQ') ||
    sortedClasses.some(value => value.endsWith('_TQ')) ||
    Boolean(asRecord(record?.availabilityCacheTatkal)) ||
    classes.some(classItem => classItem.isTatkal);

  return {
    id: trainId,
    name: trainName,
    from,
    to,
    fromCityName:
      readString(item, [
        'fromCityName',
        'sourceCityName',
        'fromStnName',
        'sourceStationName',
      ]) || from,
    toCityName:
      readString(item, [
        'toCityName',
        'destinationCityName',
        'toStnName',
        'destinationStationName',
      ]) || to,
    runningDays: readString(item, ['runningDays', 'running_days']),
    hasTatkal,
    depart:
      readString(item, [
        'departure',
        'depart',
        'departure_time',
        'departureTime',
        'std',
      ]) || '--:--',
    arrive:
      readString(item, [
        'arrival',
        'arrive',
        'arrival_time',
        'arrivalTime',
        'sta',
      ]) || '--:--',
    duration: duration ? formatDuration(duration) : '--',
    distance:
      readString(item, [
        'distance',
        'distance_from_source',
        'distanceFromSource',
      ]) || '--',
    classes,
    stops: [],
    apiFields: apiFieldsFromRecord(item),
  };
};

const normalizeStops = (value: unknown): Train['stops'] => {
  return findObjectArray(value)
    .map(item => {
      const station = readString(item, [
        'station_name',
        'stationName',
        'station',
        'name',
        'stnName',
      ]);
      const code = readString(item, [
        'station_code',
        'stationCode',
        'code',
        'stnCode',
      ]);
      const depart = readString(item, [
        'departure',
        'depart',
        'departure_time',
        'departureTime',
        'std',
        'departTime',
      ]);
      const arrive = readString(item, [
        'arrival',
        'arrive',
        'arrival_time',
        'arrivalTime',
        'sta',
        'arrivalTime',
        'arriveTime',
      ]);
      const day = readString(item, [
        'day',
        'day_count',
        'dayCount',
        'routeNumber',
        'stationIndex',
      ]);

      if (!station && !code) {
        return undefined;
      }

      return {
        station: station || code,
        code: code || station.slice(0, 5).toUpperCase(),
        day: day ? `Day ${day}` : '',
        arrive,
        depart: depart || arrive || '--:--',
        halt: readString(item, ['halt', 'halt_time', 'haltTime']),
      };
    })
    .filter(Boolean) as Train['stops'];
};

const parseAvailabilityId = (value: string) => {
  const parts = value.split('-').map(part => part.trim()).filter(Boolean);
  if (parts.length < 2) {
    return {};
  }

  return {
    classCode: parts[parts.length - 2],
    quota: parts[parts.length - 1],
  };
};

const formatAvailabilityClassLabel = (classCode: string, quota: string) => {
  const normalizedClass = classCode.trim().toUpperCase();
  const normalizedQuota = quota.trim().toUpperCase();

  if (!normalizedClass) {
    return normalizedQuota;
  }

  if (!normalizedQuota || normalizedQuota === 'GN') {
    return normalizedClass;
  }

  if (normalizedQuota === 'TQ') {
    return `${normalizedClass} Tatkal`;
  }

  if (normalizedQuota === 'PT') {
    return `${normalizedClass} Premium Tatkal`;
  }

  return `${normalizedClass} ${normalizedQuota}`;
};

const normalizeAvailabilityRows = (
  value: unknown,
): SeatAvailability['rows'] => {
  const rows = findObjectArray(value)
    .map(item => {
      const explicitAvailabilityDate = readString(item, [
        'availablityDate',
        'availabilityDate',
      ]);
      const genericDate = readString(item, ['date']);
      const availabilityId = readString(item, ['availabilityId']);
      const availabilityIdMeta = parseAvailabilityId(availabilityId);
      const prediction = readString(item, [
        'predictionDisplayName',
        'prediction',
      ]);
      const classCode =
        readString(item, [
          'class',
          'classCode',
          'class_code',
          'bookingClass',
          'booking_class',
          'travelClass',
          'travel_class',
        ]) || availabilityIdMeta.classCode || '';
      const availabilityDate =
        explicitAvailabilityDate || (!classCode ? genericDate : '');
      const quota =
        readString(item, [
          'quota',
          'reservationQuota',
          'reservation_quota',
          'bookingQuota',
          'booking_quota',
        ]) || availabilityIdMeta.quota || '';
      const available = readString(item, [
        'availabilityDisplayName',
        'availability_display_name',
        'available',
        'availablity',
        'availability',
        'availablityStatus',
        'availabilityStatus',
        'availability_status',
        'current_status',
        'currentStatus',
        'seatAvailability',
        'seat_availability',
        'status',
      ]);

      if (!classCode && !available) {
        return undefined;
      }

      return {
        classCode:
          availabilityDate ||
          formatAvailabilityClassLabel(classCode, quota) ||
          '--',
        available: available || '--',
        status:
          prediction ||
          readString(item, [
            'status',
            'availabilityDisplayName',
            'availability_display_name',
            'availability',
            'availablityStatus',
            'availabilityStatus',
            'current_status',
            'currentStatus',
          ]) ||
          available ||
          '--',
        tone: toTone(available, prediction),
        apiFields: apiFieldsFromRecord(item),
      };
    })
    .filter(Boolean) as SeatAvailability['rows'];

  if (rows.length) {
    return rows;
  }

  const record = findFirstRecord(value);
  const availability = readString(record, [
    'available',
    'availablity',
    'availability',
    'availablityStatus',
    'availabilityStatus',
    'availabilityDisplayName',
    'availability_display_name',
    'availability_status',
    'current_status',
    'currentStatus',
    'seatAvailability',
    'seat_availability',
    'status',
  ]);
  const classCode = readString(record, [
    'class',
    'classCode',
    'class_code',
    'bookingClass',
    'booking_class',
    'travelClass',
    'travel_class',
  ]);
  const availabilityId = readString(record, ['availabilityId']);
  const availabilityIdMeta = parseAvailabilityId(availabilityId);
  const quota =
    readString(record, [
      'quota',
      'reservationQuota',
      'reservation_quota',
      'bookingQuota',
      'booking_quota',
    ]) || availabilityIdMeta.quota || '';

  return availability || classCode || availabilityIdMeta.classCode
    ? [
        {
          classCode:
            formatAvailabilityClassLabel(
              classCode || availabilityIdMeta.classCode || '',
              quota,
            ) || '--',
          available: availability || '--',
          status: availability || '--',
          tone: toTone(
            availability,
            readString(record, ['predictionDisplayName', 'prediction']),
          ),
          apiFields: apiFieldsFromRecord(record),
        },
      ]
    : [];
};

const normalizeReferenceItems = (value: unknown): RailwayReferenceItem[] =>
  findObjectArray(value)
    .map(item => {
      const code = readString(item, [
        'code',
        'station_code',
        'stationCode',
        'train_no',
        'trainNo',
        'train_number',
        'number',
      ]);
      const name = readString(item, [
        'name',
        'station_name',
        'stationName',
        'train_name',
        'trainName',
      ]);

      return code && name ? { code, name } : undefined;
    })
    .filter(Boolean) as RailwayReferenceItem[];

export async function searchTrains(params: SearchTrainsParams) {
  const source = resolveStationCode(params.from);
  const destination = resolveStationCode(params.to);
  const date = params.date.trim();

  if (!source || !destination || !date) {
    throw new Error('From, to, and date are required for train search.');
  }

  const apiDate = formatApiDate(date);
  const data = await cacheFirstRequest(
    railwayCacheKey('trainSearch', source, destination, apiDate),
    railwayApiConfig.cacheTtlMs.trainSearch,
    () =>
      apiRequest<unknown>(endpoint('searchTrains'), {
        method: 'POST',
        body: {
          source,
          destination,
          date: apiDate,
        },
      }),
  );

  return findObjectArray(data).map(normalizeTrain).filter(Boolean) as Train[];
}

export async function getTrainDetails(trainId?: string) {
  const trainNo = resolveTrainCode(trainId);
  if (!trainNo) {
    throw new Error('Train number or train name is required.');
  }

  const data = await cacheFirstRequest(
    railwayCacheKey('trainSchedule', trainNo),
    railwayApiConfig.cacheTtlMs.trainSchedule,
    () =>
      apiRequest<unknown>(endpoint('trainSchedule'), {
        method: 'POST',
        body: { train_no: trainNo },
      }),
  );
  const record = findFirstRecord(data);
  const train = normalizeTrain(record) ?? {
    id: trainNo,
    name:
      readString(record, ['train_name', 'trainName', 'name']) ||
      getTrainName(trainNo),
    from: readString(record, ['source', 'from']),
    to: readString(record, ['destination', 'to']),
    depart: readString(record, ['departure', 'depart', 'std']) || '--:--',
    arrive: readString(record, ['arrival', 'arrive', 'sta']) || '--:--',
    duration: readString(record, ['duration']) || '--',
    distance: readString(record, ['distance']) || '--',
    classes: [],
    stops: [],
    runningDays: readString(record, ['runningDays', 'running_days']),
    apiFields: apiFieldsFromRecord(record),
  };

  return {
    ...train,
    stops: normalizeStops(data),
    apiFields: train.apiFields?.length
      ? train.apiFields
      : apiFieldsFromRecord(record),
  };
}

export async function getLiveTrainStatus(
  trainId?: string,
  options: { forceRefresh?: boolean; date?: string } = {},
) {
  const trainNo = resolveTrainCode(trainId);
  if (!trainNo) {
    throw new Error('Train number or train name is required.');
  }

  const runDate = options.date
    ? formatApiDate(options.date)
    : formatApiDate(new Date().toISOString());
  const data = await cacheFirstRequest(
    railwayCacheKey('liveStatus', trainNo, runDate),
    railwayApiConfig.cacheTtlMs.liveStatus,
    () =>
      apiRequest<unknown>(endpoint('liveStatus'), {
        method: 'POST',
        body: {
          train_no: trainNo,
          date: runDate,
          journey_date: runDate,
          doj: runDate,
        },
      }),
    { forceRefresh: options.forceRefresh },
  );
  logLiveStatusResponse(trainNo, runDate, data);
  const record = findFirstRecord(data);
  const route = normalizeRunningStatusRoute(data);
  const routeTimeline = routeTimelineForRunDate(route, runDate);
  const firstRouteTime = routeTimeline.find(Boolean);
  const lastRouteTime = [...routeTimeline].reverse().find(Boolean);
  const now = Date.now();
  const fallbackRunDateOffset = dayOffsetFromToday(runDate);
  const runState: LiveTrainStatus['runState'] =
    firstRouteTime && now < firstRouteTime.getTime()
      ? 'notStarted'
      : lastRouteTime && now > lastRouteTime.getTime()
      ? 'completed'
      : !firstRouteTime && fallbackRunDateOffset > 0
      ? 'notStarted'
      : !lastRouteTime && fallbackRunDateOffset < 0
      ? 'completed'
      : 'running';
  const currentRouteIndex = pickCurrentRouteIndex(route, runDate);
  const routeWithCurrent = route.map((item, index) => ({
    ...item,
    dayDate: routeTimeline[index]
      ? formatRouteDateLabel(routeTimeline[index] as Date)
      : item.dayDate,
    isCurrent: index === currentRouteIndex,
  }));
  const currentRouteStop =
    currentRouteIndex >= 0 ? routeWithCurrent[currentRouteIndex] : undefined;
  const nextRouteStop =
    currentRouteIndex >= 0
      ? routeWithCurrent[currentRouteIndex + 1]
      : undefined;
  const currentStation =
    currentRouteStop?.station ||
    (runState === 'notStarted'
      ? readString(record, ['source', 'from', 'from_station', 'fromStation'])
      : '') ||
    (runState === 'completed'
      ? readString(record, ['destination', 'to', 'to_station', 'toStation'])
      : '') ||
    readString(record, [
      'current_station',
      'currentStation',
      'station',
      'last_station',
      'lastStation',
    ]);

  if (!record || (!currentStation && !routeWithCurrent.length)) {
    throw new Error(
      'Live train status is not available right now. Please try Yesterday, Today, or Tomorrow run day, or verify the train number.',
    );
  }

  return {
    trainId:
      readString(record, ['train_no', 'trainNo', 'train_number']) || trainNo,
    trainName:
      readString(record, ['train_name', 'trainName']) || getTrainName(trainNo),
    runDate,
    runState,
    currentStation: currentStation || '--',
    currentStationLat:
      currentRouteStop?.latitude ??
      readNumber(record, ['lat', 'latitude', 'station_lat', 'stationLat']),
    currentStationLng:
      currentRouteStop?.longitude ??
      readNumber(record, [
        'lng',
        'lon',
        'long',
        'longitude',
        'station_lng',
        'stationLng',
        'station_long',
      ]),
    nextStation:
      runState === 'completed'
        ? '--'
        : nextRouteStop?.station ||
          readString(record, ['next_station', 'nextStation']) ||
          '--',
    scheduledTime:
      currentRouteStop?.departs !== '--'
        ? currentRouteStop?.departs || '--:--'
        : currentRouteStop?.arrives ||
          readString(record, [
            'scheduled_time',
            'scheduledTime',
            'std',
            'schedule',
          ]) ||
          '--:--',
    expectedTime:
      currentRouteStop?.arrives !== '--'
        ? currentRouteStop?.arrives || '--:--'
        : readString(record, [
            'expected_time',
            'expectedTime',
            'eta',
            'actual_time',
          ]) || '--:--',
    delay:
      runState === 'notStarted'
        ? 'Not started yet'
        : runState === 'completed'
        ? 'Journey completed'
        : currentRouteStop?.delay ||
          readString(record, ['delay', 'late_by', 'lateBy']) ||
          '--',
    speed:
      runState === 'running' ? readString(record, ['speed']) || '--' : '--',
    nextHaltDistance:
      nextRouteStop?.dayDate ||
      readString(record, [
        'next_halt_distance',
        'nextHaltDistance',
        'distance',
      ]) ||
      '--',
    lastUpdated:
      readString(record, ['last_updated', 'lastUpdated', 'updated_at']) ||
      'Just now',
    route: routeWithCurrent,
    apiFields: apiFieldsFromRecord(record, ['running_status', 'runningStatus']),
  };
}

export async function getPnrStatus(
  pnr: string,
  options: { forceRefresh?: boolean } = {},
) {
  const pnrNumber = pnr.trim();
  if (!pnrNumber) {
    throw new Error('PNR number is required.');
  }

  const data = await cacheFirstRequest(
    railwayCacheKey('pnrStatus', pnrNumber),
    railwayApiConfig.cacheTtlMs.pnrStatus,
    () =>
      apiRequest<unknown>(endpoint('pnrStatus'), {
        method: 'POST',
        body: { pnr: pnrNumber },
      }),
    { forceRefresh: options.forceRefresh },
  );
  const rootRecord = findFirstRecord(data);
  const record = asRecord(rootRecord?.pnrResponse) ?? rootRecord;
  const passengerRows = findObjectArray(
    record?.passengerStatus ??
      record?.passengers ??
      record?.passenger ??
      record,
  );
  const passengers = passengerRows.map((passenger, index) => {
    const bookingStatus = readExactString(passenger, [
      'bookingStatus',
      'booking_status',
      'bookingStatusNew',
    ]);
    const currentStatus = readExactString(passenger, [
      'currentStatus',
      'current_status',
      'currentStatusNew',
      'status',
    ]);
    const status = currentStatus || bookingStatus;
    const coach = readString(passenger, [
      'coach',
      'currentCoachId',
      'bookingCoachId',
    ]);
    const berth = readString(passenger, [
      'berth',
      'currentBerthNo',
      'bookingBerthNo',
    ]);
    const isWaitlisted = /\b(?:TQWL|GNWL|PQWL|RLWL|WL|WAIT)\b/i.test(status);
    const seat =
      !isWaitlisted && (coach || berth)
        ? [coach, berth].filter(Boolean).join(' ')
        : '';

    return {
      number:
        readString(passenger, ['number', 'serial', 'passenger_no']) ||
        String(index + 1),
      name: readString(passenger, ['name']) || `Passenger ${index + 1}`,
      status: status || '--',
      seat,
      bookingStatus,
      currentStatus: currentStatus || status,
      coach,
      berth,
      warning: toTone(status) !== 'green',
    };
  });

  if (!record || !passengers.length) {
    throw new Error('PNR status is unavailable.');
  }

  const source =
    readString(record, [
      'sourceName',
      'source',
      'from',
      'boarding_station',
      'boardingStation',
    ]) || readString(record, ['from']);
  const destination =
    readString(record, [
      'destinationName',
      'destination',
      'to',
      'reservation_upto',
      'reservationUpto',
    ]) || readString(record, ['to']);
  const date = readString(record, [
    'doj',
    'sourceDoj',
    'date',
    'journey_date',
    'journeyDate',
  ]);
  const destinationDate = readString(record, ['destinationDoj']);
  const probability = Number(
    readString(record, [
      'confirmation_probability',
      'probability',
      'confirm_probability',
      'predictionPercentage',
    ]),
  );
  const hasConfirmationProbability =
    Number.isFinite(probability) && probability > 0;
  const bookingFare = readString(record, ['ticketFare', 'bookingFare', 'fare']);

  return {
    pnr: readString(record, ['pnr', 'pnr_number', 'pnrNumber']) || pnrNumber,
    trip: `${source || '--'} -> ${destination || '--'}${
      date ? ` · ${date}` : ''
    }`,
    trainNo: readString(record, ['trainNo', 'train_no', 'train_number']),
    trainName: readString(record, ['trainName', 'train_name']),
    from: `${source || readString(record, ['from']) || '--'} (${
      readString(record, ['from']) || '--'
    })`,
    to: `${destination || readString(record, ['to']) || '--'} (${
      readString(record, ['to']) || '--'
    })`,
    journeyDate: date,
    destinationDate,
    departureTime: readString(record, ['departureTime', 'departure_time']),
    arrivalTime: readString(record, ['arrivalTime', 'arrival_time']),
    duration: readString(record, ['duration']),
    travelClass: readString(record, ['class', 'travelClass']),
    quota: readString(record, ['quota']),
    boardingPoint:
      readString(record, ['boardingStationName', 'boarding_station_name']) ||
      readString(record, ['boardingPoint', 'boarding_station']),
    reservationUpto:
      readString(record, ['reservationUptoName', 'reservation_upto_name']) ||
      readString(record, ['reservationUpto', 'reservation_upto']),
    chartPrepared: readString(record, ['chartPrepared']) === 'true',
    fare: bookingFare ? `₹ ${bookingFare}` : undefined,
    platform: readString(record, ['expectedPlatformNo', 'platform']),
    coachPosition: readString(record, ['coachPosition']),
    informationMessage: readString(record, ['informationMessage', 'message']),
    passengers,
    confirmationProbability: hasConfirmationProbability ? probability : 0,
    hasConfirmationProbability,
    apiFields: apiFieldsFromRecord(record, [
      'passengerStatus',
      'ads',
      'websiteAds',
      'websiteEvents',
    ]),
  };
}

export async function getStationsList() {
  const data = await cacheFirstRequest(
    railwayCacheKey('stationsList'),
    railwayApiConfig.cacheTtlMs.referenceData,
    () => apiRequest<unknown>(endpoint('stations'), { method: 'GET' }),
  );

  return normalizeReferenceItems(data);
}

export async function getTrainsList() {
  const data = await cacheFirstRequest(
    railwayCacheKey('trainsList'),
    railwayApiConfig.cacheTtlMs.referenceData,
    () => apiRequest<unknown>(endpoint('trains'), { method: 'GET' }),
  );

  return normalizeReferenceItems(data);
}

export async function fetchSeatAvailabilityByDate(
  params: SeatAvailabilityParams,
  options: { forceRefresh?: boolean } = {},
) {
  const trainNo = resolveTrainCode(params.trainId);
  const source = resolveStationCode(params.from);
  const destination = resolveStationCode(params.to);
  const date = params.date?.trim();
  const travelClass = (params.travelClass || 'SL').trim().toUpperCase();
  const quota = (params.quota || 'GN').trim().toUpperCase();

  if (!trainNo || !source || !destination || !date) {
    throw new Error(
      'Train, from, to, and date are required for seat availability.',
    );
  }

  const apiDate = formatApiDate(date);
  const rawData = await cacheFirstRequest(
    railwayCacheKey(
      'seatAvailabilityByDate',
      trainNo,
      source,
      destination,
      apiDate,
      travelClass,
      quota,
    ),
    railwayApiConfig.cacheTtlMs.seatAvailabilityByDate,
    async () => {
      logSeatAvailabilityApiHit({
        trainId: trainNo,
        from: source,
        to: destination,
        date: apiDate,
        travelClass,
        quota,
      });

      const data = await apiRequest<unknown>(endpoint('fetchAvailabilityByDate'), {
        method: 'POST',
        body: {
          trainNo,
          sourceStationCode: source,
          destinationStationCode: destination,
          dateOfJourney: apiDate,
          travelClass,
          quota,
        },
      });

      logSeatAvailabilityApiResponse(data);
      return data;
    },
    { forceRefresh: options.forceRefresh },
  );
  const data = normalizeApiPayload(rawData);
  const record = findSeatAvailabilityRecord(data);
  const apiError =
    readString(asRecord(data), ['error', 'message']) ||
    readString(record, ['error', 'errorMessage', 'message']);
  const errorCode = readString(record, [
    'errorCode',
    'status_code',
    'statusCode',
  ]);
  if (apiError || (errorCode && errorCode !== '0')) {
    throw new Error(apiError || 'Seat availability API returned an error.');
  }
  const rows = normalizeAvailabilityRows(data);

  if (!rows.length) {
    throw new Error(
      'Seat availability is unavailable for this train and route.',
    );
  }
  const fareInfo = asRecord(record?.fareInfo);
  const fare =
    readString(fareInfo, ['totalFare', 'totalCollectibleAmount']) ||
    readString(record, ['fare', 'totalFare']);
  const fromName =
    readString(record, ['fromStationName', 'sourceStationName']) || source;
  const toName =
    readString(record, ['toStationName', 'destinationStationName']) ||
    destination;
  const timestamp = readString(record, [
    'timeStamp',
    'timestamp',
    'lastUpdated',
    'updated_at',
  ]);

  return {
    trainId: trainNo,
    trainName:
      readString(record, ['trainName', 'train_name']) || getTrainName(trainNo),
    route: `${fromName} -> ${toName} · ${apiDate}`,
    fare: fare ? `₹ ${fare}` : undefined,
    distance: readString(record, ['distance']),
    travelClass,
    quota,
    lastUpdated: timestamp ? formatUpdatedAgo(timestamp) : 'Just now',
    rows,
    apiFields: apiFieldsFromRecord(record),
  };
}

export async function getAlternatesAllDates(
  params: AlternateAvailabilityParams,
) {
  const trainNo = resolveTrainCode(params.trainId);
  const source = resolveStationCode(params.from);
  const destination = resolveStationCode(params.to);
  const travelClass = (params.travelClass || 'SL').trim().toUpperCase();

  if (!trainNo || !source || !destination) {
    throw new Error(
      'Train, from, and to are required for alternate availability.',
    );
  }

  const dojs = (params.dojs || params.date || '').trim();
  const data = await cacheFirstRequest(
    railwayCacheKey(
      'alternatesAllDates',
      trainNo,
      source,
      destination,
      dojs,
      params.availability,
      travelClass,
      params.percentage,
    ),
    railwayApiConfig.cacheTtlMs.alternatesAllDates,
    () =>
      apiRequest<unknown>(endpoint('alternatesAllDates'), {
        method: 'POST',
        body: {
          trainNo,
          source,
          destination,
          dojs,
          availability: params.availability || '',
          travelClass,
          percentage: params.percentage || '',
        },
      }),
  );

  return normalizeAvailabilityRows(data);
}

export async function getSeatAvailability(
  params: SeatAvailabilityParams,
  options: { forceRefresh?: boolean } = {},
) {
  const trainNo = resolveTrainCode(params.trainId);
  const source = resolveStationCode(params.from);
  const destination = resolveStationCode(params.to);
  const date = params.date?.trim();

  if (!trainNo || !source || !destination || !date) {
    throw new Error(
      'Train, from, to, and date are required for seat availability.',
    );
  }

  return fetchSeatAvailabilityByDate({ ...params, trainId: trainNo }, options);
}
