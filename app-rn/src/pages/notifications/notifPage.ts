// Shared: the message above the Notifications tabs.
import { create } from 'zustand';

export interface Banner {
  kind: 'ok' | 'warn' | 'error';
  text: string;
}

export const useNotifPage = create<{ banner: Banner | null }>(() => ({
  banner: null,
}));

export const setBanner = (banner: Banner | null) =>
  useNotifPage.setState({ banner });
