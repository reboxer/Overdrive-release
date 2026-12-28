// Shared: left and right in Arabic and Hebrew. Android turns both around by itself, the browser neither.
import { I18nManager, Platform, type ViewStyle } from 'react-native';

const web = Platform.OS === 'web';

/** textAlign away from where a line starts. */
export const END = (web ? 'end' : 'right') as 'right';

/** Around parts placed by their distance from the left (a map, a chart, a slider): they stay where they are. */
export const PLACED: ViewStyle = web ? {} : { direction: 'ltr' };

/** Something to read inside such a part. */
export const READING: ViewStyle = web
  ? {}
  : { direction: I18nManager.isRTL ? 'rtl' : 'ltr' };
