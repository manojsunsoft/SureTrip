import React from 'react';
import { ScrollView, Share, Text, View } from 'react-native';
import { useAuth } from '../../auth/AuthContext';
import { Card, Header, Screen } from '../../components/ui';
import { usePnrStatus } from '../../hooks/useRailwayData';
import { useLanguage } from '../../i18n/LanguageContext';
import { saveRecentPnrSearch } from '../../services/recentSearchService';
import {
  Passenger,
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

export function PnrDetailsScreen({
  navigation,
  route,
}: StackProps<'PnrDetails'>) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const {
    data: pnrStatus,
    loading,
    error,
    refresh,
  } = usePnrStatus(route.params.pnr, { skipEmpty: true });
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

  const sharePnr = () => {
    if (!pnrStatus) {
      return;
    }

    Share.share({
      message: [
        `PNR ${pnrStatus.pnr}`,
        `${pnrStatus.trainNo || ''} ${pnrStatus.trainName || ''}`.trim(),
        `${pnrStatus.from || '--'} -> ${pnrStatus.to || '--'}`,
        ...pnrStatus.passengers.map(
          passenger =>
            `P${passenger.number}: ${translateStatusText(
              passenger.currentStatus || passenger.status,
              t,
            )}`,
        ),
      ]
        .filter(Boolean)
        .join('\n'),
    }).catch(() => undefined);
  };

  React.useEffect(() => {
    if (!pnrStatus?.pnr) {
      return;
    }

    saveRecentPnrSearch(user?.uid, {
      pnr: pnrStatus.pnr,
      trainNo: pnrStatus.trainNo,
      trainName: pnrStatus.trainName,
      from: pnrStatus.from,
      to: pnrStatus.to,
      fromCode: pnrStatus.from?.match(/\(([A-Z0-9]+)\)/)?.[1],
      toCode: pnrStatus.to?.match(/\(([A-Z0-9]+)\)/)?.[1],
      journeyDate: pnrStatus.destinationDate || pnrStatus.journeyDate,
      departureTime: pnrStatus.departureTime,
      travelClass: pnrStatus.travelClass,
      quota: pnrStatus.quota,
      platform: pnrStatus.platform,
      chartPrepared: pnrStatus.chartPrepared,
      coachPosition: pnrStatus.coachPosition,
      passengerStatuses: pnrStatus.passengers.map(
        passenger => passenger.currentStatus || passenger.status,
      ),
    }).catch(() => undefined);
  }, [pnrStatus, user?.uid]);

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
        <StatusBlock loading={loading} error={error} />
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
