// Shared: how the web pages draw a card: a light sheen from its top edge and a soft shadow; and the two faint glows
// in the corners of a page.
import { isRtl } from './sides';
import { Platform, type ViewStyle } from 'react-native';
import { usePageColors } from './colors';

const web = Platform.OS === 'web';

export const gradient = (css: string) =>
  (web
    ? { backgroundImage: css }
    : { experimental_backgroundImage: css }) as ViewStyle;

const sheen = (color: string) =>
  `linear-gradient(180deg, ${color} 0px, rgba(255, 255, 255, 0) 140px)`;

/** A card's face; `lit` adds the green corner of a status card that is on, or the blue one of an AI insight. */
export function useTile(lit: boolean | 'insight' = false): ViewStyle {
  const t = usePageColors();
  const insight = lit === 'insight';
  const corner = isRtl() === insight ? '0%' : '100%';
  const [size, glow] = insight
    ? ['320px 220px', t.tertiarySoft]
    : ['420px 220px', t.primarySoft];
  const top = sheen(t.sheen);
  return {
    backgroundColor: t.tile,
    boxShadow: web ? t.tileShadow : t.carTileShadow,
    ...gradient(
      lit
        ? `radial-gradient(${size} at ${corner} 0%, ${glow}, rgba(0, 0, 0, 0) 70%), ${top}`
        : top,
    ),
  };
}

// React Native ignores a negative position: the part of that ellipse that shows, from the corner itself.
const FIRST = web ? '900px 520px at 0% -10%' : '880px 440px at 0% 0%';

export function usePageGlow(): ViewStyle {
  const t = usePageColors();
  return gradient(
    `radial-gradient(${FIRST}, ${t.glowA}, rgba(0, 0, 0, 0) 70%), radial-gradient(800px 480px at 100% 0%, ${t.glowB}, rgba(0, 0, 0, 0) 70%)`,
  );
}
