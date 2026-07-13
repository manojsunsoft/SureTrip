import React from 'react';
import {Image, StatusBar, StyleSheet, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useLanguage} from '../i18n/LanguageContext';
import {RootStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'AppSplash'>;

const splashImage = require('../Assets/splash2.webp');
const suretripLogo = require('../Assets/icons/suretripLogo.webp');

export function SplashView() {
  const {t} = useLanguage();

  return (
    <View style={styles.container}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
      <Image source={splashImage} style={styles.splash} />
      <View style={styles.brandOverlay}>
        <Image source={suretripLogo} style={styles.logo} />
        <Text style={styles.title}>SureTrip</Text>
        <Text style={styles.subtitle}>{t('appTagline')}</Text>
      </View>
    </View>
  );
}

export function SplashScreen({navigation}: Props) {
  React.useEffect(() => {
    const timeout = setTimeout(() => {
      navigation.replace('MainTabs');
    }, 2000);

    return () => clearTimeout(timeout);
  }, [navigation]);

  return <SplashView />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#082D8B',
  },
  splash: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  brandOverlay: {
    position: 'absolute',
    top: 144,
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  logo: {
    width: 86,
    height: 86,
    resizeMode: 'contain',
    marginBottom: 24,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 48,
    fontWeight: '900',
  },
  subtitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '600',
    lineHeight: 34,
    marginTop: 24,
    maxWidth: 270,
    textAlign: 'center',
  },
});
