import React from 'react';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useAuth } from '../../auth/AuthContext';
import { Card, Header, Screen } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import type { RootStackParamList } from '../../navigation/types';
import { getStationName, resolveStationCode } from '../../services/railwayReferenceService';
import {
  getRecentPnrSearches,
  getRecentSearches,
  getRecentTrainSearches,
  isPastJourneyDate,
  type RecentPnrSearch,
  type RecentSearch,
  type RecentTrainSearch,
} from '../../services/recentSearchService';
import { formatToday, styles } from './shared';

type Props = NativeStackScreenProps<RootStackParamList, 'SavedSearches'>;

const currentOrToday = (value?: string) =>
  value && !isPastJourneyDate(value) ? value : formatToday();

export function SavedSearchesScreen({ navigation }: Props) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [routeSearches, setRouteSearches] = React.useState<RecentSearch[]>([]);
  const [pnrSearches, setPnrSearches] = React.useState<RecentPnrSearch[]>([]);
  const [trainSearches, setTrainSearches] = React.useState<RecentTrainSearch[]>([]);

  useFocusEffect(
    React.useCallback(() => {
      let active = true;

      Promise.all([
        getRecentSearches(user?.uid),
        getRecentPnrSearches(user?.uid),
        getRecentTrainSearches(user?.uid),
      ])
        .then(([routes, pnrs, trains]) => {
          if (active) {
            setRouteSearches(routes);
            setPnrSearches(pnrs);
            setTrainSearches(trains);
          }
        })
        .catch(() => {
          if (active) {
            setRouteSearches([]);
            setPnrSearches([]);
            setTrainSearches([]);
          }
        });

      return () => {
        active = false;
      };
    }, [user?.uid]),
  );

  const openRouteSearch = (item: RecentSearch) => {
    navigation.navigate('SearchResults', {
      from: item.from,
      to: item.to,
      date: currentOrToday(item.date),
    });
  };

  const routeDetails = (item: RecentSearch) => {
    const fromCode = resolveStationCode(item.from);
    const toCode = resolveStationCode(item.to);

    return {
      fromCode,
      toCode,
      fromName: getStationName(fromCode),
      toName: getStationName(toCode),
    };
  };

  const hasSavedSearches =
    routeSearches.length || pnrSearches.length || trainSearches.length;

  return (
    <Screen padded={false}>
      <Header title={t('savedSearches')} onBack={navigation.goBack} />
      <ScrollView contentContainerStyle={styles.content}>
        {routeSearches.length ? (
          <>
            <Text style={styles.sectionTitle}>{t('savedRouteSearches')}</Text>
            {routeSearches.map(item => {
              const route = routeDetails(item);

              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => openRouteSearch(item)}
                >
                  <Card style={styles.alertCard}>
                    <View style={[styles.alertIcon, styles.blueAlert]}>
                      <Text style={styles.alertGlyph}>T</Text>
                    </View>
                    <View style={styles.flex}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.alertTitle} numberOfLines={1}>
                          {route.fromCode} - {route.toCode}
                        </Text>
                        <Text style={styles.alertTime}>{item.date}</Text>
                      </View>
                      <Text style={styles.body} numberOfLines={2}>
                        {route.fromName} - {route.toName}
                      </Text>
                    </View>
                  </Card>
                </Pressable>
              );
            })}
          </>
        ) : null}

        {pnrSearches.length ? (
          <>
            <Text style={styles.sectionTitle}>{t('recentPnr')}</Text>
            {pnrSearches.map(item => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => navigation.navigate('PnrDetails', { pnr: item.pnr })}
              >
                <Card style={styles.alertCard}>
                  <View style={[styles.alertIcon, styles.greenAlert]}>
                    <Text style={styles.alertGlyph}>P</Text>
                  </View>
                  <View style={styles.flex}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.alertTitle} numberOfLines={1}>
                        PNR {item.pnr}
                      </Text>
                      <Text style={styles.alertTime}>
                        {item.journeyDate || item.departureTime || ''}
                      </Text>
                    </View>
                    <Text style={styles.body} numberOfLines={2}>
                      {[
                        [item.trainNo, item.trainName].filter(Boolean).join(' '),
                        item.from && item.to ? `${item.from} - ${item.to}` : '',
                        item.passengerStatuses?.length
                          ? item.passengerStatuses.join(', ')
                          : '',
                      ]
                        .filter(Boolean)
                        .join('\n')}
                    </Text>
                  </View>
                </Card>
              </Pressable>
            ))}
          </>
        ) : null}

        {trainSearches.length ? (
          <>
            <Text style={styles.sectionTitle}>{t('savedTrainSearches')}</Text>
            {trainSearches.map(item => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() =>
                  navigation.navigate('LiveStatus', {
                    trainId: item.trainId,
                    date: currentOrToday(item.runDate),
                    from: item.from,
                    to: item.to,
                  })
                }
              >
                <Card style={styles.alertCard}>
                  <View style={[styles.alertIcon, styles.blueAlert]}>
                    <Text style={styles.alertGlyph}>T</Text>
                  </View>
                  <View style={styles.flex}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.alertTitle} numberOfLines={1}>
                        {item.trainId} {item.trainName}
                      </Text>
                      <Text style={styles.alertTime}>{item.delay || ''}</Text>
                    </View>
                    <Text style={styles.body} numberOfLines={2}>
                      {[
                        item.runDate ? `${t('runDate')}: ${item.runDate}` : '',
                        item.currentStation
                          ? `${t('currentStatus')}: ${item.currentStation}`
                          : '',
                        item.nextStation ? `${t('next')}: ${item.nextStation}` : '',
                      ]
                        .filter(Boolean)
                        .join('\n')}
                    </Text>
                  </View>
                </Card>
              </Pressable>
            ))}
          </>
        ) : null}

        {!hasSavedSearches ? (
          <Card style={styles.alertCard}>
            <Text style={styles.body}>{t('noSearchesYet')}</Text>
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
