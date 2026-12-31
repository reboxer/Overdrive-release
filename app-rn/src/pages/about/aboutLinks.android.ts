// Car: the About screen's link cards.
import { Share } from 'react-native';
import type { ActionRowProps } from '@components/rows/actionRowTypes';
import { switchToClassic } from '@platform/interfaceMode';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { exportSettings, restoreSettings } from './backup';
import { checkForUpdates } from './update';
import { YoutubeIcon } from '@components/icons/lineIcons';
import {
  CheckIcon,
  CoffeeIcon,
  DownloadIcon,
  RotateCwIcon,
  Share2Icon,
  StarIcon,
  TerminalIcon,
  UploadIcon,
} from '@components/icons/lucide';

const REPO = 'https://github.com/yash-srivastava/Overdrive-release';

function share() {
  const message = tr('about.support_share_message');
  Share.share(
    { message },
    { dialogTitle: tr('about.support_share_chooser') },
  ).catch(() => showToast(message));
}

export const aboutLinks = (): ActionRowProps[] => [
  {
    // Until the React Native settings exist, the way back to the classic interface.
    icon: { car: 'settings', web: RotateCwIcon },
    title: tr('about.settings_react_native_classic_title'),
    value: tr('about.settings_react_native_classic_desc'),
    onPress: switchToClassic,
  },
  {
    icon: { car: 'update', web: RotateCwIcon },
    title: tr('about.settings_action_check_update'),
    value: tr('about.check_update_value'),
    onPress: checkForUpdates,
  },
  {
    icon: { car: 'backup_export', web: DownloadIcon },
    title: tr('about.settings_backup_export_title'),
    value: tr('about.settings_backup_export_value'),
    onPress: exportSettings,
  },
  {
    icon: { car: 'backup_import', web: UploadIcon },
    title: tr('about.settings_backup_import_title'),
    value: tr('about.settings_backup_import_value'),
    onPress: restoreSettings,
  },
  {
    icon: { car: 'check', web: CheckIcon },
    title: tr('about.license_title'),
    value: tr('about.license_value'),
    href: `${REPO}/blob/main/LICENSE`,
  },
  {
    icon: { car: 'console', web: TerminalIcon },
    title: tr('about.source_title'),
    value: 'github.com/yash-srivastava/Overdrive-release',
    mono: true,
    href: REPO,
  },
];

export const supportLinks = (): ActionRowProps[] => [
  {
    icon: { car: 'star', web: StarIcon },
    title: tr('about.star_title'),
    value: tr('about.star_value'),
    href: REPO,
  },
  {
    icon: { car: 'share', web: Share2Icon },
    title: tr('about.support_share_title'),
    value: tr('about.support_share_value'),
    onPress: share,
  },
  {
    icon: { car: 'youtube', web: YoutubeIcon },
    title: tr('about.youtube_title'),
    value: tr('about.youtube_value'),
    href: 'https://www.youtube.com/@OverDrive-ys',
  },
  {
    icon: { car: 'favorite', web: CoffeeIcon },
    title: tr('about.support_kofi_title'),
    value: tr('about.support_kofi_value'),
    href: 'https://ko-fi.com/E1E71XALHX',
    accent: true,
  },
];
