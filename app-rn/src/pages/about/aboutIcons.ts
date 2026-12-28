// Shared: the browser About page's line icons (about.html, backup-flow.js), 24-grid markup.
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

export const WEB_ICONS_ABOUT = {
  star: StarIcon,
  share: Share2Icon,
  youtube:
    '<path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/>',
  kofi: CoffeeIcon,
  export: DownloadIcon,
  import: UploadIcon,
  // The car draws its own drawables for these; the browser page has no such rows.
  update: RotateCwIcon,
  check: CheckIcon,
  console: TerminalIcon,
};
