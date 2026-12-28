import { useWindowDimensions } from 'react-native';

/** The web pages' three layouts: full sidebar, icon rail (769-1279px), phone (768px and under). */
export type WebLayout = 'wide' | 'rail' | 'phone';

export function useWebLayout(): WebLayout {
  const { width } = useWindowDimensions();
  if (width <= 768) return 'phone';
  if (width <= 1279) return 'rail';
  return 'wide';
}
