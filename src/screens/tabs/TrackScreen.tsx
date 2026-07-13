import React from 'react';
import { ScrollView, Text } from 'react-native';
import { TrainAutocompleteInput } from '../../components/TrainAutocompleteInput';
import { Card, PrimaryButton, Screen, SearchInput } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import { resolveTrainCode } from '../../services/railwayReferenceService';
import { styles, TabProps, trainIcon } from './shared';
import { colors } from '../../theme/colors';

export function TrackScreen({ navigation }: TabProps<'Track'>) {
  const { t } = useLanguage();
  const [train, setTrain] = React.useState('');
  const [pnr, setPnr] = React.useState('');
  const [trainError, setTrainError] = React.useState('');
  const [pnrError, setPnrError] = React.useState('');
  const openLiveStatus = () => {
    const trainId = resolveTrainCode(train);
    if (!trainId) {
      setTrainError(t('trainRequired'));
      return;
    }

    setTrainError('');
    navigation.navigate('LiveStatus', { trainId });
  };
  const openPnrStatus = () => {
    const nextPnr = pnr.trim();
    if (!nextPnr) {
      setPnrError(t('pnrRequired'));
      return;
    }

    setPnrError('');
    navigation.navigate('PnrStatus', { pnr: nextPnr });
  };

  return (
    <Screen
    // padded={false}
              backgroundTopColor={colors.primaryButtonColor}
              backgroundBottomColor={colors.soft}
              backgroundTopRatio={0.2}
    >
      <ScrollView
        contentContainerStyle={styles.gapContent}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.title,{color: colors.soft}]}>{t('trackJourney')}</Text>
        <Card style={styles.gap}>
          <TrainAutocompleteInput
            placeholder={t('trainNumberOrName')}
            value={train}
            onChangeText={setTrain}
            icon={trainIcon}
          />
          <PrimaryButton title={t('trackLive')} onPress={openLiveStatus} />
          {trainError ? (
            <Text style={styles.errorText}>{trainError}</Text>
          ) : null}
        </Card>
        <Card style={styles.gap}>
          <Text style={styles.sectionTitle}>{t('quickPnrCheck')}</Text>
          <SearchInput
            placeholder={t('pnrNumber')}
            value={pnr}
            onChangeText={setPnr}
            keyboardType="number-pad"
          />
          <PrimaryButton title={t('viewPnrStatus')} onPress={openPnrStatus} />
          {pnrError ? <Text style={styles.errorText}>{pnrError}</Text> : null}
        </Card>
      </ScrollView>
    </Screen>
  );
}
