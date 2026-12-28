// Shared: an imported picture as an Image source: Metro gives an asset id, Vite a URL.
import type { ImageSourcePropType } from 'react-native';

export const image = (asset: string): ImageSourcePropType =>
  typeof asset === 'string' ? { uri: asset } : asset;
