// Shared: which connected services are set up. One that can't be read counts as not.
import { getAbrpStatus } from './abrp';
import { getBydCloud } from './bydCloud';
import { getMqttStatus } from './mqtt';
import { safeKeepApi } from './safeKeep';
import { museApi } from './muse';
import { getTelegram } from './telegram';

export type IntegrationId =
  | 'telegram'
  | 'abrp'
  | 'mqtt'
  | 'byd_cloud'
  | 'safekeep'
  | 'muse';

/** Asked less often than the others: it looks at the tunnels too. */
const MUSE_MS = 15_000;
let muse = { on: false, at: 0 };

async function museOn(): Promise<boolean> {
  if (Date.now() - muse.at < MUSE_MS) return muse.on;
  const s = await museApi.status().catch(() => null);
  muse = { on: !!s?.enabled && !!s.tokens?.length, at: Date.now() };
  return muse.on;
}

/** Ask at once, on opening the page. */
export const forgetMuse = () => {
  muse = { ...muse, at: 0 };
};

const PROBES: Record<IntegrationId, () => Promise<boolean>> = {
  telegram: async () => !!(await getTelegram()).configured,
  abrp: async () => !!(await getAbrpStatus()).running,
  mqtt: async () => (await getMqttStatus()).some(c => c.status?.connected),
  byd_cloud: async () => !!(await getBydCloud()).configured,
  safekeep: async () => {
    const r = await safeKeepApi.status();
    return !!r.enabled && !!r.destinations?.length;
  },
  muse: () => museOn(),
};

export async function integrationsSetUp(): Promise<
  Record<IntegrationId, boolean>
> {
  const ids = Object.keys(PROBES) as IntegrationId[];
  const found = await Promise.all(
    ids.map(id => PROBES[id]().catch(() => false)),
  );
  return Object.fromEntries(ids.map((id, i) => [id, found[i]])) as Record<
    IntegrationId,
    boolean
  >;
}
