import AsyncStorage from '@react-native-async-storage/async-storage';

export type RecentSearch = {
  id: string;
  from: string;
  to: string;
  date: string;
  savedAt: number;
};

export type RecentPnrSearch = {
  id: string;
  pnr: string;
  trainNo?: string;
  trainName?: string;
  from?: string;
  to?: string;
  fromCode?: string;
  toCode?: string;
  journeyDate?: string;
  departureTime?: string;
  travelClass?: string;
  quota?: string;
  platform?: string;
  chartPrepared?: boolean;
  coachPosition?: string;
  passengerStatuses?: string[];
  savedAt: number;
};

export type RecentTrainSearch = {
  id: string;
  trainId: string;
  trainName?: string;
  runDate?: string;
  from?: string;
  to?: string;
  fromCode?: string;
  toCode?: string;
  sourceDepartureTime?: string;
  destinationArrivalTime?: string;
  stationAlertsEnabled?: boolean;
  runState?: 'notStarted' | 'running' | 'completed';
  currentStation?: string;
  nextStation?: string;
  delay?: string;
  savedAt: number;
};

const maxRecentSearches = 10;

const storageKey = (uid?: string) =>
  `suretrip:recent-searches:${uid || 'guest'}`;
const pnrStorageKey = (uid?: string) =>
  `suretrip:recent-pnr-searches:${uid || 'guest'}`;
const trainStorageKey = (uid?: string) =>
  `suretrip:recent-train-searches:${uid || 'guest'}`;

const clean = (value?: string) => value?.trim() ?? '';
const cleanUpper = (value?: string) => clean(value).toUpperCase();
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

const startOfToday = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return today;
};

const parseJourneyDateStart = (value?: string) => {
  const text = clean(value);
  const iso = text.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (iso) {
    const date = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    date.setHours(0, 0, 0, 0);

    return Number.isNaN(date.getTime()) ? undefined : date;
  }

  const numeric = text.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b/);
  if (numeric) {
    const day = Number(numeric[1]);
    const month = Number(numeric[2]);
    const year = Number(
      numeric[3].length === 2 ? `20${numeric[3]}` : numeric[3],
    );
    const date = new Date(year, month - 1, day);
    date.setHours(0, 0, 0, 0);

    return Number.isNaN(date.getTime()) ? undefined : date;
  }

  const named = text.match(
    /\b(\d{1,2})[-\s]+([A-Za-z]{3,9})(?:[-\s]+(\d{2,4}))?\b/,
  );
  if (named) {
    const month = monthIndexes[named[2].toLowerCase()];
    if (month === undefined) {
      return undefined;
    }

    const year = named[3]
      ? Number(named[3].length === 2 ? `20${named[3]}` : named[3])
      : new Date().getFullYear();
    const date = new Date(year, month, Number(named[1]));
    date.setHours(0, 0, 0, 0);

    return Number.isNaN(date.getTime()) ? undefined : date;
  }

  return undefined;
};

export const isPastJourneyDate = (value?: string) => {
  const date = parseJourneyDateStart(value);

  return Boolean(date && date.getTime() < startOfToday().getTime());
};

const searchId = (from: string, to: string, date: string) =>
  `${from.toUpperCase()}::${to.toUpperCase()}::${date}`;

const dedupeLatest = <T>(items: T[], keyFor: (item: T) => string) => {
  const unique = new Map<string, T>();

  [...items]
    .sort(
      (a, b) =>
        ((b as { savedAt?: number }).savedAt ?? 0) -
        ((a as { savedAt?: number }).savedAt ?? 0),
    )
    .forEach(item => {
      const key = keyFor(item);
      if (key && !unique.has(key)) {
        unique.set(key, item);
      }
    });

  return Array.from(unique.values());
};

export async function getRecentSearches(uid?: string): Promise<RecentSearch[]> {
  const stored = await AsyncStorage.getItem(storageKey(uid));

  if (!stored) {
    return [];
  }

  try {
    const items = JSON.parse(stored) as RecentSearch[];

    return Array.isArray(items)
      ? dedupeLatest(
          items.filter(item => item.from && item.to && item.date),
          item => searchId(clean(item.from), clean(item.to), clean(item.date)),
        )
      : [];
  } catch {
    return [];
  }
}

export async function saveRecentSearch(
  uid: string | undefined,
  params: { from?: string; to?: string; date?: string },
) {
  const from = clean(params.from);
  const to = clean(params.to);
  const date = clean(params.date);

  if (!from || !to || !date) {
    return [];
  }

  const id = searchId(from, to, date);
  const current = await getRecentSearches(uid);
  const next = [
    { id, from, to, date, savedAt: Date.now() },
    ...current.filter(
      item =>
        searchId(clean(item.from), clean(item.to), clean(item.date)) !== id,
    ),
  ].slice(0, maxRecentSearches);

  await AsyncStorage.setItem(storageKey(uid), JSON.stringify(next));

  return next;
}

export async function clearRecentSearches(uid?: string) {
  await AsyncStorage.removeItem(storageKey(uid));
}

export async function removeRecentSearch(uid: string | undefined, id: string) {
  const current = await getRecentSearches(uid);
  const next = current.filter(item => item.id !== id);

  await AsyncStorage.setItem(storageKey(uid), JSON.stringify(next));

  return next;
}

export async function getRecentTrainSearches(
  uid?: string,
): Promise<RecentTrainSearch[]> {
  const stored = await AsyncStorage.getItem(trainStorageKey(uid));

  if (!stored) {
    return [];
  }

  try {
    const items = JSON.parse(stored) as RecentTrainSearch[];

    return Array.isArray(items)
      ? dedupeLatest(
          items.filter(item => item.trainId && item.runState !== 'completed'),
          item => cleanUpper(item.trainId),
        )
      : [];
  } catch {
    return [];
  }
}

export async function saveRecentTrainSearch(
  uid: string | undefined,
  params: {
    trainId?: string;
    trainName?: string;
    runDate?: string;
    from?: string;
    to?: string;
    fromCode?: string;
    toCode?: string;
    sourceDepartureTime?: string;
    destinationArrivalTime?: string;
    stationAlertsEnabled?: boolean;
    runState?: RecentTrainSearch['runState'];
    currentStation?: string;
    nextStation?: string;
    delay?: string;
  },
) {
  const trainId = clean(params.trainId);

  if (!trainId) {
    return [];
  }

  const id = cleanUpper(trainId);
  const current = await getRecentTrainSearches(uid);
  if (params.runState === 'completed') {
    const next = current.filter(
      item => cleanUpper(item.trainId || item.id) !== id,
    );
    await AsyncStorage.setItem(trainStorageKey(uid), JSON.stringify(next));

    return next;
  }

  const next = [
    (() => {
      const existing = current.find(
        item => cleanUpper(item.trainId || item.id) === id,
      );

      return {
        id,
        trainId,
        trainName: clean(params.trainName) || existing?.trainName,
        runDate: clean(params.runDate) || existing?.runDate,
        from: clean(params.from) || existing?.from,
        to: clean(params.to) || existing?.to,
        fromCode: cleanUpper(params.fromCode) || existing?.fromCode,
        toCode: cleanUpper(params.toCode) || existing?.toCode,
        sourceDepartureTime:
          clean(params.sourceDepartureTime) || existing?.sourceDepartureTime,
        destinationArrivalTime:
          clean(params.destinationArrivalTime) ||
          existing?.destinationArrivalTime,
        stationAlertsEnabled:
          params.stationAlertsEnabled ?? existing?.stationAlertsEnabled,
        runState: params.runState ?? existing?.runState,
        currentStation:
          clean(params.currentStation) || existing?.currentStation,
        nextStation: clean(params.nextStation) || existing?.nextStation,
        delay: clean(params.delay) || existing?.delay,
        savedAt: Date.now(),
      };
    })(),
    ...current.filter(item => cleanUpper(item.trainId || item.id) !== id),
  ].slice(0, maxRecentSearches);

  await AsyncStorage.setItem(trainStorageKey(uid), JSON.stringify(next));

  return next;
}

export async function removeRecentTrainSearch(
  uid: string | undefined,
  trainId: string,
) {
  const id = cleanUpper(trainId);
  const current = await getRecentTrainSearches(uid);
  const next = current.filter(
    item => cleanUpper(item.trainId || item.id) !== id,
  );

  await AsyncStorage.setItem(trainStorageKey(uid), JSON.stringify(next));

  return next;
}

export async function getRecentPnrSearches(
  uid?: string,
): Promise<RecentPnrSearch[]> {
  const stored = await AsyncStorage.getItem(pnrStorageKey(uid));

  if (!stored) {
    return [];
  }

  try {
    const items = JSON.parse(stored) as RecentPnrSearch[];

    return Array.isArray(items)
      ? dedupeLatest(
          items.filter(
            item => item.pnr && !isPastJourneyDate(item.journeyDate),
          ),
          item => cleanUpper(item.pnr),
        )
      : [];
  } catch {
    return [];
  }
}

export async function saveRecentPnrSearch(
  uid: string | undefined,
  params: {
    pnr?: string;
    trainNo?: string;
    trainName?: string;
    from?: string;
    to?: string;
    fromCode?: string;
    toCode?: string;
    journeyDate?: string;
    departureTime?: string;
    travelClass?: string;
    quota?: string;
    platform?: string;
    chartPrepared?: boolean;
    coachPosition?: string;
    passengerStatuses?: string[];
  },
) {
  const pnr = clean(params.pnr);

  if (!pnr) {
    return [];
  }

  const id = cleanUpper(pnr);
  const current = await getRecentPnrSearches(uid);
  if (isPastJourneyDate(params.journeyDate)) {
    const next = current.filter(item => cleanUpper(item.pnr || item.id) !== id);
    await AsyncStorage.setItem(pnrStorageKey(uid), JSON.stringify(next));

    return next;
  }

  const next = [
    {
      id,
      pnr,
      trainNo: clean(params.trainNo),
      trainName: clean(params.trainName),
      from: clean(params.from),
      to: clean(params.to),
      fromCode: clean(params.fromCode),
      toCode: clean(params.toCode),
      journeyDate: clean(params.journeyDate),
      departureTime: clean(params.departureTime),
      travelClass: clean(params.travelClass),
      quota: clean(params.quota),
      platform: clean(params.platform),
      chartPrepared: params.chartPrepared,
      coachPosition: clean(params.coachPosition),
      passengerStatuses:
        params.passengerStatuses?.filter(Boolean).slice(0, 6) ?? [],
      savedAt: Date.now(),
    },
    ...current.filter(item => cleanUpper(item.pnr || item.id) !== id),
  ].slice(0, maxRecentSearches);

  await AsyncStorage.setItem(pnrStorageKey(uid), JSON.stringify(next));

  return next;
}

export async function removeRecentPnrSearch(
  uid: string | undefined,
  pnr: string,
) {
  const id = cleanUpper(pnr);
  const current = await getRecentPnrSearches(uid);
  const next = current.filter(item => cleanUpper(item.pnr || item.id) !== id);

  await AsyncStorage.setItem(pnrStorageKey(uid), JSON.stringify(next));

  return next;
}
