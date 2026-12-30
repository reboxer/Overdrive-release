// Car: open a web page in another app (the car asks which one when there are several).
import { Linking } from 'react-native';
import { tr } from '@i18n/useT';
import { copyText } from './clipboard';
import { showToast } from './toast';

export function openUrl(url: string): void {
  if (!url) return showToast(tr('about.open_link_failed'), 'error');
  // Nothing to open it with: the address can still be pasted elsewhere.
  Linking.openURL(url).catch(async () => {
    await copyText(url);
    showToast(tr('about.open_link_copied', { url }));
  });
}
