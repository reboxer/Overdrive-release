// Shared: which connected services are set up. One that can't be read counts as not.
import { getAbrpStatus } from './abrp';
import { getBydCloud } from './bydCloud';
import { getMqttStatus } from './mqtt';
import { safeKeepApi } from './safeKeep';
import { getTelegram } from './telegram';

export type IntegrationId =
  | 'telegram'
  | 'abrp'
  | 'mqtt'
  | 'byd_cloud'
  | 'safekeep';

const PROBES: Record<IntegrationId, () => Promise<boolean>> = {
  telegram: async () => !!(await getTelegram()).configured,
  abrp: async () => !!(await getAbrpStatus()).running,
  mqtt: async () => (await getMqttStatus()).some(c => c.status?.connected),
  byd_cloud: async () => !!(await getBydCloud()).configured,
  safekeep: async () => {
    const r = await safeKeepApi.status();
    return !!r.enabled && !!r.destinations?.length;
  },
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
