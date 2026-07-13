import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useAuth } from '../../auth/AuthContext';
import { TrainAutocompleteInput } from '../../components/TrainAutocompleteInput';
import { Card, Header, PrimaryButton, Screen } from '../../components/ui';
import { useTrainDetails } from '../../hooks/useRailwayData';
import { useLanguage } from '../../i18n/LanguageContext';
import { resolveTrainCode } from '../../services/railwayReferenceService';
import { saveRecentTrainSearch } from '../../services/recentSearchService';
import { StackProps, StatusBlock, styles, Timeline, trainIcon } from './shared';
import { colors } from '../../theme/colors';

export function TrainScheduleScreen({
  navigation,
  route,
}: StackProps<'TrainSchedule'>) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [trainId, setTrainId] = React.useState(route.params?.trainId ?? '');
  const [submittedTrainId, setSubmittedTrainId] = React.useState(
    route.params?.trainId ?? '',
  );
  const [validationError, setValidationError] = React.useState('');
  const {
    data: train,
    loading,
    error,
  } = useTrainDetails(submittedTrainId, { skipEmpty: true });
  const totalStops = Math.max((train?.stops.length ?? 0) - 1, 0);

  const submitSchedule = () => {
    const nextTrainId = resolveTrainCode(trainId);
    if (!nextTrainId) {
      setValidationError(t('trainRequired'));
      return;
    }

    setValidationError('');
    setSubmittedTrainId(nextTrainId);
  };

  React.useEffect(() => {
    if (!train?.id) {
      return;
    }

    saveRecentTrainSearch(user?.uid, {
      trainId: train.id,
      trainName: train.name,
    }).catch(() => undefined);
  }, [train, user?.uid]);

  return (
    <Screen  padded={false}
          backgroundTopColor={colors.primaryButtonColor}
          backgroundBottomColor={colors.soft}
          backgroundTopRatio={0.25}>
      <Header title={t('trainSchedule')} onBack={navigation.goBack} />
      {/* <View style={styles.tabs}>
        <Text style={[styles.tab, styles.activeTab]}>
          {submittedTrainId || t('train')}
        </Text>
      </View> */}
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
      >
        <Card style={styles.formCard}>
          <Text style={styles.label}>{t('trainNumber')}</Text>
          <TrainAutocompleteInput
            placeholder={t('trainNumberOrName')}
            value={trainId}
            onChangeText={setTrainId}
            icon={trainIcon}
          />
          <PrimaryButton title={t('trainSchedule')} onPress={submitSchedule} />
        </Card>
        <StatusBlock
          loading={loading}
          error={validationError || error}
          empty={
            !loading && !validationError && !error && submittedTrainId && !train
              ? t('noSchedule')
              : undefined
          }
        />
        {train ? (
          <>
            {train.stops.length ? (
              <Timeline stops={train.stops} compact />
            ) : (
              <Text style={styles.muted}>{t('scheduleStopsUnavailable')}</Text>
            )}
            <View style={styles.summaryRow}>
              <Text style={styles.summaryValue}>
                {t('totalDuration')}: {train.duration}
              </Text>
              <Text style={styles.summaryValue}>
                {t('totalStops')}: {totalStops}
              </Text>
            </View>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
