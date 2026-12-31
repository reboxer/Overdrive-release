// Browser: the About page's link cards: Backup & Restore and the support tiers.
import type { ActionRowProps } from '@components/rows/actionRowTypes';
import { tr } from '@i18n/useT';
import { copyText } from '@platform/clipboard';
import { showToast } from '@platform/toast';
import { YoutubeIcon } from '@components/icons/lineIcons';
import {
  CoffeeIcon,
  DownloadIcon,
  Share2Icon,
  StarIcon,
  UploadIcon,
} from '@components/icons/lucide';

async function share() {
  const text = tr('about.support.share_message');
  if (!navigator.share) {
    if (await copyText(text)) showToast(tr('common.copied'), 'success');
    return;
  }
  // Rejects when the share sheet is closed.
  await navigator.share({ text }).catch(() => undefined);
}

export const backupLinks = (
  exporting: boolean,
  onExport: () => void,
  onRestore: () => void,
): ActionRowProps[] => [
  {
    icon: { car: 'backup_export', web: DownloadIcon },
    title: tr('backup.export_title'),
    value: tr('backup.export_value'),
    busy: exporting,
    onPress: onExport,
  },
  {
    icon: { car: 'backup_import', web: UploadIcon },
    title: tr('backup.import_title'),
    value: tr('backup.import_value'),
    onPress: onRestore,
  },
];

export const supportLinks = (): ActionRowProps[] => [
  {
    icon: { car: 'star', web: StarIcon },
    title: tr('about.support.star_title'),
    value: tr('about.support.star_value'),
    href: tr('about.support.star_url'),
  },
  {
    icon: { car: 'share', web: Share2Icon },
    title: tr('about.support.share_title'),
    value: tr('about.support.share_value'),
    onPress: share,
  },
  {
    icon: { car: 'youtube', web: YoutubeIcon },
    title: tr('about.support.youtube_title'),
    value: tr('about.support.youtube_value'),
    href: tr('about.support.youtube_url'),
  },
  {
    icon: { car: 'favorite', web: CoffeeIcon },
    title: tr('about.support.kofi_title'),
    value: tr('about.support.kofi_value'),
    href: tr('about.support.kofi_url'),
    accent: true,
  },
];
