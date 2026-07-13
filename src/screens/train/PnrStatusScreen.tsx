import React from 'react';
import { Image, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { useAuth } from '../../auth/AuthContext';
import {
  Card,
  Header,
  PrimaryButton,
  Screen,
  SearchInput,
} from '../../components/ui';
import { usePnrStatus } from '../../hooks/useRailwayData';
import { useLanguage } from '../../i18n/LanguageContext';
import { getPnrStatus, type PnrStatus } from '../../services/railwayService';
import {
  getRecentPnrSearches,
  saveRecentPnrSearch,
  type RecentPnrSearch,
} from '../../services/recentSearchService';
import {
  Passenger,
  AnimatedReloadIcon,
  PnrActionButton,
  pnrSummaryLabel,
  preferredCoachForClass,
  reloadIcon,
  seatAvailabilityIcon,
  shareIcon,
  StackProps,
  stationIcon,
  StatusBlock,
  styles,
  translateStatusText,
} from './shared';
import { colors } from '../../theme/colors';

export function PnrStatusScreen({
  navigation,
  route,
}: StackProps<'PnrStatus'>) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [pnr, setPnr] = React.useState(route.params?.pnr ?? '');
  const [submittedPnr] = React.useState('');
  const [validationError, setValidationError] = React.useState('');
  const [recentPnrs, setRecentPnrs] = React.useState<RecentPnrSearch[]>([]);
  const [refreshingRecentPnr, setRefreshingRecentPnr] = React.useState('');
  const {
    data: pnrStatus,
    loading,
    error,
    refresh,
  } = usePnrStatus(submittedPnr, { skipEmpty: true });
  const waitlistedCount =
    pnrStatus?.passengers.filter(passenger =>
      /(?:WL|WAIT|TQWL|GNWL|PQWL|RLWL)/i.test(
        passenger.currentStatus || passenger.status,
      ),
    ).length ?? 0;
  const pnrStatusLabel = pnrStatus?.chartPrepared
    ? pnrSummaryLabel(waitlistedCount, pnrStatus.chartPrepared, t)
    : pnrSummaryLabel(waitlistedCount, pnrStatus?.chartPrepared, t);
  const pnrMeta = pnrStatus
    ? [
        pnrStatus.travelClass
          ? `${t('class')} ${pnrStatus.travelClass}`
          : undefined,
        pnrStatus.quota ? `${t('quota')} ${pnrStatus.quota}` : undefined,
        pnrStatus.fare,
        pnrStatus.platform
          ? `${t('platform')} ${pnrStatus.platform}`
          : undefined,
      ].filter(Boolean)
    : [];

  const submitPnr = () => {
    const nextPnr = pnr.trim();
    if (!nextPnr) {
      setValidationError(t('pnrRequired'));
      return;
    }

    setValidationError('');
    saveRecentPnrSearch(user?.uid, { pnr: nextPnr }).catch(() => undefined);
    navigation.navigate('PnrDetails', { pnr: nextPnr });
  };
  const savePnrSnapshot = React.useCallback(
    (status: PnrStatus) =>
      saveRecentPnrSearch(user?.uid, {
        pnr: status.pnr,
        trainNo: status.trainNo,
        trainName: status.trainName,
        from: status.from,
        to: status.to,
        fromCode: status.from?.match(/\(([A-Z0-9]+)\)/)?.[1],
        toCode: status.to?.match(/\(([A-Z0-9]+)\)/)?.[1],
        journeyDate: status.destinationDate || status.journeyDate,
        departureTime: status.departureTime,
        travelClass: status.travelClass,
        quota: status.quota,
        platform: status.platform,
        chartPrepared: status.chartPrepared,
        coachPosition: status.coachPosition,
        passengerStatuses: status.passengers.map(
          passenger => passenger.currentStatus || passenger.status,
        ),
      }),
    [user?.uid],
  );
  const refreshRecentCard = (item: RecentPnrSearch) => {
    setRefreshingRecentPnr(item.pnr);
    getPnrStatus(item.pnr, { forceRefresh: true })
      .then(status => savePnrSnapshot(status))
      .then(setRecentPnrs)
      .catch(() => undefined)
      .finally(() => setRefreshingRecentPnr(''));
  };
  const shareRecentCard = (item: RecentPnrSearch) => {
    Share.share({
      message: [
        `${item.fromCode || '---'}        ${
          item.departureTime
            ? `${t('today')} ${item.departureTime}`
            : t('recentPnr')
        }        ${item.toCode || '---'}`,
        [item.trainNo, item.trainName].filter(Boolean).join(' - ') ||
          t('pnrSearch'),
        `PNR ${item.pnr}`,
        item.chartPrepared === undefined
          ? undefined
          : item.chartPrepared
          ? t('chartPrepared')
          : t('chartNotPrepared'),
        t('updatedFewSecondsAgo'),
        ...(item.passengerStatuses ?? []).map(status =>
          translateStatusText(status.replace(/\s+/g, ' - '), t),
        ),
      ]
        .filter(Boolean)
        .join('\n'),
    }).catch(() => undefined);
  };
  const sharePnr = () => {
    if (!pnrStatus) {
      return;
    }

    const passengerLines = pnrStatus.passengers
      .map(
        passenger =>
          `P${passenger.number}: ${
            passenger.currentStatus || passenger.status
          }`,
      )
      .join('\n');

    Share.share({
      message: [
        `PNR ${pnrStatus.pnr}`,
        `${pnrStatus.trainNo || ''} ${pnrStatus.trainName || ''}`.trim(),
        `${pnrStatus.from || '--'} -> ${pnrStatus.to || '--'}`,
        `Journey: ${pnrStatus.journeyDate || '--'} ${
          pnrStatus.departureTime || ''
        }`.trim(),
        passengerLines,
      ]
        .filter(Boolean)
        .join('\n'),
    }).catch(() => undefined);
  };

  React.useEffect(() => {
    getRecentPnrSearches(user?.uid)
      .then(setRecentPnrs)
      .catch(() => undefined);
  }, [user?.uid]);

  React.useEffect(() => {
    if (!pnrStatus?.pnr) {
      return;
    }

    savePnrSnapshot(pnrStatus)
      .then(setRecentPnrs)
      .catch(() => undefined);
  }, [pnrStatus, savePnrSnapshot]);

  return (
    <Screen 
     padded={false}
          backgroundTopColor={colors.primaryButtonColor}
          backgroundBottomColor={colors.soft}
          backgroundTopRatio={0.25}>
      <Header title={t('pnrStatus')} onBack={navigation.goBack} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.pnrcard]}>
        <Text style={styles.label}>{t('enterPnrNumber')}</Text>
        <SearchInput
          placeholder={t('pnrNumber')}
          value={pnr}
          onChangeText={setPnr}
          keyboardType="number-pad"
        />
        <PrimaryButton title={t('checkStatus')} onPress={submitPnr} />
        </View>
        {recentPnrs.length ? (
          <View style={styles.recentPnrList}>
            {recentPnrs.map(item => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                style={styles.recentPnrCard}
                onPress={() => {
                  setPnr(item.pnr);
                  setValidationError('');
                  navigation.navigate('PnrDetails', { pnr: item.pnr });
                }}
              >
                <View style={styles.recentRouteHeader}>
                  <Text style={styles.recentRouteCode}>
                    {item.fromCode ||
                      item.from?.match(/\(([A-Z0-9]+)\)/)?.[1] ||
                      '---'}
                  </Text>
                  <Text style={styles.recentRouteTime}>
                    {item.departureTime
                      ? `${t('today')} ${item.departureTime}`
                      : t('recentPnr')}
                  </Text>
                  <Text style={styles.recentRouteCode}>
                    {item.toCode ||
                      item.to?.match(/\(([A-Z0-9]+)\)/)?.[1] ||
                      '---'}
                  </Text>
                </View>
                <View style={styles.recentPnrBody}>
                  {/* <View style={styles.recentAccent} /> */}
                  <View style={styles.recentPnrMain}>
                    <Text style={styles.recentTrainName} numberOfLines={1}>
                      {[item.trainNo, item.trainName]
                        .filter(Boolean)
                        .join(' - ') || t('pnrSearch')}
                    </Text>
                    <Text style={styles.recentPnrLine}>PNR {item.pnr}</Text>
                    <Text style={styles.recentPnrLine}>
                      {item.chartPrepared
                        ? t('chartPrepared')
                        : t('chartNotPrepared')}
                    </Text>
                    <Text style={styles.recentUpdated}>
                      {t('updatedFewSecondsAgo')}
                    </Text>
                    {item.passengerStatuses?.length ? (
                      <View style={styles.recentStatusRow}>
                        {item.passengerStatuses.map((status, index) => (
                          <Text
                            key={`${status}-${index}`}
                            style={styles.recentStatusChip}
                          >
                            {translateStatusText(
                              status.replace(/\s+/g, ' - '),
                              t,
                            )}
                          </Text>
                        ))}
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.recentActionRail}>
                    <Pressable
                      accessibilityRole="button"
                      disabled={refreshingRecentPnr === item.pnr}
                      onPress={() => refreshRecentCard(item)}
                      style={[
                        styles.recentActionButton,
                        refreshingRecentPnr === item.pnr &&
                          styles.disabledReloadButton,
                      ]}
                    >
                      <AnimatedReloadIcon
                        spinning={refreshingRecentPnr === item.pnr}
                        style={styles.recentActionImage}
                      />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        navigation.navigate('CoachLayout', {
                          trainId: item.trainNo,
                          trainName: item.trainName,
                          coachPosition: item.coachPosition,
                          selectedCoach: preferredCoachForClass(
                            item.travelClass,
                            item.coachPosition,
                          ),
                        })
                      }
                      style={styles.recentActionButton}
                    >
                      <Image
                        source={seatAvailabilityIcon}
                        style={styles.recentActionImage}
                      />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      disabled={!item.trainNo}
                      onPress={() =>
                      navigation.navigate('LiveStatus', {
                        trainId: item.trainNo,
                        date: item.journeyDate,
                        from: item.fromCode || item.from,
                        to: item.toCode || item.to,
                      })
                      }
                      style={[
                        styles.recentActionButton,
                        !item.trainNo && styles.disabledReloadButton,
                      ]}
                    >
                      <Image
                        source={stationIcon}
                        style={styles.recentActionImage}
                      />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => shareRecentCard(item)}
                      style={styles.recentActionButton}
                    >
                      <Image
                        source={shareIcon}
                        style={styles.recentActionImage}
                      />
                    </Pressable>
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
        <StatusBlock
          loading={loading}
          error={validationError || error}
          empty={
            !loading && !validationError && !error && submittedPnr && !pnrStatus
              ? t('noPnrStatus')
              : undefined
          }
        />
        {pnrStatus ? (
          <>
            <Card style={styles.pnrCard}>
              <View style={styles.pnrHero}>
                <View style={styles.pnrHeroTop}>
                  <View style={styles.flex}>
                    <Text style={styles.pnrEyebrow}>PNR {pnrStatus.pnr}</Text>
                    <Text style={styles.pnrTrainTitle} numberOfLines={2}>
                      {pnrStatus.trainNo ? `${pnrStatus.trainNo} · ` : ''}
                      {pnrStatus.trainName || t('trainStatusFallback')}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.pnrStatusPill,
                      waitlistedCount > 0 && styles.pnrWarningPill,
                    ]}
                  >
                    <Text
                      style={[
                        styles.pnrStatusPillText,
                        waitlistedCount > 0 && styles.pnrWarningPillText,
                      ]}
                    >
                      {pnrStatusLabel}
                    </Text>
                  </View>
                </View>

                <View style={styles.pnrJourneyPanel}>
                  <View style={styles.flex}>
                    <Text style={styles.summaryLabel}>{t('boarding')}</Text>
                    <Text style={styles.pnrStationText} numberOfLines={2}>
                      {pnrStatus.from || '--'}
                    </Text>
                    <Text style={styles.pnrTimeText}>
                      {pnrStatus.departureTime || '--:--'} ·{' '}
                      {pnrStatus.journeyDate || '--'}
                    </Text>
                  </View>
                  <View style={styles.pnrJourneyLine}>
                    <View style={styles.pnrJourneyDot} />
                    <View style={styles.pnrJourneyBar} />
                    <View style={styles.pnrJourneyDot} />
                  </View>
                  <View style={[styles.flex, styles.rightTime]}>
                    <Text style={styles.summaryLabel}>{t('destination')}</Text>
                    <Text style={styles.pnrStationText} numberOfLines={2}>
                      {pnrStatus.to || '--'}
                    </Text>
                    <Text style={styles.pnrTimeText}>
                      {pnrStatus.arrivalTime || '--:--'} ·{' '}
                      {pnrStatus.destinationDate ||
                        pnrStatus.journeyDate ||
                        '--'}
                    </Text>
                  </View>
                </View>

                <View style={styles.pnrMetaGrid}>
                  {pnrMeta.map(item => (
                    <Text key={item} style={styles.pnrMetaChip}>
                      {item}
                    </Text>
                  ))}
                  {pnrStatus.duration ? (
                    <Text style={styles.pnrMetaChip}>{pnrStatus.duration}</Text>
                  ) : null}
                </View>
                <View style={styles.pnrActionRow}>
                  <PnrActionButton
                    label={t('update')}
                    icon={reloadIcon}
                    disabled={loading}
                    spinning={loading}
                    onPress={refresh}
                  />
                  <PnrActionButton
                    label={t('seats')}
                    icon={seatAvailabilityIcon}
                    onPress={() =>
                      navigation.navigate('CoachLayout', {
                        trainId: pnrStatus.trainNo,
                        trainName: pnrStatus.trainName,
                        coachPosition: pnrStatus.coachPosition,
                        selectedCoach: preferredCoachForClass(
                          pnrStatus.travelClass,
                          pnrStatus.coachPosition,
                        ),
                      })
                    }
                  />
                  <PnrActionButton
                    label={t('live')}
                    icon={stationIcon}
                    disabled={!pnrStatus.trainNo}
                    onPress={() =>
                      navigation.navigate('LiveStatus', {
                        trainId: pnrStatus.trainNo,
                        date: pnrStatus.journeyDate,
                        from: pnrStatus.from,
                        to: pnrStatus.to,
                      })
                    }
                  />
                  <PnrActionButton
                    label={t('share')}
                    icon={shareIcon}
                    onPress={sharePnr}
                  />
                </View>
              </View>

              <View style={styles.passengerSectionHeader}>
                <Text style={styles.sectionTitle}>{t('passengerDetails')}</Text>
                <Text style={styles.muted}>
                  {pnrStatus.passengers.length}{' '}
                  {pnrStatus.passengers.length === 1
                    ? t('passengerCountOne')
                    : t('passengerCount')}
                </Text>
              </View>
              {pnrStatus.passengers.map(passenger => (
                <Passenger
                  key={`${passenger.number}-${passenger.name}`}
                  number={passenger.number}
                  name={passenger.name}
                  status={translateStatusText(passenger.status, t)}
                  seat={passenger.seat}
                  bookingStatus={passenger.bookingStatus}
                  currentStatus={passenger.currentStatus}
                  warning={passenger.warning}
                />
              ))}
              {pnrStatus.informationMessage ? (
                <Text style={styles.pnrInfo}>
                  {translateStatusText(pnrStatus.informationMessage, t)}
                </Text>
              ) : null}
            </Card>
            <Card style={styles.probabilityCard}>
              <Text style={styles.summaryLabel}>
                {pnrStatus.hasConfirmationProbability
                  ? t('confirmationProbability')
                  : t('finalStatus')}
              </Text>
              {pnrStatus.hasConfirmationProbability ? (
                <>
                  <Text style={styles.percent}>
                    {pnrStatus.confirmationProbability}%
                  </Text>
                  <Text style={styles.probabilityHint}>
                    {pnrStatus.confirmationProbability >= 70
                      ? t('highChance')
                      : t('statusRiskRemains')}
                  </Text>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${pnrStatus.confirmationProbability}%` },
                      ]}
                    />
                  </View>
                </>
              ) : (
                <>
                  <Text
                    style={[
                      styles.percent,
                      waitlistedCount > 0 && styles.orangeText,
                    ]}
                  >
                    {pnrStatusLabel}
                  </Text>
                  <Text style={styles.probabilityHint}>
                    {t('probabilityUnavailable')}
                  </Text>
                </>
              )}
            </Card>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
