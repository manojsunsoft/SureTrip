export type RailwayApiPlan = 'free' | 'paid';
export type RailwayApiProvider = 'fallback' | 'rapidapi' | 'apisetu' | 'custom';

export type RailwayApiConfig = {
  enabled: boolean;
  provider: RailwayApiProvider;
  baseUrl: string;
  apiKey: string;
  apiHost?: string;
  plan: RailwayApiPlan;
  freeDailyLimit: number;
  cacheTtlMs: {
    trainSearch: number;
    trainSchedule: number;
    liveStatus: number;
    pnrStatus: number;
    seatAvailability: number;
    seatAvailabilityByDate: number;
    alternatesAllDates: number;
    referenceData: number;
  };
  endpoints: {
    searchTrains: string;
    trainDetails: string;
    liveStatus: string;
    pnrStatus: string;
    seatAvailability: string;
    trainSchedule: string;
    stations: string;
    trains: string;
    alternatesAllDates: string;
    fetchAvailabilityByDate: string;
  };
};

const readRuntimeConfig = (key: string) => {
  const runtime = globalThis as Record<string, unknown>;
  const processLike = runtime.process as {env?: Record<string, string | undefined>} | undefined;

  return processLike?.env?.[key] ?? '';
};

const rapidApiKey = readRuntimeConfig('SURETRIP_RAPIDAPI_KEY');

export const railwayApiConfig: RailwayApiConfig = {
  enabled: rapidApiKey.trim().length > 0,
  provider: 'rapidapi',
  baseUrl: 'https://irctc-api4.p.rapidapi.com/',
  apiKey: rapidApiKey,
  apiHost: 'irctc-api4.p.rapidapi.com',
  plan: 'free',
  freeDailyLimit: 50,
  cacheTtlMs: {
    trainSearch: 6 * 60 * 60 * 1000,
    trainSchedule: 30 * 24 * 60 * 60 * 1000,
    liveStatus: 2 * 60 * 1000,
    pnrStatus: 15 * 60 * 1000,
    seatAvailability: 30 * 60 * 1000,
    seatAvailabilityByDate: 30 * 60 * 1000,
    alternatesAllDates: 30 * 60 * 1000,
    referenceData: 30 * 24 * 60 * 60 * 1000,
  },
  endpoints: {
    searchTrains: '/search.php',
    trainDetails: '/train-schedule.php',
    liveStatus: '/train-running-status.php',
    pnrStatus: '/pnr-status.php',
    seatAvailability: '/seat-availability.php',
    trainSchedule: '/train-schedule.php',
    stations: '/stations.php',
    trains: '/train.php',
    alternatesAllDates: '/alternatesalldates.php',
    fetchAvailabilityByDate: '/fetchAvailability.php',
  },
};

export const isRailwayApiUnlimited = (config = railwayApiConfig) =>
  config.plan === 'paid';
