import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { StationAutocompleteInput } from '../../components/StationAutocompleteInput';
import { TrainAutocompleteInput } from '../../components/TrainAutocompleteInput';
import {
  Card,
  DatePickerField,
  Header,
  Pill,
  PrimaryButton,
  Screen,
} from '../../components/ui';
import { useSeatAvailability } from '../../hooks/useRailwayData';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  resolveStationCode,
  resolveTrainCode,
} from '../../services/railwayReferenceService';
import {
  addDays,
  AnimatedReloadIcon,
  calendarIcon,
  formatDdMmYyyy,
  formatLocalizedShortDate,
  isPastJourneyDate,
  OptionSelector,
  parseDdMmYyyy,
  quotaOptions,
  routeCityName,
  StackProps,
  stationIcon,
  StatusBlock,
  styles,
  trainIcon,
  translateOperationalText,
  translateStatusText,
  travelClassOptions,
} from './shared';
import { colors } from '../../theme/colors';

const isAvailabilityDateLabel = (value: string) =>
  /^(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{4}[-/]\d{1,2}[-/]\d{1,2})$/.test(
    value.trim(),
  );

export function SeatAvailabilityScreen({
  navigation,
  route,
}: StackProps<'SeatAvailability'>) {
  const { t } = useLanguage();
  const isCompact = Boolean(route.params?.compact);
  const initialDate =
    route.params?.date?.trim() || formatDdMmYyyy(addDays(new Date(), 1));
  const [trainId, setTrainId] = React.useState(route.params?.trainId ?? '');
  const [from, setFrom] = React.useState(route.params?.from ?? '');
  const [to, setTo] = React.useState(route.params?.to ?? '');
  const [date, setDate] = React.useState(initialDate);
  const initialTravelClass = route.params?.travelClass || 'SL';
  const initialQuota = route.params?.quota || 'GN';
  const [travelClass, setTravelClass] = React.useState(initialTravelClass);
  const [quota, setQuota] = React.useState(initialQuota);
  const [validationError, setValidationError] = React.useState('');
  const [submittedParams, setSubmittedParams] = React.useState(() =>
    route.params?.trainId &&
    route.params?.from &&
    route.params?.to &&
    initialDate
      ? {
          trainId: resolveTrainCode(route.params.trainId),
          from: resolveStationCode(route.params.from),
          to: resolveStationCode(route.params.to),
          date: initialDate,
          travelClass: initialTravelClass,
          quota: initialQuota,
        }
      : undefined,
  );
  const {
    data: availability,
    loading,
    error,
    refresh,
  } = useSeatAvailability(submittedParams ?? {}, { skipEmpty: true });
  const previewRows = route.params?.previewRows ?? [];
  const displayRows =
    isCompact && previewRows.length ? previewRows : availability?.rows ?? [];
  const firstColumnHeader = displayRows.some(row =>
    isAvailabilityDateLabel(row.classCode),
  )
    ? t('date')
    : t('class');
  const displayTrainId =
    availability?.trainId || resolveTrainCode(route.params?.trainId) || '';
  const displayTrainName =
    availability?.trainName ||
    route.params?.trainName ||
    (displayTrainId ? '' : '');
  const compactRoute = [
    route.params?.from && route.params?.to
      ? `${resolveStationCode(route.params.from)} -> ${resolveStationCode(
          route.params.to,
        )}`
      : '',
    initialDate,
  ]
    .filter(Boolean)
    .join(' · ');
  const resultFromCode =
    submittedParams?.from || resolveStationCode(from) || '';
  const resultToCode = submittedParams?.to || resolveStationCode(to) || '';
  const resultDate = submittedParams?.date || date;
  const resultBaseDate = parseDdMmYyyy(resultDate);
  const resultDateItems = Array.from({ length: 6 }, (_, index) =>
    addDays(resultBaseDate, index),
  );
  const resultFromCity =
    availability?.route?.split(' -> ')[0] ||
    routeCityName(resultFromCode || from);
  const resultToCity =
    availability?.route?.split(' -> ')[1]?.split(' · ')[0] ||
    routeCityName(resultToCode || to);

  const submitAvailability = () => {
    const nextTrainId = resolveTrainCode(trainId);
    const nextFrom = resolveStationCode(from);
    const nextTo = resolveStationCode(to);
    const nextDate = date.trim();

    if (!nextTrainId) {
      setValidationError(t('trainRequired'));
      return;
    }

    if (!nextFrom || !nextTo || !nextDate) {
      setValidationError(t('fromToDateRequired'));
      return;
    }

    if (isPastJourneyDate(nextDate)) {
      setValidationError('Please select today or a future journey date.');
      return;
    }

    setValidationError('');
    setSubmittedParams({
      trainId: nextTrainId,
      from: nextFrom,
      to: nextTo,
      date: nextDate,
      travelClass: (travelClass || 'SL').trim(),
      quota: (quota || 'GN').trim(),
    });
  };

  const submitAvailabilityForDate = (nextDate: string) => {
    const nextTrainId = resolveTrainCode(trainId) || submittedParams?.trainId;
    const nextFrom = resolveStationCode(from) || submittedParams?.from;
    const nextTo = resolveStationCode(to) || submittedParams?.to;

    if (!nextTrainId || !nextFrom || !nextTo) {
      return;
    }

    setDate(nextDate);
    setValidationError('');
    setSubmittedParams({
      trainId: nextTrainId,
      from: nextFrom,
      to: nextTo,
      date: nextDate,
      travelClass: (travelClass || submittedParams?.travelClass || 'SL').trim(),
      quota: (quota || submittedParams?.quota || 'GN').trim(),
    });
  };

  return (
    <Screen  padded={false}
          backgroundTopColor={colors.primaryButtonColor}
          backgroundBottomColor={colors.soft}
          backgroundTopRatio={0.25}>
      <Header
        title={t('seatAvailability')}
        subtitle={
          submittedParams
            ? `${resultFromCode} -> ${resultToCode} · ${resultDate}`
            : undefined
        }
        onBack={navigation.goBack}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
      >
        {!isCompact ? (
          <Card style={styles.formCard}>
            <Text style={styles.label}>{t('trainNumberOrName')}</Text>
            <TrainAutocompleteInput
              placeholder={t('trainNumberOrName')}
              value={trainId}
              onChangeText={setTrainId}
              icon={trainIcon}
            />
            <Text style={styles.label}>{t('fromStation')}</Text>
            <StationAutocompleteInput
              placeholder={t('stationCodeOrName')}
              value={from}
              onChangeText={setFrom}
              icon={stationIcon}
            />
            <Text style={styles.label}>{t('toStation')}</Text>
            <StationAutocompleteInput
              placeholder={t('stationCodeOrName')}
              value={to}
              onChangeText={setTo}
              icon={stationIcon}
            />
            <Text style={styles.label}>{t('journeyDate')}</Text>
            <DatePickerField
              placeholder="DD-MM-YYYY"
              value={date}
              onChangeText={setDate}
              icon={calendarIcon}
            />
            <OptionSelector
              label={t('class')}
              options={travelClassOptions}
              value={travelClass}
              onChange={setTravelClass}
            />
            <OptionSelector
              label={t('quota')}
              options={quotaOptions}
              value={quota}
              onChange={setQuota}
            />
            <PrimaryButton
              title={t('availability')}
              onPress={submitAvailability}
            />
          </Card>
        ) : null}
        <StatusBlock
          loading={loading && !displayRows.length}
          error={
            isCompact && displayRows.length
              ? undefined
              : validationError || error
          }
          empty={
            !loading &&
            !validationError &&
            !error &&
            submittedParams &&
            !availability &&
            !displayRows.length
              ? t('noSeatAvailability')
              : undefined
          }
        />
        {displayRows.length ? (
          <View
            style={[
              styles.availabilityResultWrap,
              isCompact && styles.compactAvailabilityCard,
            ]}
          >
            <View style={styles.resultsHero}>
              <View style={styles.availabilityTitleWrap}>
                <Text style={styles.resultsRoute}>
                  {resultFromCode} to {resultToCode} · {resultDate}
                </Text>
                <Text style={styles.resultsTitle} numberOfLines={1}>
                  {resultFromCity} to {resultToCity}
                </Text>
              </View>
            </View>
            <View style={styles.datePanel}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.availabilityDateRow}
              >
                {resultDateItems.map(item => {
                  const itemDate = formatDdMmYyyy(item);
                  const active = itemDate === resultDate;

                  return (
                    <Pressable
                      key={item.toISOString()}
                      accessibilityRole="button"
                      onPress={() => submitAvailabilityForDate(itemDate)}
                      style={[styles.dateItem, active && styles.activeDateItem]}
                    >
                      <Text
                        style={[
                          styles.dateText,
                          active && styles.activeDateText,
                        ]}
                      >
                        {formatLocalizedShortDate(item, t)}
                      </Text>
                      <Text style={styles.availabilityDateHint}>
                        {t('check')}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
            <View style={styles.availabilityHeroCard}>
              <View style={styles.availabilityHeroTop}>
                <View style={styles.availabilityTitleWrap}>
                  {displayTrainId ? (
                    <Text style={styles.trainTitle} numberOfLines={1}>
                      {displayTrainId}
                      {displayTrainName ? ` · ${displayTrainName}` : ''}
                    </Text>
                  ) : null}
                  <Text style={styles.availabilityRoute} numberOfLines={2}>
                    {availability?.route ?? compactRoute}
                  </Text>
                </View>
                {availability?.fare ? (
                  <View style={styles.fareBadge}>
                    <Text style={styles.fareLabel}>{t('fare')}</Text>
                    <Text style={styles.fareValue}>{availability.fare}</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.availabilityMetaRow}>
                {availability?.travelClass ? (
                  <Text style={styles.availabilityMetaChip}>
                    {availability.travelClass}
                  </Text>
                ) : null}
                {availability?.quota ? (
                  <Text style={styles.availabilityMetaChip}>
                    {availability.quota}
                  </Text>
                ) : null}
                {availability?.distance ? (
                  <Text style={styles.availabilityMetaChip}>
                    {availability.distance} km
                  </Text>
                ) : null}
              </View>
            </View>
            <View
              style={[
                styles.availabilityTable,
                isCompact && styles.compactTable,
              ]}
            >
              <View style={styles.availabilityTableHead}>
                <Text style={styles.dateCell}>{firstColumnHeader}</Text>
                <Text style={styles.availableCell}>{t('availability')}</Text>
                <Text style={styles.chanceHeaderCell}>{t('chance')}</Text>
              </View>
              {displayRows.map((row, index) => (
                <View
                  key={`${row.classCode}-${row.available}-${row.status}-${index}`}
                  style={styles.availabilityTableRow}
                >
                  <Text style={styles.dateCellStrong} numberOfLines={1}>
                    {row.classCode}
                  </Text>
                  <Text style={styles.availableCellStrong} numberOfLines={1}>
                    {translateStatusText(row.available, t)}
                  </Text>
                  <View style={styles.chanceCell}>
                    <Pill
                      label={translateStatusText(row.status, t)}
                      tone={row.tone}
                    />
                  </View>
                </View>
              ))}
            </View>
            <View style={styles.updatedRow}>
              <Text style={styles.updatedInline}>
                {t('lastUpdated')}:{' '}
                {translateOperationalText(
                  availability?.lastUpdated ?? t('justNow'),
                  t,
                )}
              </Text>
              <Pressable
                accessibilityRole="button"
                disabled={loading}
                onPress={refresh}
                style={[
                  styles.inlineReloadButton,
                  loading && styles.disabledReloadButton,
                ]}
              >
                <AnimatedReloadIcon
                  spinning={loading}
                  style={styles.reloadImage}
                />
              </Pressable>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
