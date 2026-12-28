// Browser: the car-only Dashboard helpers; the browser dashboard does not use them.
export interface AuthInfo {
  deviceId: string;
  secret: string | null;
}

const none = () => Promise.reject(new Error('car only'));

export const dashboardNative = {
  auth: (): Promise<AuthInfo> => none(),
  regenerateToken: (): Promise<{
    outcome: string;
    kind: 'success' | 'warning';
  }> => none(),
  copy: (_label: string, _text: string): void => {},
  paintedArt: (
    _modelId: string,
    _paint: string | null,
    _interior: string | null,
    _widthPx: number,
    _night: boolean,
  ): Promise<string | null> => Promise.resolve(null),
};
