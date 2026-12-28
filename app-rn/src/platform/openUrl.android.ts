// Car: open a web page in another app (the car asks which one when there are several).
import { Linking } from 'react-native';
import { tr } from '@i18n/useT';
import { showToast } from './toast';

export function openUrl(url: string): void {
  Linking.openURL(url).catch(() =>
    showToast(tr('about.open_link_failed'), 'error'),
  );
}
