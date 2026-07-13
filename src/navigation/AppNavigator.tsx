import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { AuthScreen } from '../screens/AuthScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { LegalScreen } from '../screens/LegalScreen';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { SplashScreen, SplashView } from '../screens/SplashScreen';
import {
  AlertsScreen,
  FavoritesScreen,
  LanguageScreen,
  MoreScreen,
  ProfileScreen,
  SavedSearchesScreen,
  SearchScreen,
  TrackScreen,
} from '../screens/TabScreens';
import {
  CoachLayoutScreen,
  LiveStatusScreen,
  PnrDetailsScreen,
  PnrStatusScreen,
  SearchResultsScreen,
  SeatAvailabilityScreen,
  TrainDetailsScreen,
  TrainScheduleScreen,
} from '../screens/TrainScreens';
import { colors } from '../theme/colors';
import { RootStackParamList, TabParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

type MainTabName = 'Home' | 'Search' | 'Track' | 'Alerts' | 'Profile';

const tabIcons: Record<MainTabName, ImageSourcePropType> = {
  Home: require('../Assets/TabIcons/home.webp'),
  Search: require('../Assets/TabIcons/search.webp'),
  Track: require('../Assets/TabIcons/train.webp'),
  Alerts: require('../Assets/TabIcons/bell.webp'),
  Profile: require('../Assets/TabIcons/user.webp'),
};

function MainTabs() {
  const { t } = useLanguage();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarHideOnKeyboard: false,
        tabBarActiveTintColor: colors.SecondaryButtonColor,
        tabBarInactiveTintColor: '#7A8699',
        tabBarLabelStyle: styles.tabLabel,
        // React Navigation requires a render callback for tab icons.
        // eslint-disable-next-line react/no-unstable-nested-components
        tabBarIcon: ({ color, focused }) => (
          <View style={[styles.tabIconWrap, focused && styles.activeIconWrap]}>
            <Image
              source={tabIcons[route.name as MainTabName]}
              style={[styles.tabIcon, { tintColor: color }]}
            />
          </View>
        ),
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ tabBarLabel: t('home') }}
      />
      {/* <Tab.Screen
        name="Search"
        component={SearchScreen}
        options={{ tabBarLabel: t('search') }}
      /> */}
      <Tab.Screen
        name="Track"
        component={TrackScreen}
        options={{ tabBarLabel: t('track') }}
      />
      <Tab.Screen
        name="Alerts"
        component={AlertsScreen}
        options={{ tabBarLabel: t('alerts') }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ tabBarLabel: t('profile') }}
      />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  const { initializing, user } = useAuth();

  if (initializing) {
    return <SplashView />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        key={user ? 'signed-in' : 'signed-out'}
        initialRouteName={user ? 'AppSplash' : 'Onboarding'}
        screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
      >
        {user ? (
          <>
            <Stack.Screen name="AppSplash" component={SplashScreen} />
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen
              name="SearchResults"
              component={SearchResultsScreen}
            />
            <Stack.Screen name="TrainDetails" component={TrainDetailsScreen} />
            <Stack.Screen name="LiveStatus" component={LiveStatusScreen} />
            <Stack.Screen name="PnrStatus" component={PnrStatusScreen} />
            <Stack.Screen name="PnrDetails" component={PnrDetailsScreen} />
            <Stack.Screen name="CoachLayout" component={CoachLayoutScreen} />
            <Stack.Screen
              name="SeatAvailability"
              component={SeatAvailabilityScreen}
            />
            <Stack.Screen
              name="TrainSchedule"
              component={TrainScheduleScreen}
            />
            <Stack.Screen name="More" component={MoreScreen} />
            <Stack.Screen name="Favorites" component={FavoritesScreen} />
            <Stack.Screen
              name="SavedSearches"
              component={SavedSearchesScreen}
            />
            <Stack.Screen name="Language" component={LanguageScreen} />
            <Stack.Screen name="Legal" component={LegalScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
            <Stack.Screen name="Auth" component={AuthScreen} />
            <Stack.Screen name="Legal" component={LegalScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    height: 72,
    paddingTop: 8,
    paddingBottom: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.surface,
  },
  tabLabel: { fontSize: 11, fontWeight: '700' },
  tabIconWrap: {
    width: 28,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  // activeIconWrap: { backgroundColor: colors.sky },
  tabIcon: { width: 19, height: 19, resizeMode: 'contain' },
});
