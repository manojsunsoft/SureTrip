import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useAuth } from '../../auth/AuthContext';
import { Header, Pill, Screen } from '../../components/ui';
import {
  useLiveTrainStatus,
  useSeatAvailability,
  useTrainDetails,
} from '../../hooks/useRailwayData';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import { resolveStationCode } from '../../services/railwayReferenceService';
import { saveRecentTrainSearch } from '../../services/recentSearchService';
import {
  AnimatedReloadIcon,
  availabilityStatusLabel,
  availabilityTone,
  availabilityValueLabel,
  resolveTimelineCurrentStation,
  StackProps,
  StatusBlock,
  styles,
  Timeline,
  trainClassesForDetails,
  translateOperationalText,
  translateStatusText,
} from './shared';
import { colors } from '../../theme/colors';

const isAvailabilityDateLabel = (value: string) =>
  /^(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{4}[-/]\d{1,2}[-/]\d{1,2})$/.test(
    value.trim(),
  );

export function TrainDetailsScreen({
  navigation,
  route,
}: StackProps<'TrainDetails'>) {
  const {
    data: train,
    loading,
    error,
  } = useTrainDetails(route.params?.trainId);
  const { data: liveStatus } = useLiveTrainStatus(route.params?.trainId, {
    skipEmpty: true,
    date: route.params?.date,
  });
  const { t } = useLanguage();
  const { user } = useAuth();
  const tabs: TranslationKey[] = ['route', 'availability', 'fare'];
  const [activeTab, setActiveTab] = React.useState<TranslationKey>('route');
  const detailSeatParams = React.useMemo(
    () => ({
      trainId: route.params?.trainId,
      from: route.params?.from,
      to: route.params?.to,
      date: route.params?.date,
      travelClass: route.params?.travelClass || 'SL',
      quota: route.params?.quota || 'GN',
    }),
    [
      route.params?.date,
      route.params?.from,
      route.params?.quota,
      route.params?.to,
      route.params?.trainId,
      route.params?.travelClass,
    ],
  );
  const {
    data: detailAvailability,
    loading: detailAvailabilityLoading,
    error: detailAvailabilityError,
    refresh: refreshDetailAvailability,
  } = useSeatAvailability(detailSeatParams, { skipEmpty: true });
  const detailClasses = trainClassesForDetails(train, route.params?.classes);
  const fareRows = detailClasses.filter(item => item.fare || item.status);
  const detailAvailabilityPreviewRows = detailClasses.map(item => ({
    classCode: item.label,
    available: availabilityValueLabel(item),
    status: availabilityStatusLabel(item),
    tone: availabilityTone(item),
  }));
  const detailAvailabilityRows = detailAvailability?.rows.length
    ? detailAvailability.rows
    : detailAvailabilityPreviewRows;
  const detailAvailabilityFirstHeader = detailAvailabilityRows.some(row =>
    isAvailabilityDateLabel(row.classCode),
  )
    ? t('date')
    : t('class');
  const timelineCurrentStation = React.useMemo(
    () =>
      train
        ? resolveTimelineCurrentStation(train.stops, liveStatus)
        : liveStatus?.currentStation,
    [liveStatus, train],
  );

  React.useEffect(() => {
    if (!train?.id) {
      return;
    }

    saveRecentTrainSearch(user?.uid, {
      trainId: train.id,
      trainName: train.name,
      runDate: route.params?.date,
      currentStation: liveStatus?.currentStation,
      nextStation: liveStatus?.nextStation,
      delay: liveStatus?.delay,
      runState: liveStatus?.runState,
    }).catch(() => undefined);
  }, [liveStatus, route.params?.date, train, user?.uid]);

  return (
    <Screen  padded={false}
              backgroundTopColor={colors.primaryButtonColor}
              backgroundBottomColor={colors.soft}
              backgroundTopRatio={0.25}>
      <Header
        title={train ? `${train.id} · ${train.name}` : t('route')}
        onBack={navigation.goBack}
      />
      <View style={styles.tabs}>
        {tabs.map(tab => (
          <Pressable
            key={tab}
            accessibilityRole="button"
            onPress={() => setActiveTab(tab)}
            style={styles.tabButton}
          >
            <Text style={[styles.tab, activeTab === tab && styles.activeTab]}>
              {t(tab)}
            </Text>
          </Pressable>
        ))}
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <StatusBlock
          loading={loading}
          error={error}
          empty={!loading && !error && !train ? t('noTrainDetails') : undefined}
        />
        {train && activeTab === 'route' ? (
          <>
            {train.stops.length ? (
              <Timeline
                stops={train.stops}
                currentStation={timelineCurrentStation}
              />
            ) : (
              <Text style={styles.muted}>{t('routeStopsUnavailable')}</Text>
            )}
            <View style={styles.summaryRow}>
              <View>
                <Text style={styles.summaryLabel}>{t('totalDistance')}</Text>
                <Text style={styles.summaryValue}>{train.distance}</Text>
              </View>
              <View>
                <Text style={styles.summaryLabel}>{t('totalDuration')}</Text>
                <Text style={styles.summaryValue}>{train.duration}</Text>
              </View>
            </View>
            {/* <ApiDetails fields={train.apiFields} /> */}
          </>
        ) : null}
        {activeTab === 'availability' ? (
          <View style={styles.availabilityResultWrap}>
            <Text style={styles.trainTitle}>{t('seatAvailability')}</Text>
            {detailAvailabilityError && !detailAvailabilityRows.length ? (
              <Text style={styles.errorText}>{detailAvailabilityError}</Text>
            ) : null}
            {detailAvailabilityRows.length ? (
              <>
                <Text style={styles.muted}>
                  {detailAvailability?.route ??
                    [
                      route.params?.from && route.params?.to
                        ? `${resolveStationCode(
                            route.params.from,
                          )} -> ${resolveStationCode(route.params.to)}`
                        : '',
                      route.params?.date,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                </Text>
                <View style={styles.table}>
                  <View style={styles.tableHead}>
                    <Text style={styles.cell1}>
                      {detailAvailabilityFirstHeader}
                    </Text>
                    <Text style={styles.cell2}>{t('available')}</Text>
                    <Text style={styles.cell3}>{t('status')}</Text>
                  </View>
                  {detailAvailabilityRows.map((row, index) => (
                    <View
                      key={`${row.classCode}-${row.available}-${row.status}-${index}`}
                      style={styles.tableRow}
                    >
                      <Text style={styles.cellStrong}>{row.classCode}</Text>
                      <Text style={styles.cell1}>
                        {translateStatusText(row.available, t)}
                      </Text>
                      <Pill
                        label={translateStatusText(row.status, t)}
                        tone={row.tone}
                      />
                    </View>
                  ))}
                </View>
                <View style={styles.updatedRow}>
                  <Text style={styles.updatedInline}>
                    {t('lastUpdated')}:{' '}
                    {translateOperationalText(
                      detailAvailability?.lastUpdated ?? t('justNow'),
                      t,
                    )}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    disabled={detailAvailabilityLoading}
                    onPress={refreshDetailAvailability}
                    style={[
                      styles.inlineReloadButton,
                      detailAvailabilityLoading && styles.disabledReloadButton,
                    ]}
                  >
                    <AnimatedReloadIcon
                      spinning={detailAvailabilityLoading}
                      style={styles.reloadImage}
                    />
                  </Pressable>
                </View>
              </>
            ) : (
              <Text style={styles.muted}>{t('seatAvailabilityMissing')}</Text>
            )}
          </View>
        ) : null}
        {activeTab === 'fare' ? (
          <View style={styles.availabilityResultWrap}>
            <Text style={styles.trainTitle}>{t('fare')}</Text>
            {fareRows.length ? (
              <View style={styles.table}>
                <View style={styles.tableHead}>
                  <Text style={styles.fareClassCell}>{t('class')}</Text>
                  <Text style={styles.fareStatusCell}>{t('status')}</Text>
                  <Text style={styles.fareAmountCell}>{t('fare')}</Text>
                </View>
                {fareRows.map(item => (
                  <View
                    key={`${item.label}-${item.quota}-${item.fare}-${item.status}`}
                    style={styles.tableRow}
                  >
                    <Text style={styles.fareClassValue}>{item.label}</Text>
                    <Text style={styles.fareStatusValue}>
                      {translateStatusText(item.status, t)}
                    </Text>
                    <Text style={styles.fareAmountValue}>
                      {item.fare ? `₹ ${item.fare}` : '--'}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.muted}>{t('fareDetailsMissing')}</Text>
            )}
          </View>
        ) : null}
        {/* Coach section is intentionally hidden for now.
        {activeTab === 'coach' ? (
          <View style={styles.availabilityResultWrap}>
            <Text style={styles.trainTitle}>{t('coach')}</Text>
            {coachFields.length ? (
              <ApiDetails fields={coachFields} />
            ) : (
              <Text style={styles.muted}>{t('coachCompositionMissing')}</Text>
            )}
          </View>
        ) : null} */}
      </ScrollView>
    </Screen>
  );
}
