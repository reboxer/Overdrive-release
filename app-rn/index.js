/**
 * @format
 */

import { AppRegistry } from 'react-native';
// Loads the strings before any page module builds its labels.
import '@i18n';
import App from './App';
import { name as appName } from './app.json';

AppRegistry.registerComponent(appName, () => App);
