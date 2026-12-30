// Browser: the car's screen and its glass, at night and by day (GlassTheme). These are the car's colours, whatever
// the page's own theme is.
import type { ViewStyle } from 'react-native';
import { gradient } from '@theme/surface';
import type { Look } from '../engine/types';

interface Palette {
  /** Red, green, blue; each used at several strengths. */
  glassTop: string;
  glassBottom: string;
  edge: string;
  shadow: string;
  fog: string;
  text: string;
  text2: string;
  text3: string;
  accent: string;
  road: string;
  mapOpacity: number;
  /** How strong the lit edge, the thick lower edge, the outline's two ends, the shadow, the fog and the light are. */
  lit: number;
  thick: number;
  outline: [number, number];
  shade: number;
  haze: number;
  light: number;
  fogPlate: string;
  screen: string;
}

const LOOKS: Record<Look, Palette> = {
  night: {
    glassTop: '36, 48, 43',
    glassBottom: '1, 10, 7',
    edge: '0, 0, 0',
    shadow: '0, 0, 0',
    fog: '178, 194, 188',
    text: '#E7F2ED',
    text2: 'rgba(231, 242, 237, 0.66)',
    text3: 'rgba(231, 242, 237, 0.4)',
    accent: '#5DDBB6',
    road: 'rgba(140, 190, 210, 0.16)',
    mapOpacity: 0.55,
    lit: 0.3,
    thick: 0.34,
    outline: [0.42, 0.6],
    shade: 0.55,
    haze: 0.32,
    light: 0.24,
    fogPlate: 'rgba(8, 16, 13, 0.82)',
    screen:
      'radial-gradient(60% 70% at 78% 18%, rgba(64, 120, 168, 0.28), transparent 70%), radial-gradient(70% 60% at 12% 90%, rgba(47, 240, 189, 0.1), transparent 70%), linear-gradient(160deg, #13212A 0%, #0B141A 55%, #070D10 100%)',
  },
  day: {
    glassTop: '255, 255, 255',
    glassBottom: '233, 240, 235',
    edge: '24, 48, 38',
    shadow: '18, 42, 32',
    fog: '255, 255, 255',
    text: '#0B1A15',
    text2: 'rgba(11, 26, 21, 0.66)',
    text3: 'rgba(11, 26, 21, 0.42)',
    accent: '#007A62',
    road: 'rgba(60, 90, 100, 0.16)',
    mapOpacity: 0.5,
    lit: 1,
    thick: 0.1,
    outline: [0.95, 0.2],
    shade: 0.26,
    haze: 0.55,
    light: 0.9,
    fogPlate: 'rgba(255, 255, 255, 0.82)',
    screen:
      'radial-gradient(60% 70% at 78% 18%, rgba(255, 255, 255, 0.7), transparent 70%), radial-gradient(70% 60% at 12% 90%, rgba(0, 168, 132, 0.1), transparent 70%), linear-gradient(160deg, #E9EEEA 0%, #D9E2DD 55%, #C9D4CE 100%)',
  },
};

const WHITE = '255, 255, 255';
const TINT = 0.82;
const at = (rgb: string, k: number) => `rgba(${rgb}, ${k})`;

function stageLook(look: Look) {
  const p = LOOKS[look];
  const light = (k: number) => at(WHITE, k);
  return {
    ...p,
    screenFace: gradient(p.screen),
    dockFace: {
      ...gradient(
        `linear-gradient(180deg, ${at(p.glassTop, 0.55)}, ${at(
          p.glassBottom,
          0.85,
        )})`,
      ),
      boxShadow: `inset 0 1px 0 ${light(p.lit * 0.6)}`,
    },
    // The glass from the back to the front.
    glassShadow: {
      boxShadow: `2px 3px 7px ${at(
        p.shadow,
        p.shade * 0.55,
      )}, 10px 18px 38px ${at(p.shadow, p.shade)}`,
    },
    glassBody: gradient(
      `radial-gradient(130% 95% at 6% -12%, ${at(
        p.glassTop,
        TINT * 0.75,
      )}, ${at(p.glassTop, 0)} 62%), linear-gradient(166deg, ${at(
        p.glassTop,
        TINT,
      )} 0%, ${at(p.glassBottom, TINT)} 72%)`,
    ),
    glassFront: {
      ...gradient(
        `linear-gradient(180deg, ${light(0.075)} 0, ${light(
          0,
        )} 36%), radial-gradient(85% 70% at 0% 0%, ${light(0.07)}, ${light(
          0,
        )} 56%)`,
      ),
      boxShadow: `inset 0 1.2px 0 ${light(p.lit)}, inset 0 -3px 0 ${at(
        p.edge,
        p.thick,
      )}, inset 0 -8px 7px ${at(p.edge, p.thick * 0.45)}`,
    },
    /** The outline, from its lit corner to its dark one. */
    outlineStops: [
      [0, WHITE, p.outline[0]],
      [0.34, WHITE, p.outline[0] * 0.22],
      [0.7, p.edge, p.outline[1] * 0.5],
      [1, p.edge, p.outline[1]],
    ] as [at: number, rgb: string, opacity: number][],
    glassFog: gradient(
      `radial-gradient(120% 110% at 28% 18%, ${at(p.fog, p.haze * 0.85)}, ${at(
        p.fog,
        p.haze * 1.25,
      )})`,
    ),
    glassLight: {
      ...gradient(
        `linear-gradient(90deg, ${light(0)} 0%, ${light(
          p.light * 0.35,
        )} 38%, ${light(p.light)} 50%, ${light(p.light * 0.35)} 62%, ${light(
          0,
        )} 100%)`,
      ),
      ...(look === 'night' && { mixBlendMode: 'screen' }),
    } as ViewStyle,
  };
}
export type StageLook = ReturnType<typeof stageLook>;

export const STAGE_LOOKS: Record<Look, StageLook> = {
  night: stageLook('night'),
  day: stageLook('day'),
};
