// Car: how one page gives way to the next: a short fade between the rail's pages (m3_fade_through), a shift
// between a page and its own sub-pages (m3_shared_z).
import { Dimensions, Easing, I18nManager } from 'react-native';
import type { BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import { RAIL_OWNER } from '@app/navigation/carRail';
import { STILL } from '@components/motion/motion';
import { railDims } from './railDims';

let open: string | undefined;
let before: string | undefined;

/** `focused`: the page that is open now. Every page asks again on each change. */
export function pageMotion(
  page: string,
  focused: string,
): BottomTabNavigationOptions {
  if (STILL) return { animation: 'none' };
  if (focused !== open) {
    before = open;
    open = focused;
  }
  const other = page === focused ? before : focused;
  const under = !!other && RAIL_OWNER[page] === other;
  const over = !!other && RAIL_OWNER[other] === page;
  if (!under && !over)
    return {
      transitionSpec: {
        animation: 'timing',
        config: { duration: 150, easing: Easing.linear },
      },
      // The old page is gone before the new one starts to show.
      sceneStyleInterpolator: ({ current }) => ({
        sceneStyle: {
          opacity: current.progress.interpolate({
            inputRange: [-1, -0.6, 0, 0.6, 1],
            outputRange: [0, 0, 1, 0, 0],
          }),
          // Puts back a page whose shift was cut short.
          transform: [
            {
              translateX: current.progress.interpolate({
                inputRange: [-1, 1],
                outputRange: [0, 0],
              }),
            },
          ],
        },
      }),
    };
  const room = Dimensions.get('window').width - railDims.expanded;
  const away = room * (under ? 0.08 : -0.04) * (I18nManager.isRTL ? -1 : 1);
  return {
    transitionSpec: {
      animation: 'timing',
      config: { duration: 220, easing: Easing.out(Easing.quad) },
    },
    sceneStyleInterpolator: ({ current }) => ({
      sceneStyle: {
        opacity: current.progress.interpolate({
          inputRange: [-1, 0, 1],
          outputRange: [0, 1, 0],
        }),
        transform: [
          {
            translateX: current.progress.interpolate({
              inputRange: [-1, 0, 1],
              outputRange: [away, 0, away],
            }),
          },
        ],
      },
    }),
  };
}
