// Shared: what the one-page SafeKeep reads from the rules, and how its switches change them.
import {
  safeKeepApi,
  type LaneId,
  type Reply,
  type Route,
  type Rule,
  type SafeKeepConfig,
  type SafeKeepStatus,
  type Storage,
} from '@api/endpoints/safeKeep';
import { tr } from '@i18n/useT';
import { timeOfDay } from '@i18n/dateText';
import { showToast } from '@platform/toast';
import { editStorage } from './editStorage';
import { newRoute } from './lanes';
import {
  ago,
  isNextcloud,
  reasonText,
  signsInOnline,
  sk,
  statusReason,
} from '@features/safeKeep/safeKeepText';
import {
  lanesEdited,
  loadSafeKeep,
  refreshStatus,
  refusal,
  resume,
  retry,
  setEnabled,
  useSafeKeep,
} from './safeKeepStore';
import { addStorage, reconnect } from './storageForms';

/** Dashcam footage keeps its own rule. */
const small = (r: Route) => r.lane !== 'archive';
const isOn = (d?: Storage) => !!d && d.enabled !== false;
const routesOf = (c: SafeKeepConfig) => c.routes ?? [];
const storagesOf = (c: SafeKeepConfig) => c.destinations ?? [];
const targets = (c: SafeKeepConfig, r: Route) =>
  storagesOf(c).filter(d => r.dest?.includes(d.id));

export const archiveRoute = (c: SafeKeepConfig) =>
  routesOf(c).find(r => r.lane === 'archive' && !!r.dest?.length);

/** The storages in use; all of them when every one is turned off. */
function active(c: SafeKeepConfig): Storage[] {
  const on = storagesOf(c).filter(isOn);
  return on.length ? on : storagesOf(c);
}
const isUsed = (c: SafeKeepConfig, d: Storage) =>
  routesOf(c).some(r => r.dest?.includes(d.id));

export function destinationNames(c: SafeKeepConfig): string {
  const used = storagesOf(c).filter(d => isUsed(c, d));
  const on = used.filter(isOn);
  const shown = on.length ? on : used.length ? used : active(c);
  return shown.map(d => d.name).join(', ');
}

function usesMobile({ preset, network }: Rule): boolean {
  const mobile = network?.mobile;
  return (
    preset === 'wifi_or_mobile' ||
    (preset === 'custom' && !!mobile && mobile !== 'off')
  );
}

/** custom: another rule is set in the advanced options; '': nothing to change. */
export function mobileMode(c: SafeKeepConfig): 'on' | 'off' | 'custom' | '' {
  const presets = routesOf(c)
    .filter(small)
    .map(r => r.rule?.preset);
  if (!presets.length) return '';
  if (presets.every(p => p === 'wifi_or_mobile')) return 'on';
  if (!presets.every(p => p === 'wifi_any')) return 'custom';
  // "Wi-Fi only" would be false while the footage's own rule uses mobile data.
  return usesMobile(archiveRoute(c)?.rule ?? {}) ? 'custom' : 'off';
}

export const snapshotsOnMobile = (c: SafeKeepConfig) =>
  routesOf(c).some(
    r => r.lane === 'evidence' && r.rule?.network?.mobile === 'snapshots',
  );

async function send(work: () => Promise<Reply>) {
  const r = await work();
  if (!r.success) showToast(refusal(r), 'error');
  await loadSafeKeep();
}

let writes: Promise<void> = Promise.resolve();

/** Taps are written one after another, each over the rules the car has at that moment. */
function writeRoutes(change: (routes: Route[], c: SafeKeepConfig) => Route[]) {
  writes = writes.then(async () => {
    if (useSafeKeep.getState().stale) return;
    // Saving those edits later would put the old rules back over this tap.
    if (lanesEdited()) {
      showToast(sk('simple_save_lanes_first'), 'warn');
      return;
    }
    const { config } = await safeKeepApi.config();
    if (!config) {
      showToast(tr('common.error'), 'error');
      return loadSafeKeep();
    }
    await send(() =>
      safeKeepApi.save({ routes: change(routesOf(config), config) }),
    );
  });
  return writes;
}

export const onMobileData = (on: boolean) =>
  writeRoutes(routes =>
    routes.map(r =>
      small(r) && r.rule?.preset === (on ? 'wifi_any' : 'wifi_or_mobile')
        ? {
            ...r,
            rule: { ...r.rule, preset: on ? 'wifi_or_mobile' : 'wifi_any' },
          }
        : r,
    ),
  );

/** Off and on again brings back the same rule. */
let lastFootage: Route | undefined;

export const copyDashcam = (on: boolean) =>
  writeRoutes((routes, c) => {
    const now = routes.find(r => r.lane === 'archive');
    const rest = routes.filter(small);
    if (!on) {
      lastFootage = now ?? lastFootage;
      return rest;
    }
    const fresh = newRoute('archive', active(c));
    const route = now ?? lastFootage ?? fresh;
    const to = targets(c, route);
    return [
      ...rest,
      { ...route, dest: to.some(isOn) ? to.map(d => d.id) : fresh.dest },
    ];
  });

/**
 * Rules left without a storage go to the ones in use. When nothing is sent anywhere, clips and trips are added too, and
 * the settings when there was no rule at all.
 */
const copyDefaults = () =>
  writeRoutes((routes, c) => {
    const live = routes.some(r => targets(c, r).length);
    const wanted: LaneId[] = live
      ? []
      : routes.length
      ? ['evidence', 'trips']
      : ['evidence', 'trips', 'settings'];
    return [
      ...routes.map(r =>
        targets(c, r).length
          ? r
          : { ...r, dest: newRoute(r.lane, active(c)).dest },
      ),
      ...wanted
        .filter(id => !routes.some(r => r.lane === id))
        .map(id => newRoute(id, active(c))),
    ];
  });

export interface Problem {
  text: string;
  button?: string;
  fix?: () => void;
  /** Only some files failed: the rest goes on. */
  minor?: boolean;
}

/** The first problem a driver can do something about. */
export function problemOf(
  s: SafeKeepStatus,
  c: SafeKeepConfig,
): Problem | null {
  const all = storagesOf(c);
  const routes = routesOf(c);
  if (c.enabled && !s.enabled)
    return {
      text: sk('simple_not_started'),
      button: sk('simple_try_again'),
      fix: () => void setEnabled(true),
    };
  if (!s.enabled) return null;
  if (!all.length)
    return {
      text: sk('simple_choose_text'),
      button: sk('simple_choose_where'),
      fix: () => void addStorage(),
    };
  // A storage that is off matters only when something is sent nowhere else.
  const off = routes
    .map(r => targets(c, r))
    .find(to => to.length > 0 && !to.some(isOn))?.[0];
  if (off)
    return {
      text: sk('simple_dest_off', { name: off.name }),
      button: sk('simple_turn_on'),
      fix: () =>
        void send(() => safeKeepApi.updateStorage(off.id, { enabled: true })),
    };
  for (const d of all) {
    if (!isOn(d) || !isUsed(c, d)) continue;
    const { name } = d;
    const state = s.destinations?.find(x => x.id === d.id);
    if (state?.state === 'needs_auth') {
      const online = signsInOnline(d) || isNextcloud(d);
      return {
        text: sk('simple_signin', { name }),
        button: sk(online ? 'simple_signin_btn' : 'simple_fix_conn'),
        fix: () => void (online ? reconnect(d) : editStorage(d)),
      };
    }
    if (state?.state === 'auth_retry')
      return {
        text: statusReason(s, 'auth_retry', state),
        button: sk('simple_fix_conn'),
        fix: () => void editStorage(d),
      };
    if (state?.state === 'quota_full')
      return { text: sk('simple_full', { name }) };
  }
  if (s.paused)
    return {
      text: sk('simple_paused_note'),
      button: sk('simple_resume'),
      fix: () => void resume(),
    };
  if (!routes.some(r => targets(c, r).length))
    return {
      text: sk('simple_nothing'),
      button: sk('simple_copy_defaults'),
      fix: () => void copyDefaults(),
    };
  if (routes.some(r => small(r) && !targets(c, r).length))
    return {
      text: sk('simple_orphans'),
      button: sk('simple_copy_again'),
      fix: () => void copyDefaults(),
    };
  const failed = Object.values(s.backlog ?? {}).reduce(
    (n, lane) => n + (lane?.failed ?? 0),
    0,
  );
  if (!failed) return null;
  return {
    minor: true,
    text: sk('simple_failed', { count: failed }),
    button: sk('simple_try_again'),
    fix: async () => {
      await retry();
      setTimeout(refreshStatus, 800);
    },
  };
}

/** Waits that mobile data can end; one for home Wi-Fi or the local network it can't. */
const WIFI_WAITS = ['waiting_wifi', 'hotspot_is_mobile'];

/** What it is doing now, in one line. */
export function nowText(
  s: SafeKeepStatus,
  c: SafeKeepConfig,
  problem: Problem | null,
): string {
  const all = storagesOf(c);
  if (c.enabled && !s.enabled) return sk('simple_not_running');
  if (!s.enabled) return sk(all.length ? 'simple_off' : 'simple_off_new');
  if (!all.length) return sk('simple_no_storage');
  if (s.paused)
    return s.pausedUntil
      ? sk('st_paused_until', { time: timeOfDay(s.pausedUntil) })
      : sk('st_paused');
  const waiting = Object.entries(s.backlog ?? {});
  const count = (list: typeof waiting) =>
    list.reduce((n, [, lane]) => n + (lane?.count ?? 0), 0);
  const pending = count(waiting);
  // Footage that waits for home Wi-Fi isn't being copied now.
  const first = count(waiting.filter(([lane]) => lane !== 'archive'));
  if (s.state === 'uploading')
    return sk('simple_copying', {
      count: Math.max(s.current?.length ?? 0, first, 1),
    });
  if (s.state === 'waiting' || pending) {
    const { reason = '' } = s;
    const text = statusReason(s, reason);
    if (!text || reasonText(reason) === reason.replace(/_/g, ' '))
      return sk('simple_waiting');
    const canUseMobile =
      WIFI_WAITS.includes(reason) &&
      mobileMode(c) === 'off' &&
      (c.limits?.mobileCapMb ?? 500) > 0 &&
      first > 0;
    return canUseMobile ? sk('simple_wifi_hint', { reason: text }) : text;
  }
  if (problem)
    return sk(problem.minor ? 'simple_rest_copied' : 'simple_attention');
  const last = Math.max(
    s.lastOkAt ?? 0,
    ...(s.destinations ?? []).map(d => d.lastOkAt ?? 0),
  );
  return last ? sk('simple_done', { ago: ago(last) }) : sk('simple_ready');
}
