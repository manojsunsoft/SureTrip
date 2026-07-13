import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/auth/AuthContext';
import { LanguageProvider } from './src/i18n/LanguageContext';
import { AppNavigator } from './src/navigation/AppNavigator';
import { startAlertBackgroundRefresh } from './src/services/alertService';
import { startForegroundAlertRefresh } from './src/services/backgroundAlertTask';
import { colors } from './src/theme/colors';

declare const process: { env: { NODE_ENV?: string } };

function App() {
  React.useEffect(() => {
    if (process.env.NODE_ENV === 'test') {
      return undefined;
    }

    startAlertBackgroundRefresh().catch(() => undefined);

    return startForegroundAlertRefresh();
  }, []);

  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <AuthProvider>
          <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
          <AppNavigator />
        </AuthProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}

export default App;
