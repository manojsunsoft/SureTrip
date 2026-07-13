import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useAuth } from '../../auth/AuthContext';
import { Header, Screen } from '../../components/ui';
import type { Train } from '../../data/trains';
import { useTrainSearch } from '../../hooks/useRailwayData';
import { useLanguage } from '../../i18n/LanguageContext';
import { colors } from '../../theme/colors';
import {
  saveRecentSearch,
  saveRecentTrainSearch,
} from '../../services/recentSearchService';
import {
  addDays,
  bestAvailabilityClass,
  buildSeatAvailabilityPreviewRows,
  FilterToggle,
  formatDdMmYyyy,
  formatLocalizedShortDate,
  getRecommendedTrain,
  hasTatkalOption,
  isPastJourneyDate,
  isTatkalClass,
  parseDdMmYyyy,
  parseDurationValue,
  parseTimeValue,
  RecommendationCard,
  routeCityName,
  SortMode,
  StackProps,
  stationCode,
  StatusBlock,
  styles,
  TrainResultCard,
} from './shared';

const selectedAvailabilityOption = (train: Train) => {
  const selected = bestAvailabilityClass(train) ?? train.classes[0];
  const label = selected?.label ?? 'SL';
  const isTatkal =
    selected?.isTatkal ||
    selected?.quota?.trim().toUpperCase() === 'TQ' ||
    /tatkal|_TQ$/i.test(label);

  return {
    travelClass: label
      .replace(/\s+Premium\s+Tatkal$/i, '')
      .replace(/\s+Tatkal$/i, '')
      .replace(/_TQ$/i, '')
      .trim()
      .toUpperCase() || 'SL',
    quota: isTatkal ? 'TQ' : selected?.quota?.trim().toUpperCase() || 'GN',
  };
};

const isBestAvailableClass = (item: Train['classes'][number]) => {
  const status = item.status.trim().toUpperCase();

  if (
    status.includes('NOT AVAILABLE') ||
    status.includes('NO ROOM') ||
    status.includes('REGRET') ||
    status.includes('NO MORE BOOKING')
  ) {
    return false;
  }

  return item.tone === 'green' || /\bAVAILABLE\b/.test(status);
};

export function SearchResultsScreen({
  navigation,
  route,
}: StackProps<'SearchResults'>) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const from = route.params?.from || '';
  const to = route.params?.to || '';
  const date = route.params?.date || '';
  const todayDate = formatDdMmYyyy(new Date());
  const normalizedRouteDate = date && isPastJourneyDate(date) ? todayDate : date;
  const [selectedDate, setSelectedDate] = React.useState(normalizedRouteDate);
  const [sortMode, setSortMode] = React.useState<SortMode>('departure');
  const [bestOnly, setBestOnly] = React.useState(false);
  const [tatkalOnly, setTatkalOnly] = React.useState(false);
  const [acOnly, setAcOnly] = React.useState(false);
  const {
    data: trains = [],
    loading,
    error,
  } = useTrainSearch(from, to, selectedDate);
  const filterTrainClasses = React.useCallback(
    (train: Train) =>
      train.classes.filter(item => {
        const isAc = /A|3E|CC|EC/.test(item.label);
        const isTatkal = isTatkalClass(item);
        const isBest = isBestAvailableClass(item);

        return (
          (!bestOnly || isBest) &&
          (!tatkalOnly || isTatkal) &&
          (!acOnly || isAc)
        );
      }),
    [acOnly, bestOnly, tatkalOnly],
  );
  const visibleTrains = trains
    .map(train => ({ ...train, classes: filterTrainClasses(train) }))
    .filter(train => {
      if (train.classes.length) {
        return true;
      }

      if (tatkalOnly && hasTatkalOption(train) && !bestOnly && !acOnly) {
        return true;
      }

      return !bestOnly && !tatkalOnly && !acOnly;
    })
    .sort((a, b) => {
      if (sortMode === 'arrival') {
        return parseTimeValue(a.arrive) - parseTimeValue(b.arrive);
      }

      if (sortMode === 'duration') {
        return parseDurationValue(a.duration) - parseDurationValue(b.duration);
      }

      return parseTimeValue(a.depart) - parseTimeValue(b.depart);
    });
  const routeFromCode = stationCode(visibleTrains[0]?.from || from);
  const routeToCode = stationCode(visibleTrains[0]?.to || to);
  const routeFromCity = visibleTrains[0]?.fromCityName || routeCityName(from);
  const routeToCity = visibleTrains[0]?.toCityName || routeCityName(to);
  const showingNearby =
    visibleTrains.length > 0 &&
    visibleTrains.every(train => stationCode(train.from) !== stationCode(from));
  const journeyDate = parseDdMmYyyy(selectedDate || normalizedRouteDate || todayDate);
  const dateItems = Array.from({ length: 6 }, (_, index) =>
    addDays(journeyDate, index),
  );
  const recommendation = getRecommendedTrain(visibleTrains);

  React.useEffect(() => {
    setSelectedDate(normalizedRouteDate);
  }, [normalizedRouteDate]);

  React.useEffect(() => {
    saveRecentSearch(user?.uid, { from, to, date: selectedDate }).catch(
      () => undefined,
    );
  }, [from, selectedDate, to, user?.uid]);

  const openTrackLive = React.useCallback(
    (train: Train) => {
      saveRecentTrainSearch(user?.uid, {
        trainId: train.id,
        trainName: train.name,
        runDate: selectedDate,
      }).catch(() => undefined);
      navigation.navigate('LiveStatus', {
        trainId: train.id,
        date: selectedDate,
        from,
        to,
        depart: train.depart,
        arrive: train.arrive,
      });
    },
    [from, navigation, selectedDate, to, user?.uid],
  );

  return (
    <Screen
      padded={false}
      backgroundTopColor={colors.primaryButtonColor}
      backgroundBottomColor={colors.soft}
      backgroundTopRatio={0.25}
    >
      <Header
        title={t('searchResults')}
        subtitle={`${routeFromCode} -> ${routeToCode} · ${selectedDate}`}
        onBack={navigation.goBack}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.resultsHero}>
          <View>
            <Text style={styles.resultsRoute}>
              {routeFromCode} to {routeToCode}
            </Text>
            <Text style={styles.resultsTitle} numberOfLines={1}>
              {routeFromCity} to {routeToCity}
            </Text>
          </View>
          <View style={styles.resultCountPill}>
            <Text style={styles.resultCountText}>
              {loading ? 'Searching' : `${visibleTrains.length} trains`}
            </Text>
            <Text style={styles.resultDateText}>{selectedDate}</Text>
          </View>
        </View>

        <View style={styles.datePanel}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dateRow}
          >
            {dateItems.map(item => {
              const itemDate = formatDdMmYyyy(item);
              const active = itemDate === selectedDate;

              return (
                <Pressable
                  key={item.toISOString()}
                  accessibilityRole="button"
                  onPress={() => setSelectedDate(itemDate)}
                  style={[styles.dateItem, active && styles.activeDateItem]}
                >
                  <Text
                    style={[styles.dateText, active && styles.activeDateText]}
                  >
                    {formatLocalizedShortDate(item, t)}
                  </Text>
                  <Text style={styles.seatHint}>• {t('fewSeats')}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={styles.quickFilterHeader}>
            <Text style={styles.quickFilterTitle}>{t('quickFilters')}</Text>
          </View>
          <View style={styles.quickFilterOptions}>
            <FilterToggle
              label={t('bestAvailable')}
              value={bestOnly}
              onChange={() => setBestOnly(current => !current)}
            />
            <FilterToggle
              label={t('tatkalOnly')}
              value={tatkalOnly}
              onChange={() => setTatkalOnly(current => !current)}
            />
            <FilterToggle
              label={t('acOnly')}
              value={acOnly}
              onChange={() => setAcOnly(current => !current)}
            />
          </View>
          <View style={styles.sortHeader}>
            <Text style={styles.quickFilterTitle}>{t('sortBy')}</Text>
          </View>
          <View style={styles.sortRow}>
            {[
              ['departure', t('departureTime')],
              ['duration', t('duration')],
              ['arrival', t('arrivalTime')],
            ].map(([value, label]) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                onPress={() => setSortMode(value as SortMode)}
                style={[
                  styles.sortChip,
                  sortMode === value && styles.activeSortChip,
                ]}
              >
                <Text
                  style={[
                    styles.sortChipText,
                    sortMode === value && styles.activeSortText,
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {showingNearby ? (
          <Text style={styles.nearbyNotice}>{t('noDirectTrainsNearby')}</Text>
        ) : null}
        <StatusBlock
          loading={loading}
          error={error}
          empty={
            !loading && !error && visibleTrains.length === 0
              ? t('noTrainFilter')
              : undefined
          }
        />
        {recommendation ? (
          <RecommendationCard
            decision={recommendation}
            onTrackLive={() => openTrackLive(recommendation.train)}
            onAvailability={() => {
              const availabilityOption = selectedAvailabilityOption(
                recommendation.train,
              );

              navigation.navigate('SeatAvailability', {
                ...availabilityOption,
                trainId: recommendation.train.id,
                trainName: recommendation.train.name,
                from,
                to,
                date: selectedDate,
                compact: true,
                previewRows: buildSeatAvailabilityPreviewRows(
                  recommendation.train,
                ),
              });
            }}
          />
        ) : null}
        {visibleTrains.map(train => (
          <TrainResultCard
            key={train.id}
            train={train}
            allTrains={visibleTrains}
            from={from}
            to={to}
            journeyDate={journeyDate}
            onViewRoute={() => {
              const availabilityOption = selectedAvailabilityOption(train);

              navigation.navigate('TrainDetails', {
                ...availabilityOption,
                trainId: train.id,
                trainName: train.name,
                from,
                to,
                date: selectedDate,
                classes: train.classes,
              });
            }}
            onTrackLive={() => openTrackLive(train)}
            onAvailability={() => {
              const availabilityOption = selectedAvailabilityOption(train);

              navigation.navigate('SeatAvailability', {
                ...availabilityOption,
                trainId: train.id,
                trainName: train.name,
                from,
                to,
                date: selectedDate,
                compact: true,
                previewRows: buildSeatAvailabilityPreviewRows(train),
              });
            }}
            labels={{
              availability: t('availability'),
              trackLive: t('trackLive'),
              viewRoute: t('viewRoute'),
            }}
          />
        ))}
      </ScrollView>
    </Screen>
  );
}
