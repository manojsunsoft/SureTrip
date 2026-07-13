import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { type CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Platform, StyleSheet } from 'react-native';
import { RootStackParamList, TabParamList } from '../../navigation/types';
import { colors } from '../../theme/colors';

export type TabProps<RouteName extends keyof TabParamList> =
  CompositeScreenProps<
    BottomTabScreenProps<TabParamList, RouteName>,
    NativeStackScreenProps<RootStackParamList>
  >;

export const stationIcon = require('../../Assets/icons/station.webp');
export const calendarIcon = require('../../Assets/icons/calendar.webp');
export const swapIcon = require('../../Assets/icons/swap.webp');
export const trainIcon = require('../../Assets/TabIcons/train.webp');

export const formatToday = () => {
  const today = new Date();
  return [
    String(today.getDate()).padStart(2, '0'),
    String(today.getMonth() + 1).padStart(2, '0'),
    today.getFullYear(),
  ].join('-');
};
export const profileMenuIcons = {
  accountDeletion: require('../../Assets/icons/AccountDeletionPolicy.webp'),
  aboutUs: require('../../Assets/icons/AboutUs.webp'),
  notifications: require('../../Assets/ActionIcon/bell.webp'),
  contactUs: require('../../Assets/icons/contactUs.webp'),
  deleteAccount: require('../../Assets/icons/deleteAccount.webp'),
  helpCenter: require('../../Assets/icons/HelpCenter.webp'),
  language: require('../../Assets/icons/Language.webp'),
  myBookings: require('../../Assets/icons/MyBookings.webp'),
  passengerDetails: require('../../Assets/icons/PassengerDetails.webp'),
  paymentMethod: require('../../Assets/icons/PaymentMethod.webp'),
  privacyPolicy: require('../../Assets/icons/PrivacyPolicy.webp'),
  question: require('../../Assets/icons/question.webp'),
  savedSearches: require('../../Assets/icons/SavedSearchs.webp'),
  share: require('../../Assets/icons/share.webp'),
    invite: require('../../Assets/icons/add-user.webp'),
  signOut: require('../../Assets/icons/SignOut.webp'),
  suretripLogo: require('../../Assets/icons/suretripLogo.webp'),
  termsConditions: require('../../Assets/icons/terms&Conditions.webp'),
};

export type ProfileMenuRow = {
  icon: number;
  label: string;
  route?: 'Language' | 'SavedSearches';
  action?: 'comingSoon' | 'rateApp' | 'shareApp';
  value?: string;
};

export const styles = StyleSheet.create({
  gap: { gap: 14 },
  gapContent: { gap: 16, paddingBottom: 32 },
  flex: { flex: 1 },
  stationFields: { gap: 12, position: 'relative' },
  swapButton: {
    position: 'absolute',
    right: 14,
    top: 43,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  swapIcon: {
    width: 18,
    height: 18,
    resizeMode: 'contain',
    tintColor: colors.blue,
    transform: [{ rotate: Platform.OS === 'android' ? '90deg' : '0deg' }],
  },
  content: { padding: 20, paddingBottom: 36, gap: 14 },
  title: { fontSize: 20, color: colors.ink, fontWeight: '900' },
  sectionTitle: {
    fontSize: 16,
    color: colors.ink,
    fontWeight: '900',
    marginTop: 20,
    marginBottom: 10,
  },
  listRow: {
    minHeight: 56,
    backgroundColor: colors.surface,
    borderRadius: 8,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.line,
  },
  rowTitle: { fontSize: 14, color: colors.ink, fontWeight: '900' },
  body: { fontSize: 13, color: colors.ink, marginTop: 4 },
  muted: { fontSize: 11, color: colors.muted },
  chevron: { fontSize: 24, color: colors.muted },
  tabs: {
    height: 52,
    flexDirection: 'row',
    // backgroundColor: colors.surface,
    // borderBottomWidth: 1,
    // borderBottomColor: colors.line,
  },
  tab: {
    flex: 1,
    textAlign: 'center',
    color: colors.soft,
    fontWeight: '800',
    paddingTop: 16,
  },
  alertTabButton: { flex: 1 },
  activeTab: {
    color: colors.SecondaryButtonColor,
    borderBottomWidth: 3,
    borderBottomColor: colors.SecondaryButtonColor,
  },
  alertCard: { flexDirection: 'row', gap: 12, shadowOpacity: 0.03 },
  alertTitle: { flex: 1, fontSize: 14, color: colors.ink, fontWeight: '900' },
  alertTime: { fontSize: 11, color: colors.muted, fontWeight: '700' },
  alertIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blueAlert: { backgroundColor: colors.sky },
  redAlert: { backgroundColor: colors.dangerSoft },
  greenAlert: { backgroundColor: colors.successSoft },
  alertGlyph: { color: colors.blue, fontWeight: '900' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  favoriteRow: {
    minHeight: 74,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
  },
  star: { fontSize: 22, color: colors.star },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingTop: 8,
    paddingBottom: 22,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.sky,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 22, fontWeight: '900', color: colors.SecondaryButtonColor },
  menuRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
  },
  menuIcon: {
    width: 26,
    textAlign: 'center',
    color: colors.blue,
    fontSize: 17,
  },
  menuIconMuted: {
    width: 26,
    textAlign: 'center',
    color: colors.muted,
    fontSize: 17,
  },
  menuImageIcon: {
    width: 26,
    height: 26,
    resizeMode: 'contain',
    tintColor: colors.blue,
  },
  dangerImageIcon: { width: 26, height: 26, resizeMode: 'contain' },
  menuText: { flex: 1, color: colors.ink, fontSize: 14, fontWeight: '800' },
  menuValue: { fontSize: 12, color: colors.SecondaryButtonColor, fontWeight: '900' },
  errorText: {
    fontSize: 12,
    color: colors.red,
    fontWeight: '800',
    marginBottom: 8,
  },
  dangerRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.dangerLine,
    backgroundColor: colors.dangerSoft,
    paddingHorizontal: 14,
    marginTop: 16,
    marginBottom: 24,
  },
  dangerText: { flex: 1, color: colors.red, fontSize: 14, fontWeight: '900' },
  disabled: { color: colors.muted },
  soonPill: {
    borderRadius: 8,
    backgroundColor: colors.sky,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  soonText: { fontSize: 10, color: colors.blue, fontWeight: '900' },
  languageRow: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    backgroundColor: colors.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
  },
  selectedLanguage: { borderColor: colors.blue, backgroundColor: colors.sky },
  languageBadge: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  languageCode: { fontSize: 12, color: colors.blue, fontWeight: '900' },
  selectedText: { fontSize: 12, color: colors.blue, fontWeight: '900' },
});
