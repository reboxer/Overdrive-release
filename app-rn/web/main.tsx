import { AppRegistry, type RootTag } from 'react-native';
import { i18nReady } from '@i18n';
import { startPush } from '@platform/pushNotifications';

startPush();

// The texts are downloaded first. The app is imported after they arrive (or fail),
// so nothing is translated without them.
i18nReady.finally(async () => {
  const { default: Localized } = await import('./Localized');
  AppRegistry.registerComponent('OverdriveRn', () => Localized);
  // React Native Web takes the DOM element as the root tag; React Native's types only know native tags.
  AppRegistry.runApplication('OverdriveRn', {
    rootTag: document.getElementById('root') as unknown as RootTag,
    initialProps: {},
  });
});
