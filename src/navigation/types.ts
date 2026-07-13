export type RootStackParamList = {
  AppSplash: undefined;
  Onboarding: undefined;
  Auth: undefined;
  MainTabs: undefined;
  SearchResults: {from?: string; to?: string; date?: string} | undefined;
  TrainDetails:
    | {
        trainId?: string;
        trainName?: string;
        from?: string;
        to?: string;
        date?: string;
        travelClass?: string;
        quota?: string;
        classes?: {
          label: string;
          status: string;
          tone: 'green' | 'yellow' | 'orange' | 'red' | 'blue';
          quota?: string;
          isTatkal?: boolean;
          fare?: string;
        }[];
      }
    | undefined;
  LiveStatus:
    | {
        trainId?: string;
        date?: string;
        from?: string;
        to?: string;
        depart?: string;
        arrive?: string;
      }
    | undefined;
  PnrStatus: {pnr?: string} | undefined;
  PnrDetails: {pnr: string};
  CoachLayout:
    | {
        trainId?: string;
        trainName?: string;
        coachPosition?: string;
        selectedCoach?: string;
      }
    | undefined;
  SeatAvailability:
    | {
        trainId?: string;
        trainName?: string;
        from?: string;
        to?: string;
        date?: string;
        travelClass?: string;
        quota?: string;
        compact?: boolean;
        previewRows?: {
          classCode: string;
          available: string;
          status: string;
          tone: 'green' | 'yellow' | 'orange' | 'red' | 'blue';
        }[];
      }
    | undefined;
  TrainSchedule: {trainId?: string; from?: string; to?: string} | undefined;
  More: undefined;
  Favorites: undefined;
  SavedSearches: undefined;
  Language: undefined;
  Legal: {page: LegalPageKey};
};

export type LegalPageKey =
  | 'privacy'
  | 'terms'
  | 'about'
  | 'contact'
  | 'support'
  | 'accountDeletion';

export type TabParamList = {
  Home: undefined;
  Search: undefined;
  Track: undefined;
  Alerts: undefined;
  Profile: undefined;
};
