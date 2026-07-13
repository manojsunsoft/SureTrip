import type { TranslationKey } from '../i18n/translations';
import type { LegalPageKey } from '../navigation/types';

export type LegalPage = {
  updatedKey: TranslationKey;
  sections: { headingKey: TranslationKey; bodyKey: TranslationKey }[];
};

export const legalPages: Record<LegalPageKey, LegalPage> = {
  privacy: {
    updatedKey: 'legalUpdated',
    sections: [
      { headingKey: 'privacyOverviewTitle', bodyKey: 'privacyOverviewBody' },
      { headingKey: 'privacyDataTitle', bodyKey: 'privacyDataBody' },
      { headingKey: 'privacyUseTitle', bodyKey: 'privacyUseBody' },
      { headingKey: 'privacyChoicesTitle', bodyKey: 'privacyChoicesBody' },
    ],
  },
  terms: {
    updatedKey: 'legalUpdated',
    sections: [
      { headingKey: 'termsAcceptanceTitle', bodyKey: 'termsAcceptanceBody' },
      { headingKey: 'termsScopeTitle', bodyKey: 'termsScopeBody' },
      { headingKey: 'termsResponsibilityTitle', bodyKey: 'termsResponsibilityBody' },
      { headingKey: 'termsLiabilityTitle', bodyKey: 'termsLiabilityBody' },
    ],
  },
  about: {
    updatedKey: 'legalUpdated',
    sections: [
      { headingKey: 'aboutSureTripTitle', bodyKey: 'aboutSureTripBody' },
      { headingKey: 'aboutMissionTitle', bodyKey: 'aboutMissionBody' },
      { headingKey: 'aboutIndependenceTitle', bodyKey: 'aboutIndependenceBody' },
    ],
  },
  contact: {
    updatedKey: 'legalUpdated',
    sections: [
      { headingKey: 'contactSupportTitle', bodyKey: 'contactSupportBody' },
      { headingKey: 'contactIncludeTitle', bodyKey: 'contactIncludeBody' },
      { headingKey: 'contactSafetyTitle', bodyKey: 'contactSafetyBody' },
    ],
  },
  support: {
    updatedKey: 'legalUpdated',
    sections: [
      { headingKey: 'supportSearchTitle', bodyKey: 'supportSearchBody' },
      { headingKey: 'supportAlertsTitle', bodyKey: 'supportAlertsBody' },
      { headingKey: 'supportDataTitle', bodyKey: 'supportDataBody' },
      { headingKey: 'supportAccountTitle', bodyKey: 'supportAccountBody' },
    ],
  },
  accountDeletion: {
    updatedKey: 'legalUpdated',
    sections: [
      { headingKey: 'deletionInAppTitle', bodyKey: 'deletionInAppBody' },
      { headingKey: 'deletionManualTitle', bodyKey: 'deletionManualBody' },
      { headingKey: 'deletionDataTitle', bodyKey: 'deletionDataBody' },
      { headingKey: 'deletionTimelineTitle', bodyKey: 'deletionTimelineBody' },
    ],
  },
};
