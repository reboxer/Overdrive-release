// Car: the stock picture of each model, for the Dashboard and the vehicle setup.
import type { ImageSourcePropType } from 'react-native';
import atto2 from '@assets/cars/atto2.webp';
import atto3 from '@assets/cars/atto3.webp';
import atto3Evo from '@assets/cars/atto3-evo.webp';
import destroyer05 from '@assets/cars/destroyer05.webp';
import dolphin from '@assets/cars/dolphin.webp';
import fallback from '@assets/cars/fallback.webp';
import han from '@assets/cars/han.webp';
import m6 from '@assets/cars/m6.webp';
import seagull from '@assets/cars/seagull.webp';
import seal from '@assets/cars/seal.webp';
import sealU from '@assets/cars/seal-u.webp';
import sealion7 from '@assets/cars/sealion7.webp';
import shark from '@assets/cars/shark.webp';
import tang from '@assets/cars/tang.webp';
import { image } from '@features/carMap/image';
import { normalize } from '@lib/dashboardModel';

const PICTURES: Record<string, string> = {
  seal,
  sealion7,
  sealu: sealU,
  sealudmi: sealU,
  songplusev: sealU,
  dolphin,
  atto3,
  atto3evo: atto3Evo,
  atto2,
  atto2dmi78: atto2,
  atto2dmi18: atto2,
  han,
  // No picture of their own yet: the closest body.
  qin: han,
  qinldmi: han,
  seal6ev: han,
  tang,
  m6,
  seagull,
  destroyer: destroyer05,
  destroyer05,
  king: destroyer05,
  kinggs: destroyer05,
  shark,
};

export const stockPicture = (
  modelId: string | null | undefined,
): ImageSourcePropType => image(PICTURES[normalize(modelId)] ?? fallback);
