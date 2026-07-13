import stationsJson from '../data/Stations_list.json';
import trainsJson from '../data/Trains_List.json';

type ReferenceItem = {
  code: string;
  name: string;
};

const normalize = (value: string) => value.trim().toUpperCase().replace(/\s+/g, ' ');

const stations = (stationsJson as ReferenceItem[])
  .filter(item => item?.code && item?.name)
  .map(item => ({code: normalize(item.code), name: normalize(item.name)}));

const trainSource = trainsJson as {trains?: ReferenceItem[]} | ReferenceItem[];
const trains = (Array.isArray(trainSource) ? trainSource : trainSource.trains ?? [])
  .filter(item => item?.code && item?.name)
  .map(item => ({code: item.code.trim(), name: normalize(item.name)}));

const stationByCode = new Map(stations.map(station => [station.code, station]));
const trainByCode = new Map(trains.map(train => [train.code, train]));

const bracketCode = (value: string) => value.match(/\(([A-Z0-9]+)\)/)?.[1];

export const searchStations = (query: string, limit = 6): ReferenceItem[] => {
  const input = normalize(query);

  if (input.length < 1) {
    return [];
  }

  const results: ReferenceItem[] = [];
  const seen = new Set<string>();

  const addStation = (station: ReferenceItem) => {
    if (seen.has(station.code) || results.length >= limit) {
      return;
    }

    seen.add(station.code);
    results.push(station);
  };

  const collect = (matches: (station: ReferenceItem) => boolean) => {
    for (const station of stations) {
      if (matches(station)) {
        addStation(station);
        if (results.length >= limit) {
          return;
        }
      }
    }
  };

  collect(station => station.code === input);
  collect(station => station.code.startsWith(input));
  collect(station => station.name.startsWith(input));
  collect(station => station.name.includes(input));
  collect(station => station.code.includes(input));

  return results;
};

export const resolveStationCode = (value?: string) => {
  const input = normalize(value ?? '');
  if (!input) {
    return '';
  }

  const code = bracketCode(input) ?? input;
  const byCode = stationByCode.get(code);
  if (byCode) {
    return byCode.code;
  }

  const exactName = stations.find(station => station.name === input);
  if (exactName) {
    return exactName.code;
  }

  const startsWithName = stations.find(station => station.name.startsWith(input));
  if (startsWithName) {
    return startsWithName.code;
  }

  return code.split(/\s+/)[0];
};

export const getStationName = (code?: string) => {
  const station = stationByCode.get(normalize(code ?? ''));
  return station?.name ?? code ?? '';
};

export const getStationLabel = (codeOrName?: string) => {
  const code = resolveStationCode(codeOrName);
  const station = stationByCode.get(code);

  return station ? `${station.code} - ${station.name}` : codeOrName ?? '';
};

export const getTrainName = (code?: string) => {
  const train = trainByCode.get(String(code ?? '').trim());
  return train?.name ?? code ?? '';
};

export const searchTrains = (query: string, limit = 7): ReferenceItem[] => {
  const normalizedInput = normalize(query);
  const input = normalizedInput.match(/^([A-Z0-9]+)\s*[-·]/)?.[1] ?? normalizedInput;

  if (input.length < 1) {
    return [];
  }

  const results: ReferenceItem[] = [];
  const seen = new Set<string>();

  const addTrain = (train: ReferenceItem) => {
    if (seen.has(train.code) || results.length >= limit) {
      return;
    }

    seen.add(train.code);
    results.push(train);
  };

  const collect = (matches: (train: ReferenceItem) => boolean) => {
    for (const train of trains) {
      if (matches(train)) {
        addTrain(train);
        if (results.length >= limit) {
          return;
        }
      }
    }
  };

  collect(train => train.code === input);
  collect(train => train.code.startsWith(input));
  collect(train => train.name.startsWith(input));
  collect(train => train.name.includes(input));
  collect(train => train.code.includes(input));

  return results;
};

export const getTrainLabel = (codeOrName?: string) => {
  const code = resolveTrainCode(codeOrName);
  const train = trainByCode.get(code);

  return train ? `${train.code} - ${train.name}` : codeOrName ?? '';
};

export const resolveTrainCode = (value?: string) => {
  const rawInput = String(value ?? '').trim();
  const input = normalize(rawInput);

  if (!input) {
    return '';
  }

  const bracketedCode = bracketCode(input);
  if (bracketedCode && trainByCode.has(bracketedCode)) {
    return bracketedCode;
  }

  const labelCode = rawInput.match(/^([A-Za-z0-9]+)\s*[-·]/)?.[1];
  if (labelCode && trainByCode.has(labelCode)) {
    return labelCode;
  }

  if (trainByCode.has(rawInput)) {
    return rawInput;
  }

  const exactName = trains.find(train => train.name === input);
  if (exactName) {
    return exactName.code;
  }

  const startsWithName = trains.find(train => train.name.startsWith(input));
  if (startsWithName) {
    return startsWithName.code;
  }

  const includesName = trains.find(train => train.name.includes(input));
  if (includesName) {
    return includesName.code;
  }

  return rawInput;
};
