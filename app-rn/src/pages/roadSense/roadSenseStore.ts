// Shared: the RoadSense page's state, ported from road-sense.js. A change shows at once, is saved in turn, and
// goes back if the car refuses it. The blend, the placement and the speed range wait for their Apply button.
import { Platform } from 'react-native';
import { create } from 'zustand';
import { navMapApi } from '@api/endpoints/navMap';
import {
  roadSenseApi as api,
  type Raw,
  type Section,
} from '@api/endpoints/roadSense';
import { tr } from '@i18n/useT';
import {
  overlaysAllowed,
  syncBlindSpot,
  syncRoadSenseOverlay,
} from '@platform/overlays';
import { showToast } from '@platform/toast';
import { same } from '@lib/values';
import { makeQueue } from '@lib/queue';
import {
  BLEND_DEFAULTS,
  DEFAULTS,
  readConfig,
  SPEED_MAX,
  type Blend,
  type Config,
  type Display,
  type RearView,
  type Side,
} from './config';

export const say = (key: string, vars: Record<string, string | number> = {}) =>
  tr(`road_sense.${key}`, vars);
export const toastSaved = () => showToast(say('saved'), 'success');
export const toastFailed = (reason?: string) =>
  showToast(reason || say('save_failed'), 'error');

interface SpeedText {
  min: string;
  max: string;
}

interface State {
  config: Config;
  loaded: boolean;
  failed: boolean;
  /** The side whose view settings show. */
  side: Side;
  /** Edits not applied yet. */
  blend: Blend | null;
  display: Display | null;
  speed: SpeedText | null;
  /** An Apply on its way. */
  applying: 'blend' | 'display' | 'speed' | null;
}

export const useRoadSense = create<State>()(() => ({
  config: DEFAULTS,
  loaded: false,
  failed: false,
  side: 'left',
  blend: null,
  display: null,
  speed: null,
  applying: null,
}));
const get = useRoadSense.getState;
const set = useRoadSense.setState;

const queue = makeQueue();
let pending = 0;
let writes = 0;

/** One write at a time, in the order they were made; null when it never got an answer. */
export function inTurn<T>(write: () => Promise<T>): Promise<T | null> {
  pending++;
  writes++;
  return queue(write)
    .catch(() => null)
    .finally(() => pending--);
}

export async function load(): Promise<void> {
  if (pending) return;
  const before = writes;
  try {
    const [reply, cluster] = await Promise.all([
      api.settings(),
      navMapApi.cluster().catch(() => null),
    ]);
    if (pending || before !== writes) return;
    if (!reply.success || !reply.config) throw new Error('no settings');
    const config = readConfig(
      reply.config,
      get().config,
      reply.rearViewSupported === true,
      cluster?.clusterSize,
    );
    // A preview belongs to the car's own screen: a browser must not end it.
    if (Platform.OS === 'web') config.bsPreview = false;
    set({
      config,
      loaded: true,
      failed: false,
      // The settings open on the side a preview already shows.
      ...(config.bsPreview ? { side: config.bsPreviewSide } : {}),
    });
  } catch {
    set({ failed: true });
  }
}

/** Saves `data` in the car's `section`, showing `patch` meanwhile; says how it went unless `quiet`. */
export async function change(
  section: Section,
  patch: Partial<Config>,
  data: Raw,
  quiet = false,
): Promise<boolean> {
  if (!get().loaded) return false;
  const was = get().config;
  set({ config: { ...was, ...patch } });
  const reply = await inTurn(() => api.save(section, data));
  const ok = !!reply?.success;
  if (!ok) {
    const now = { ...get().config };
    // Only what this change set, and only if nothing newer replaced it.
    for (const key of Object.keys(patch) as (keyof Config)[])
      if (now[key] === patch[key]) Object.assign(now, { [key]: was[key] });
    set({ config: now });
  }
  if (!quiet) {
    if (ok) toastSaved();
    else toastFailed(reply?.error);
  }
  return ok;
}

// ---- RoadSense ----

export async function setEnabled(enabled: boolean) {
  if (await change('roadSense', { enabled }, { enabled }))
    syncRoadSenseOverlay();
}
export async function setOverlay(overlay: boolean) {
  if (await change('roadSense', { overlay }, { overlayVisible: overlay }))
    syncRoadSenseOverlay();
}

/** After the sound settings still on their way, with what the page shows. */
export async function testChime() {
  await queue(async () => undefined);
  const { warnChannel, warnVolume } = get().config;
  const reply = await api.testChime(warnChannel, warnVolume).catch(() => null);
  if (reply?.dispatched) showToast(say('warn_test_playing'), 'success');
  else showToast(say('warn_test_failed'), 'error');
}

const REAR_KEYS = { enabled: 'enabled', size: 'sizePct', corner: 'corner' };
export function setRearView(patch: Partial<Omit<RearView, 'supported'>>) {
  const data = Object.entries(patch).map(([k, v]) => [
    REAR_KEYS[k as keyof typeof REAR_KEYS],
    v,
  ]);
  return change(
    'reverseView',
    { rearView: { ...get().config.rearView, ...patch } },
    Object.fromEntries(data),
  );
}

// ---- Blind spot: live adjustments while the preview is on ----

const LIVE_MS = 80;
let live: Record<string, number> | null = null;
let liveBusy = false;
let liveSent = false;
let liveTimer: ReturnType<typeof setTimeout> | null = null;

async function pump() {
  if (liveBusy || liveTimer || !live) return;
  const values = live;
  live = null;
  liveBusy = true;
  await api.live(values);
  liveBusy = false;
  liveTimer = setTimeout(() => {
    liveTimer = null;
    pump();
  }, LIVE_MS);
}
/** A slider's value on the preview while it is dragged. */
export function showLive(key: string, value: number) {
  if (!get().config.bsPreview) return;
  live = { ...live, [key]: value };
  liveSent = true;
  pump();
}
function dropLive(force = false) {
  live = null;
  if (!force && !liveSent) return;
  liveSent = false;
  api.live();
}
/** Saves a value that showLive may already be showing. */
export async function commitLive(patch: Partial<Config>, data: Raw) {
  if (live) for (const key of Object.keys(data)) delete live[key];
  if (live && !Object.keys(live).length) live = null;
  if (!(await change('blindspot', patch, data))) dropLive();
}

const align = (b: Blend) =>
  api.align([
    b.rearFov,
    b.sideFov,
    b.yaw,
    b.roll,
    b.feather,
    b.projExp,
    1,
    b.pitch,
    b.rearRoll,
    b.rearPitch,
  ]);
let alignTimer: ReturnType<typeof setTimeout> | null = null;
function alignSoon() {
  if (alignTimer) clearTimeout(alignTimer);
  alignTimer = setTimeout(() => {
    alignTimer = null;
    align(get().blend ?? get().config.blend);
  }, 120);
}

/** Shows the camera view on the car, or says what keeps it from showing. */
async function showBlindSpot() {
  syncBlindSpot();
  if (!(await overlaysAllowed())) showToast(say('bs_needs_overlay'), 'error');
}

export async function setBlindSpot(bsEnabled: boolean) {
  if (!(await change('blindspot', { bsEnabled }, { enabled: bsEnabled })))
    return;
  if (bsEnabled) await showBlindSpot();
  else syncBlindSpot();
}

async function startPreview(side: Side) {
  const was = get().side;
  const view = side === 'right' ? 8 : 7;
  set({ side });
  const ok = await change(
    'blindspot',
    { bsPreview: true, bsPreviewSide: side },
    { debugPreview: true, debugView: view },
    true,
  );
  if (!ok) {
    set({ side: was });
    toastFailed();
    return;
  }
  // Left the page while it was being saved.
  if (!get().config.bsPreview) return;
  await api.view(view);
  alignSoon();
  await showBlindSpot();
}

/**
 * `now` is for an app going to the background: replies wait until it is back, so this one can't queue behind
 * another write.
 */
export async function stopPreview(now = false) {
  if (!get().config.bsPreview) return;
  if (alignTimer) clearTimeout(alignTimer);
  alignTimer = null;
  if (now) {
    // The camera card closes with the setting; the rest follows once the app is back.
    api
      .save('blindspot', { debugPreview: false })
      .catch(() => null)
      .then(syncBlindSpot);
    writes++;
    set({ config: { ...get().config, bsPreview: false } });
    dropLive(true);
    return;
  }
  dropLive(true);
  const ok = await change(
    'blindspot',
    { bsPreview: false },
    { debugPreview: false },
    true,
  );
  if (!ok) toastFailed();
  syncBlindSpot();
}

export const setPreview = (to: 'off' | Side) =>
  to === 'off' ? stopPreview() : startPreview(to);

/** The preview follows the side being set up. */
export function pickSide(side: Side) {
  const s = get();
  if (side === s.side) return;
  if (s.config.bsPreview) startPreview(side);
  else set({ side });
}

// ---- Blind spot: settings with an Apply button ----

export function editBlend(key: keyof Blend, value: number) {
  const { blend, config } = get();
  const next = { ...(blend ?? config.blend), [key]: value };
  set({ blend: same(next, config.blend) ? null : next });
  alignSoon();
}
export async function applyBlend(next = get().blend) {
  if (!next) return;
  set({ applying: 'blend' });
  const ok = await change('blindspot', { blend: next }, { ...next });
  set({
    applying: null,
    // A slider moved meanwhile stays an edit.
    ...(ok && (get().blend === null || same(get().blend, next))
      ? { blend: null }
      : {}),
  });
  if (ok) align(get().blend ?? next);
}
export function resetBlend() {
  set({ blend: BLEND_DEFAULTS });
  alignSoon();
  applyBlend(BLEND_DEFAULTS);
}

export function editDisplay(patch: Partial<Display>) {
  const { display, config } = get();
  const next = { ...(display ?? config.display), ...patch };
  set({ display: same(next, config.display) ? null : next });
}
export async function applyDisplay() {
  const next = get().display;
  if (!next) return;
  const geometry = ({ size, corner }: Display['places']['cluster']) => ({
    sizePct: size,
    corner: corner.left,
    cornerLeft: corner.left,
    cornerRight: corner.right,
  });
  set({ applying: 'display' });
  const ok = await change(
    'blindspot',
    { display: next },
    {
      target: next.target,
      // Only one somebody picked: a wrong one shrinks the car's own cluster.
      ...(next.clusterLayout !== get().config.display.clusterLayout && {
        clusterSizeProfile: next.clusterLayout,
      }),
      geometry: geometry(next.places.head_unit),
      geometryCluster: geometry(next.places.cluster),
    },
  );
  set({
    applying: null,
    ...(ok && get().display === next ? { display: null } : {}),
  });
  if (ok) syncBlindSpot();
}
/** The same setting from the Map tab, saved at once. */
export async function setClusterLayout(clusterLayout: number) {
  const { config } = get();
  const ok = await change(
    'blindspot',
    { display: { ...config.display, clusterLayout } },
    { clusterSizeProfile: clusterLayout },
  );
  if (ok && get().display) editDisplay({ clusterLayout });
}

/** The speeds typed, or why they can't be used. */
export function readSpeed(text: SpeedText): {
  min: number;
  max: number;
  error: string | null;
} {
  const parse = (s: string) =>
    s.trim() === '' ? 0 : /^\d+$/.test(s.trim()) ? Number(s) : NaN;
  const min = parse(text.min);
  const max = parse(text.max);
  const bad = (n: number) => !(n >= 0 && n <= SPEED_MAX);
  const error =
    bad(min) || bad(max)
      ? say('bs_speed_err_range', { max: SPEED_MAX })
      : min > 0 && max > 0 && min > max
      ? say('bs_speed_err_order')
      : null;
  return { min, max, error };
}
export const savedSpeed = (c: Config): SpeedText => ({
  min: String(c.minSpeed),
  max: String(c.maxSpeed),
});
export function editSpeed(patch: Partial<SpeedText>) {
  const { speed, config } = get();
  const next = { ...(speed ?? savedSpeed(config)), ...patch };
  set({ speed: same(next, savedSpeed(config)) ? null : next });
}
export async function applySpeed() {
  const text = get().speed;
  if (!text) return;
  // Never overwrite a range that could not be read.
  if (get().failed) return showToast(say('bs_speed_not_loaded'), 'error');
  const { min, max, error } = readSpeed(text);
  if (error) return showToast(error, 'error');
  set({ applying: 'speed' });
  const ok = await change(
    'blindspot',
    { minSpeed: min, maxSpeed: max },
    { minSpeedKmh: min, maxSpeedKmh: max },
  );
  set({
    applying: null,
    ...(ok && get().speed === text ? { speed: null } : {}),
  });
}
