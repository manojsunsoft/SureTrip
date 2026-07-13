import {getAuth} from '@react-native-firebase/auth';
import {firebaseWebConfig} from '../config/firebaseWeb';
import stationsJson from '../data/Stations_list.json';
import trainsJson from '../data/Trains_List.json';

type FirestoreValue =
  | {stringValue: string}
  | {integerValue: string}
  | {doubleValue: number}
  | {booleanValue: boolean}
  | {nullValue: null};

type FirestoreDocument = {
  fields?: Record<string, FirestoreValue>;
};

type ReferenceItem = {
  code: string;
  name: string;
};

const referenceSyncVersion = 1;
let referenceSyncPromise: Promise<void> | undefined;

const documentBaseUrl = `https://firestore.googleapis.com/v1/projects/${firebaseWebConfig.projectId}/databases/(default)/documents`;
const commitUrl = `https://firestore.googleapis.com/v1/projects/${firebaseWebConfig.projectId}/databases/(default)/documents:commit`;

const safeDocId = (value: string) =>
  value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '_')
    .slice(0, 900);

export const railwayCacheKey = (...parts: (string | number | undefined)[]) =>
  safeDocId(parts.filter(part => part !== undefined && String(part).trim().length > 0).join('__'));

const getIdToken = async () => {
  const user = getAuth().currentUser;
  return user ? user.getIdToken() : undefined;
};

const firestoreHeaders = async () => {
  const token = await getIdToken();

  return {
    'Content-Type': 'application/json',
    ...(token ? {Authorization: `Bearer ${token}`} : {}),
  };
};

const docUrl = (collectionName: string, documentId: string) =>
  `${documentBaseUrl}/${collectionName}/${safeDocId(documentId)}`;

const fullDocName = (collectionName: string, documentId: string) =>
  `projects/${firebaseWebConfig.projectId}/databases/(default)/documents/${collectionName}/${safeDocId(documentId)}`;

const readString = (doc: FirestoreDocument | undefined, key: string) => {
  const value = doc?.fields?.[key];
  return value && 'stringValue' in value ? value.stringValue : '';
};

const readInteger = (doc: FirestoreDocument | undefined, key: string) => {
  const value = doc?.fields?.[key];
  return value && 'integerValue' in value ? Number(value.integerValue) : 0;
};

async function getFirestoreDoc(collectionName: string, documentId: string) {
  const response = await fetch(docUrl(collectionName, documentId), {
    headers: await firestoreHeaders(),
  });

  if (response.status === 404) {
    return undefined;
  }

  if (!response.ok) {
    throw new Error(`Firestore read failed with ${response.status}`);
  }

  return (await response.json()) as FirestoreDocument;
}

async function setFirestoreDoc(
  collectionName: string,
  documentId: string,
  fields: Record<string, FirestoreValue>,
) {
  await fetch(docUrl(collectionName, documentId), {
    method: 'PATCH',
    headers: await firestoreHeaders(),
    body: JSON.stringify({fields}),
  });
}

export async function getCachedRailwayData<T>(key: string) {
  try {
    const snapshot = await getFirestoreDoc('railwayApiCache', key);
    const expiresAtMs = readInteger(snapshot, 'expiresAtMs');

    if (!snapshot || expiresAtMs <= Date.now()) {
      return undefined;
    }

    const json = readString(snapshot, 'json');
    return json ? (JSON.parse(json) as T) : undefined;
  } catch {
    return undefined;
  }
}

export async function setCachedRailwayData<T>(key: string, data: T, ttlMs: number) {
  try {
    const now = Date.now();
    await setFirestoreDoc('railwayApiCache', key, {
      json: {stringValue: JSON.stringify(data)},
      expiresAtMs: {integerValue: String(now + ttlMs)},
      updatedAtMs: {integerValue: String(now)},
    });
  } catch {
    // Cache writes should never block the user-facing API result.
  }
}

const normalizeStations = (): ReferenceItem[] =>
  (stationsJson as ReferenceItem[])
    .filter(item => item?.code && item?.name)
    .map(item => ({code: item.code.trim().toUpperCase(), name: item.name.trim()}));

const normalizeTrains = (): ReferenceItem[] => {
  const source = trainsJson as {trains?: ReferenceItem[]} | ReferenceItem[];
  const rows = Array.isArray(source) ? source : source.trains ?? [];

  return rows
    .filter(item => item?.code && item?.name)
    .map(item => ({code: item.code.trim(), name: item.name.trim()}));
};

const currentMonthKey = () => {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
};

async function commitReferenceItems(collectionName: string, items: ReferenceItem[], monthKey: string) {
  const batchSize = 450;

  for (let start = 0; start < items.length; start += batchSize) {
    const writes = items.slice(start, start + batchSize).map(item => ({
      update: {
        name: fullDocName(collectionName, item.code),
        fields: {
          code: {stringValue: item.code},
          name: {stringValue: item.name},
          updatedMonth: {stringValue: monthKey},
          updatedAtMs: {integerValue: String(Date.now())},
        },
      },
    }));

    const response = await fetch(commitUrl, {
      method: 'POST',
      headers: await firestoreHeaders(),
      body: JSON.stringify({writes}),
    });

    if (!response.ok) {
      throw new Error(`Firestore reference sync failed with ${response.status}`);
    }
  }
}

export async function syncRailwayReferenceDataOncePerMonth() {
  if (referenceSyncPromise) {
    return referenceSyncPromise;
  }

  referenceSyncPromise = (async () => {
    const monthKey = currentMonthKey();
    const metaSnapshot = await getFirestoreDoc('railwayMeta', 'referenceData');

    if (
      readString(metaSnapshot, 'monthKey') === monthKey &&
      readInteger(metaSnapshot, 'version') === referenceSyncVersion
    ) {
      return;
    }

    const stations = normalizeStations();
    const trains = normalizeTrains();

    await commitReferenceItems('railwayStations', stations, monthKey);
    await commitReferenceItems('railwayTrains', trains, monthKey);
    await setFirestoreDoc('railwayMeta', 'referenceData', {
      monthKey: {stringValue: monthKey},
      stationCount: {integerValue: String(stations.length)},
      trainCount: {integerValue: String(trains.length)},
      updatedAtMs: {integerValue: String(Date.now())},
      version: {integerValue: String(referenceSyncVersion)},
    });
  })()
    .catch(() => undefined)
    .finally(() => {
      referenceSyncPromise = undefined;
    });

  return referenceSyncPromise;
}
