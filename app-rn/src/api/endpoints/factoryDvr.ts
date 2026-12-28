// Browser: BYD's own dashcam clips, read through the car.
import { apiGet } from '@api/client';

export interface FactoryFile {
  id: string;
  name: string;
  relativePath: string;
  bytes: number;
  modified: number;
}

export const factoryDvrApi = {
  list: () =>
    apiGet<{ found?: boolean; limited?: boolean; videos?: FactoryFile[] }>(
      '/api/factory-dvr',
    ),
};

export const factoryFilePath = (id: string, download = false) =>
  `/api/factory-dvr/file?id=${encodeURIComponent(id)}${
    download ? '&download=1' : ''
  }`;
