import React from 'react';
import { Image, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { Header, Screen } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  coachLayoutKind,
  localizedCoachTypeName,
  parseCoachPosition,
  SeatLayout,
  StackProps,
  styles,
  trainCoachIcon,
} from './shared';

export function CoachLayoutScreen({
  navigation,
  route,
}: StackProps<'CoachLayout'>) {
  const { t } = useLanguage();
  const coaches = React.useMemo(() => {
    const parsed = parseCoachPosition(route.params?.coachPosition);
    return parsed.length
      ? parsed
      : [
          'SLRD',
          'GEN',
          'GEN',
          'S4',
          'S3',
          'S2',
          'S1',
          'PC',
          'A2',
          'A1',
          'H1',
          'B8',
          'B7',
        ];
  }, [route.params?.coachPosition]);
  const initialCoach =
    route.params?.selectedCoach && coaches.includes(route.params.selectedCoach)
      ? route.params.selectedCoach
      : coaches.find(coach => !['L', 'SLR'].includes(coach.toUpperCase())) ??
        coaches[0];
  const [selectedCoach, setSelectedCoach] = React.useState(initialCoach);
  const layoutKind = coachLayoutKind(selectedCoach);
  const title = `${selectedCoach} - ${localizedCoachTypeName(
    selectedCoach,
    t,
  )}`;

  React.useEffect(() => {
    setSelectedCoach(initialCoach);
  }, [initialCoach]);

  const shareCoach = () => {
    Share.share({
      message: [
        title,
        route.params?.trainId
          ? `${route.params.trainId} - ${route.params.trainName || ''}`.trim()
          : undefined,
        `Coach position: ${coaches.join(' ')}`,
      ]
        .filter(Boolean)
        .join('\n'),
    }).catch(() => undefined);
  };

  return (
    <Screen padded={false}>
      <Header
        title={title}
        subtitle={
          route.params?.trainId
            ? `${route.params.trainId} - ${route.params.trainName || ''}`
            : undefined
        }
        onBack={navigation.goBack}
        right={
          <Pressable
            accessibilityRole="button"
            onPress={shareCoach}
            style={styles.coachShareButton}
          >
            <Text style={styles.coachShareText}>{t('share')}</Text>
          </Pressable>
        }
      />
      <View style={styles.coachStripWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.coachStrip}
        >
          {coaches.map((coach, index) => {
            const active = coach === selectedCoach;

            return (
              <Pressable
                key={`${coach}-${index}`}
                accessibilityRole="button"
                style={styles.coachItem}
                onPress={() => setSelectedCoach(coach)}
              >
                <Text
                  style={[styles.coachCode, active && styles.activeCoachCode]}
                >
                  {coach}
                </Text>
                <Image source={trainCoachIcon} style={styles.coachCarImage} />
                <Text
                  style={[styles.coachIndex, active && styles.activeCoachIndex]}
                >
                  {index + 1}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <ScrollView
        contentContainerStyle={styles.coachLayoutContent}
        showsVerticalScrollIndicator={false}
      >
        {layoutKind === 'pantry' ||
        layoutKind === 'general' ||
        layoutKind === 'luggage' ||
        layoutKind === 'utility' ? (
          <View style={styles.specialCoachEmpty}>
            <Text style={styles.specialCoachIcon}>
              {layoutKind === 'pantry'
                ? 'PANTRY'
                : layoutKind === 'general'
                ? 'GEN'
                : layoutKind === 'utility'
                ? 'UTILITY'
                : 'LUGGAGE'}
            </Text>
            <Text style={styles.specialCoachTitle}>
              {localizedCoachTypeName(selectedCoach, t)}
            </Text>
          </View>
        ) : layoutKind === 'unknown' ? (
          <View style={styles.unavailableCoach}>
            <Text style={styles.unavailableCoachText}>
              {t('seatLayoutUnavailable')}
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.coachWarning}>{t('coachPositionWarning')}</Text>
            <SeatLayout kind={layoutKind} />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
