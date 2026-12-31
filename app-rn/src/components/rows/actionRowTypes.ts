import type { LineArt } from '@components/icons/LineIcon';
import type { IconName } from '@components/icons/Icon';

export interface ActionRowProps {
  /** The car draws the app's vector drawable; the browser the web page's line icon. */
  icon: { car: IconName; web: LineArt };
  title: string;
  value: string;
  /** The highlighted support card (Ko-fi). */
  accent?: boolean;
  /** Value in a monospace face (the source URL on the car). */
  mono?: boolean;
  onPress?: () => void;
  /** While its action runs. */
  busy?: boolean;
  /** An external page; the browser renders the row as a link that opens it in a new tab. */
  href?: string;
}
