import {en} from './translations/en';
import {hi} from './translations/hi';
import {ta} from './translations/ta';
import {te} from './translations/te';
import {bn} from './translations/bn';
import {mr} from './translations/mr';
import {gu} from './translations/gu';
import {kn} from './translations/kn';

export const languageCodes = ['en', 'hi', 'ta', 'te', 'bn', 'mr', 'gu', 'kn'] as const;

export type LanguageCode = (typeof languageCodes)[number];

export const languageOptions: {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
}[] = [
  {code: 'en', label: 'English', nativeLabel: 'English'},
  {code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी'},
  {code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்'},
  {code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు'},
  {code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা'},
  {code: 'mr', label: 'Marathi', nativeLabel: 'मराठी'},
  {code: 'gu', label: 'Gujarati', nativeLabel: 'ગુજરાતી'},
  {code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ'},
];

export {en};

export type TranslationKey = keyof typeof en;
export type TranslationMap = Record<TranslationKey, string>;

export const translations: Record<LanguageCode, TranslationMap> = {
  en,
  hi,
  ta,
  te,
  bn,
  mr,
  gu,
  kn,
};
