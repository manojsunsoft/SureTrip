/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { runAlertRefreshTask } from './src/services/backgroundAlertTask';

AppRegistry.registerComponent(appName, () => App);
AppRegistry.registerHeadlessTask(
  'SureTripAlertRefresh',
  () => runAlertRefreshTask,
);
