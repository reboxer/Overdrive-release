// Shared: left and right in Arabic and Hebrew. Android turns both around by itself, the browser neither.
import i18next from 'i18next';
import { I18nManager, Platform, type ViewStyle } from 'react-native';

const web = Platform.OS === 'web';

/** Asked while drawing: the browser changes language without a restart, and has no I18nManager.isRTL. */
export const isRtl = () => (web ? i18next.dir() === 'rtl' : I18nManager.isRTL);

/** textAlign from where the page starts, for a number: on its own it would start at the left. */
export const startSide = (): 'left' | 'right' => (isRtl() ? 'right' : 'left');

/** textAlign away from where a line starts. */
export const END = (web ? 'end' : 'right') as 'right';

/** Around parts placed by their distance from the left (a map, a chart, a slider): they stay where they are. */
export const PLACED: ViewStyle = web ? {} : { direction: 'ltr' };

/** Something to read inside such a part. */
export const READING: ViewStyle = web
  ? {}
  : { direction: I18nManager.isRTL ? 'rtl' : 'ltr' };
