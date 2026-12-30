// Shared: /api calls for the saved seat and mirror positions.
import { apiGet, apiRaw } from '@api/client';

/** Axis name to its value; 127.5 marks an axis this car does not have. */
export type Axes = Record<string, number>;

interface AmbientZone {
  colour?: number | null;
}

export interface Ambient {
  front?: AmbientZone;
  rear?: AmbientZone;
}

export interface SeatPosition {
  id: string;
  name: string;
  /** user: saved here. captured: mirrors one of the car's own memory slots. */
  source: 'user' | 'captured';
  /** The car's own name, only while an alias replaces it. */
  carName?: string;
  slot?: number;
  /** The car account it was captured from; "default" when unknown. */
  profile?: string;
  axes?: Axes;
  ambient?: Ambient;
  geometryReadOnly?: boolean;
  /** The driver's: automations pass it on when the position is applied. */
  googleAccount?: string;
}

/** Whether the seat may move now. A flag the car leaves out counts as blocked. */
interface GateReply {
  acc?: boolean;
  movementBlocked?: boolean;
  movementBlockReason?: string;
  positioningBlocked?: boolean;
  geometryReadOnly?: boolean;
}

export interface PositionsReply extends GateReply {
  positions?: SeatPosition[];
  modelId?: string | null;
  modelConfirmed?: boolean;
  modelAcknowledged?: boolean;
}

export interface CurrentReply extends GateReply {
  axes?: Axes;
  ambient?: Ambient;
  /** This car reports no seat position at all. */
  seatUnsupported?: boolean;
  /** Hex colours; colour numbers start at 1. */
  ambientPalette?: string[];
  ambientColourMax?: number;
}

/** What a save covers. */
export type Parts = 'all' | 'geometry' | 'ambient';

interface ChangeReply {
  success?: boolean;
  error?: string;
  reason?: string;
  skipped?: unknown;
  needsModelAck?: boolean;
}

export const getPositions = () => apiGet<PositionsReply>('/api/positions');

export const getCurrentPosition = async (): Promise<CurrentReply> =>
  (await apiRaw<CurrentReply>('/api/positions/current')).data ?? {};

/** null when it worked, else what the car said ('' when it said nothing). */
async function change(
  path: string,
  query: Record<string, string>,
): Promise<string | null> {
  const q = Object.entries(query)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  const r = await apiRaw<ChangeReply>(`${path}?${q}`, { method: 'POST' }).catch(
    () => null,
  );
  const d = r?.data;
  if (!r?.ok || !d) return d?.error ?? '';
  if (d.error || d.skipped || d.needsModelAck || d.success === false)
    return d.error ?? d.reason ?? '';
  return null;
}

/** acknowledge: the user accepted that the axes are unconfirmed on this model. */
export const applyPosition = (id: string, acknowledge: boolean) =>
  change('/api/positions/apply', acknowledge ? { id, ack: 'YES' } : { id });
export const createPosition = (name: string, parts: Parts) =>
  change('/api/positions/create', { name, parts });
export const overwritePosition = (id: string, parts: Parts) =>
  change('/api/positions/save', { id, parts });
export const renamePosition = (id: string, name: string) =>
  change('/api/positions/rename', { id, name });
/** An empty alias goes back to the car's name. */
export const aliasPosition = (id: string, alias: string) =>
  change('/api/positions/alias', { id, alias });
export const deletePosition = (id: string) =>
  change('/api/positions/delete', { id });
export const setPositionColour = (id: string, colour: number) =>
  change('/api/positions/ambient-colour', { id, colour: String(colour) });
/** An empty account takes it off. */
export const setPositionAccount = (id: string, account: string) =>
  change('/api/positions/google-account', { id, account });
/** The accounts on the head unit. */
export const getGoogleAccounts = () =>
  apiGet<{ accounts?: string[] }>('/api/positions/google-accounts').then(
    r => r.accounts ?? [],
  );
