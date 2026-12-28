// Car: what About shows beyond fixed text: the installed version, the VIN and the update settings.
import { AppState } from 'react-native';
import { create } from 'zustand';
import { updateApi, type UpdateChannel } from '@api/endpoints/update';
import { change, queries } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { APP, readVersion, readVin } from '@platform/vehicleInfo';

interface AboutState {
  version: string;
  /** null: unknown. */
  vin: { vin: string; masked: string } | null;
  vinShown: boolean;
  savingAuto: boolean;
}

export const useAbout = create<AboutState>(() => ({
  version: APP.version,
  vin: null,
  vinShown: false,
  savingAuto: false,
}));
const set = useAbout.setState;

async function readIdentity() {
  set({ vinShown: false });
  const [version, vin] = await Promise.all([readVersion(), readVin()]);
  set({ version: version || APP.version, vin });
}

/** For useFocusEffect. The VIN is hidden again every time the page is opened, and forgotten when it is left. */
export function whileOpen() {
  readIdentity();
  const sub = AppState.addEventListener('change', s => {
    if (s === 'active') readIdentity();
  });
  return () => {
    sub.remove();
    set({ vin: null, vinShown: false });
  };
}

export const toggleVin = () => set(s => ({ vinShown: !s.vinShown }));

const KEY = ['updateSettings'];
interface Settings {
  channel: UpdateChannel;
  auto: boolean;
}

async function readSettings(): Promise<Settings> {
  const { enabled, channel } = await updateApi.settings();
  return { auto: enabled === true, channel: channel ?? 'alpha' };
}
export const useUpdateSettings = () =>
  useRead(KEY, readSettings, { every: 10_000 }).data;

export async function setChannel(channel: UpdateChannel) {
  if (channel === queries.getQueryData<Settings>(KEY)?.channel) return;
  const ok = await change<Settings>(
    KEY,
    s => ({ ...s, channel }),
    async () => (await updateApi.setChannel(channel)).channel === channel,
  );
  if (!ok) showToast(tr('about.settings_update_channel_save_failed'), 'error');
  else if (channel === 'braveheart')
    showToast(tr('about.settings_update_channel_braveheart_toast'), 'warn');
}

export async function setAuto(auto: boolean) {
  set({ savingAuto: true });
  const ok = await change<Settings>(
    KEY,
    s => ({ ...s, auto }),
    async () => (await updateApi.setAuto(auto)).enabled === auto,
  );
  set({ savingAuto: false });
  if (!ok) showToast(tr('about.settings_auto_update_save_failed'), 'error');
}
