import React from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { StationAutocompleteInput } from '../../components/StationAutocompleteInput';
import {
  Card,
  DatePickerField,
  PrimaryButton,
  Screen,
} from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import { resolveStationCode } from '../../services/railwayReferenceService';
import {
  calendarIcon,
  formatToday,
  stationIcon,
  styles,
  swapIcon,
  TabProps,
} from './shared';

export function SearchScreen({ navigation }: TabProps<'Search'>) {
  const { t } = useLanguage();
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [date, setDate] = React.useState(formatToday);
  const [validationError, setValidationError] = React.useState('');

  const submitSearch = () => {
    const nextFrom = resolveStationCode(from);
    const nextTo = resolveStationCode(to);
    const nextDate = date.trim();

    if (!nextFrom || !nextTo || !nextDate) {
      setValidationError(t('sourceDestinationDateRequired'));
      return;
    }

    setValidationError('');
    navigation.navigate('SearchResults', {
      from: nextFrom,
      to: nextTo,
      date: nextDate,
    });
  };

  const swapStations = () => {
    setFrom(to);
    setTo(from);
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.gapContent}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>{t('searchTrains')}</Text>
        <Card style={styles.gap}>
          <View style={styles.stationFields}>
            <StationAutocompleteInput
              placeholder={t('from')}
              value={from}
              onChangeText={setFrom}
              icon={stationIcon}
            />
            <Pressable
              accessibilityRole="button"
              onPress={swapStations}
              style={styles.swapButton}
            >
              <Image source={swapIcon} style={styles.swapIcon} />
            </Pressable>
            <StationAutocompleteInput
              placeholder={t('to')}
              value={to}
              onChangeText={setTo}
              icon={stationIcon}
            />
          </View>
          <DatePickerField
            placeholder={t('date')}
            value={date}
            onChangeText={setDate}
            icon={calendarIcon}
          />
          <PrimaryButton title={t('searchTrains')} onPress={submitSearch} />
          {validationError ? (
            <Text style={styles.errorText}>{validationError}</Text>
          ) : null}
        </Card>
        <Text style={styles.sectionTitle}>{t('popularRoutes')}</Text>
        <View style={styles.listRow}>
          <Text style={styles.body}>{t('popularRoutesUnavailable')}</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}
