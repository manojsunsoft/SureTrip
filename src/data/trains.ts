export type Stop = {
  station: string;
  code: string;
  day: string;
  arrive?: string;
  depart: string;
  halt?: string;
};

export type ApiField = {
  label: string;
  value: string;
};

export type TrainClass = {
  label: string;
  status: string;
  tone: 'green' | 'yellow' | 'orange' | 'red' | 'blue';
  quota?: string;
  isTatkal?: boolean;
  fare?: string;
  prediction?: string;
  updatedAgo?: string;
};

export type Train = {
  id: string;
  name: string;
  from: string;
  to: string;
  fromCityName?: string;
  toCityName?: string;
  runningDays?: string;
  hasTatkal?: boolean;
  depart: string;
  arrive: string;
  duration: string;
  distance: string;
  classes: TrainClass[];
  stops: Stop[];
  apiFields?: ApiField[];
};

export const trains: Train[] = [];

export const alerts: {title: string; body: string; time: string; tone: 'blue' | 'red' | 'green'}[] = [];

export const favorites: {id: string; name: string; route: string}[] = [];
