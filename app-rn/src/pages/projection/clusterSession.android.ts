// Car: what is on the driver cluster and everything the page can do to it (ProjectionFragment's state machine).
// Requests run one at a time, in order: a status read never overtakes the cast or stop before it.
import { useSyncExternalStore } from 'react';
import {
  clusterToolsApi,
  projectionApi as api,
  type ClusterApp,
  type ClusterStatus,
  type Edges,
} from '@api/endpoints/projection';
import { tr } from '@i18n/useT';
import {
  projectionNative as app,
  type MapArea,
  type SavedProjection,
} from '@platform/projectionNative';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';
import {
  fromParts,
  matchPreset,
  presetWindow,
  refit,
  sameWindow,
  toParts,
  type Panel,
  type PresetWindow,
  type Window,
} from '@lib/windowGeometry';
import { clamp } from '@lib/values';
import { makeQueue } from '@lib/queue';

export const MIRROR = {
  STOPPED: 0,
  ACTIVE: 1,
  NO_PROJECTION: 2,
  UNSUPPORTED: 3,
  SERVICE_DOWN: 5,
} as const;

export const SLIDERS = [
  ['di5HostedWidthPercent', 'projection.hosted_width', 20, 100, 100],
  ['di5HostedHeightPercent', 'projection.hosted_height', 20, 100, 100],
  ['di5HostedXOffsetPercent', 'projection.hosted_x_offset', 0, 100, 50],
  ['di5HostedYOffsetPercent', 'projection.hosted_y_offset', 0, 100, 50],
  [
    'di5HostedContentScalePercent',
    'projection.hosted_content_scale',
    50,
    150,
    100,
  ],
  ['di5DirectScalePercent', 'projection.direct_scale', 50, 150, 100],
] as const;
export type SliderKey = (typeof SLIDERS)[number][0];

const POLL_MS = 1500;
const RETRY_MS = 1000;
const RETRIES = 8;
/** A tap meant for Stop must not start the tile that takes its place as a cast ends. */
const TILE_GUARD_MS = 600;
const PUBLISH_EVERY_MS = 3000;

/** Its key in the settings. */
const SWITCH_KEY = {
  sealion7_hdmi: 'sealion7FullHdmiProjection',
  di5_hdmi_experiment: 'di5HdmiClusterExperiment',
  d50f_display: 'd50fClusterDisplay',
} as const;
export type ClusterSwitch = keyof typeof SWITCH_KEY;

const switchOf = (st: ClusterStatus): ClusterSwitch | null =>
  st.sealion7FullHdmiSupported
    ? 'sealion7_hdmi'
    : st.di5HdmiExperimentAvailable
    ? 'di5_hdmi_experiment'
    : st.d50fClusterDisplayAvailable
    ? 'd50f_display'
    : null;

export interface ClusterState {
  apps: ClusterApp[] | null;
  icons: Record<string, string>;
  favorites: string[];
  selected: string;

  casting: boolean;
  castInFlight: boolean;
  /** Reading the apps, or a stop on its way. */
  busy: boolean;
  castPackage: string;
  layoutActive: boolean;
  layoutBusy: boolean;
  /** DiLink 5 hardware whose vehicle mode isn't set: nothing can be cast. */
  modeRequired: boolean;
  /** Why nothing is on the cluster (under the picker). */
  notice: string | null;

  panel: Panel;
  box: Window;
  mirror: number;
  adjusting: boolean;
  aspectLocked: boolean;
  scaleMode: number;

  transport: string;
  transportSource: string;
  transportConfigured: string;
  path: string;
  target: string;
  pathActive: string;
  displays: [physical: number, content: number];
  sliders: Record<SliderKey, number>;
  /** The opt-in switch for this head unit's own cluster, if it needs one. */
  hdmi: {
    kind: ClusterSwitch | null;
    enabled: boolean;
    saving: boolean;
  };
  mapArea: MapArea | null;

  autoStart: boolean;
  speed: boolean;
  adas: boolean;
}

const START: ClusterState = {
  apps: null,
  icons: {},
  favorites: [],
  selected: '',
  casting: false,
  castInFlight: false,
  busy: false,
  castPackage: '',
  layoutActive: false,
  layoutBusy: false,
  modeRequired: false,
  notice: null,
  panel: [1920, 720],
  box: [0, 0, 1920, 720],
  mirror: MIRROR.STOPPED,
  adjusting: false,
  aspectLocked: false,
  scaleMode: 0,
  transport: '',
  transportSource: '',
  transportConfigured: 'auto',
  path: 'auto',
  target: 'standard',
  pathActive: 'none',
  displays: [-1, -1],
  sliders: Object.fromEntries(SLIDERS.map(s => [s[0], s[4]])) as Record<
    SliderKey,
    number
  >,
  hdmi: { kind: null, enabled: false, saving: false },
  mapArea: null,
  autoStart: false,
  speed: false,
  adas: false,
};

/** The fixed map area of an Android Automotive cluster: no window of its own, no touches. */
export const isHosted = (s: ClusterState) => s.transport === 'aaos_hdmi';
export const isDiLink5 = (s: ClusterState) =>
  s.transport.toLowerCase() === 'dilink5';
export const isLive = (s: ClusterState) =>
  s.casting || s.layoutBusy || s.castInFlight;
const inLayout = (s: ClusterState) => s.layoutActive || s.layoutBusy;
export const canEditWindow = (s: ClusterState) =>
  !isHosted(s) && !inLayout(s) && !s.castInFlight;
export const canResize = (s: ClusterState) =>
  s.casting && !isHosted(s) && !inLayout(s);

const edges = ([l, t, r, b]: Window): Edges => ({ l, t, r, b });
const warn = (text: string) => showToast(tr(text), 'warn');
const fail = (text: string) => showToast(tr(text), 'error');

type MirrorView = { check: () => void; restart: () => void };

class ClusterSession {
  state = START;
  /** The mirror on screen, while there is one. */
  mirrorView: MirrorView | null = null;

  private listeners = new Set<() => void>();
  private shown = false;
  /** One visit of the page: replies to an earlier one are dropped. */
  private visit = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Stops so far: a status asked for before one is out of date. */
  private stops = 0;

  private saved: SavedProjection | null = null;
  private generation = 0;
  private layoutGeneration = 0;
  /** The app the window on screen belongs to; only restoreWindow changes it. */
  private boxPackage = '';
  /** That app's window isn't known (yet): the one on screen must not be saved as its own. */
  private boxUnknown = false;
  /** The car places the window itself (hosted overlay, factory mini-map): this is where. */
  private carWindow: { owns: boolean; at: Window | null } = {
    owns: false,
    at: null,
  };
  private commitSeq = 0;
  private dragging = false;
  private dragSending = false;
  private pendingAdjust = '';
  private noticeFromMode = false;
  private tilesShownAt = 0;
  private stickyError = '';
  private publishedAt = 0;
  private transportSaving = false;
  private roadSenseAutoProject = false;
  private overlayWrites = { speed: 0, adas: 0 };

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };

  private set(patch: Partial<ClusterState>) {
    const live = isLive(this.state);
    this.state = { ...this.state, ...patch };
    if (live && !isLive(this.state)) this.tilesShownAt = Date.now();
    this.listeners.forEach(l => l());
  }

  /** After everything asked before it; its own failure holds up nothing. */
  private queue = makeQueue();

  // ---- The page comes and goes ----

  async open() {
    this.shown = true;
    const visit = ++this.visit;
    if (!this.saved) {
      const saved = await app.saved().catch(() => null);
      if (visit !== this.visit) return;
      if (saved) {
        this.saved = saved;
        this.set({
          scaleMode: saved.scaleMode,
          aspectLocked: saved.aspectLock,
          favorites: saved.favorites,
        });
      }
    }
    this.poll(visit);
    this.loadApps();
    this.readSwitches();
  }

  close() {
    this.shown = false;
    this.visit++;
    clearTimeout(this.timer);
    this.keepWindow();
    this.dragging = false;
    this.set({ adjusting: false, mirror: MIRROR.STOPPED });
  }

  private poll(visit: number) {
    const run = async () => {
      const { stops } = this;
      const status = await this.queue(api.status);
      if (visit !== this.visit) return;
      if (status && stops === this.stops) this.apply(status);
      this.timer = setTimeout(run, POLL_MS);
    };
    clearTimeout(this.timer);
    run();
  }

  private apply(st: ClusterStatus) {
    const was = this.state;
    const wasGeneration = this.generation;
    const layouts = st.layouts;
    const layoutActive = st.layoutActive ?? layouts?.active ?? false;
    const layoutBusy = st.layoutBusy ?? layouts?.busy ?? false;
    const layoutGeneration = st.layoutGeneration ?? layouts?.generation ?? 0;
    const layoutChanged =
      was.layoutActive !== layoutActive ||
      this.layoutGeneration !== layoutGeneration;
    this.layoutGeneration = layoutGeneration;
    this.generation = st.castSessionGeneration ?? 0;

    const transport = st.clusterTransport ?? '';
    const modeRequired =
      !!st.dilink5Hardware &&
      (st.vehicleMode ?? 'default').toLowerCase() !== 'dilink5' &&
      (transport || 'legacy').toLowerCase() !== 'dilink5';
    const casting = !!st.casting || layoutActive;
    const castPackage = st.castPackage ?? '';
    const at = st.miniMapProjectionBounds ?? st.hostedProjectionBounds;
    this.carWindow = {
      owns: st.projectionPathActive === 'hosted' || !!st.factoryMiniMap,
      at:
        at && at.l >= 0 && at.t >= 0 && at.r > at.l && at.b > at.t
          ? [at.l, at.t, at.r, at.b]
          : null,
    };
    const recast =
      was.castPackage !== castPackage || wasGeneration !== this.generation;
    // A late reply must not be taken for one about the new session.
    if (recast) this.commitSeq++;

    const kind = switchOf(st);

    const width = (layoutActive ? layouts?.width : undefined) ?? st.panelW ?? 0;
    const height =
      (layoutActive ? layouts?.height : undefined) ?? st.panelH ?? 0;
    const panel: Panel = width > 0 && height > 0 ? [width, height] : was.panel;
    const panelChanged = panel[0] !== was.panel[0] || panel[1] !== was.panel[1];

    this.set({
      casting,
      castPackage,
      layoutActive,
      layoutBusy,
      modeRequired,
      transport,
      ...(!this.transportSaving && {
        transportSource: st.clusterTransportSource ?? '',
        transportConfigured:
          st.clusterTransportConfigured || was.transportConfigured,
      }),
      adjusting:
        was.adjusting && casting && !layoutActive && transport !== 'aaos_hdmi',
      hdmi: was.hdmi.saving
        ? { ...was.hdmi, kind }
        : {
            kind,
            enabled: !!kind && !!st[SWITCH_KEY[kind]],
            saving: false,
          },
      path: st.projectionPathConfigured ?? 'auto',
      target: st.projectionTargetConfigured ?? 'standard',
      pathActive: st.projectionPathActive ?? 'none',
      displays: [st.physicalDisplayId ?? -1, st.contentDisplayId ?? -1],
      sliders: Object.fromEntries(
        SLIDERS.map(([key, , min, max, start]) => [
          key,
          clamp(st[key] ?? start, min, max),
        ]),
      ) as Record<SliderKey, number>,
      ...(panelChanged && {
        panel,
        box: fromParts(toParts(was.box, was.panel), panel, this.aspect(panel)),
      }),
      ...(!casting && { mirror: MIRROR.STOPPED }),
    });
    if (transport === 'aaos_hdmi')
      app
        .mapArea()
        .then(mapArea => this.set({ mapArea }))
        .catch(() => undefined);
    else if (was.mapArea) this.set({ mapArea: null });

    if (
      st.casting &&
      castPackage &&
      (recast || (this.carWindow.owns && !this.dragging))
    )
      this.restoreWindow(castPackage);

    if (!casting) {
      if (modeRequired) {
        const text = tr('projection.dilink5_mode_required');
        this.sticky(text);
        if (this.state.notice !== text) this.setNotice(text, true);
      } else {
        this.stickyError = '';
        if (this.noticeFromMode) this.setNotice(null);
      }
      return;
    }
    if (this.state.mirror === MIRROR.ACTIVE && (panelChanged || layoutChanged))
      this.mirrorView?.restart();
    else this.mirrorView?.check();
  }

  // ---- The mirror ----

  mirrorChanged(mirror: number) {
    if (!this.shown || !this.state.casting) return;
    this.set({ mirror });
    if (mirror === MIRROR.UNSUPPORTED)
      this.sticky(tr('projection.status_unsupported'));
    else if (mirror === MIRROR.SERVICE_DOWN) {
      // Told only once asking again didn't help.
      if (Date.now() - this.publishedAt < PUBLISH_EVERY_MS)
        this.sticky(tr('projection.status_service_down'));
      else {
        this.publishedAt = Date.now();
        api.publishMirror();
      }
    } else if (mirror === MIRROR.ACTIVE) this.stickyError = '';
  }

  /** An error the polls keep finding is said once. */
  private sticky(text: string) {
    if (this.stickyError === text) return;
    this.stickyError = text;
    showToast(text, 'error');
  }

  /** A touch on the mirror, for cars that don't take the finger's every move. */
  touch(event: { type: 'tap' | 'swipe'; [at: string]: number | string }) {
    const layoutGeneration = this.state.layoutActive
      ? this.layoutGeneration
      : 0;
    const visit = this.visit;
    this.queue(async () => {
      if (visit !== this.visit || this.state.mirror !== MIRROR.ACTIVE) return;
      await api.touch({ ...event, layoutGeneration });
    });
  }

  // ---- Apps ----

  private async loadApps() {
    this.set({ busy: true });
    const reply = await this.queue(api.apps);
    const apps = (reply?.apps ?? []).filter(a => a.package);
    const picked = this.saved?.picked ?? '';
    this.set({
      apps,
      busy: false,
      selected: apps.some(a => a.package === picked) ? picked : '',
    });
    const { casting, castPackage, selected } = this.state;
    this.restoreWindow(casting && castPackage ? castPackage : selected);
    const missing = apps
      .map(a => a.package)
      .filter(p => !(p in this.state.icons));
    if (!missing.length) return;
    const icons = await app.appIcons(missing).catch(() => ({}));
    this.set({ icons: { ...this.state.icons, ...icons } });
  }

  toggleFavorite(pkg: string) {
    const now = this.state.favorites;
    const favorites = now.includes(pkg)
      ? now.filter(p => p !== pkg)
      : [...now, pkg];
    app.saveFavorites(favorites);
    this.set({ favorites });
  }

  /** False: the app is the one on the cluster, so its menu opens instead. */
  tapApp(pkg: string): boolean {
    const s = this.state;
    if (!s.casting && Date.now() - this.tilesShownAt < TILE_GUARD_MS)
      return true;
    if (s.casting && s.castPackage === pkg) return false;
    this.cast(pkg);
    return true;
  }

  /** `adjust`: open the window's frame once the app is there. */
  async cast(pkg: string, adjust = false) {
    const s = this.state;
    if (s.castInFlight || s.hdmi.saving) return;
    this.pendingAdjust = adjust ? pkg : '';
    if (!this.noticeFromMode) this.setNotice(null);
    if (s.adjusting) this.toggleAdjust();
    if (this.saved) this.saved.picked = pkg;
    app.savePicked(pkg);
    this.set({ selected: pkg });
    if (!s.casting) this.restoreWindow(pkg);
    if (inLayout(s)) return fail('projection.cluster_layouts_stop_first');
    if (s.modeRequired) return fail('projection.dilink5_mode_required');

    this.set({ castInFlight: true });
    // Read the cluster either way: after a failed switch the app before may still be on it.
    const [result, status] = await this.queue(async () => [
      await api.cast(pkg),
      await api.status(),
    ]);
    const { success } = result;
    this.set({
      castInFlight: false,
      casting: success || !!status?.casting,
      castPackage: success ? pkg : status?.castPackage ?? '',
    });
    if (status) this.apply(status);
    if (success && this.boxPackage !== pkg) this.restoreWindow(pkg);
    if (this.pendingAdjust === pkg) {
      this.pendingAdjust = '';
      if (success && this.shown && !this.state.adjusting) this.toggleAdjust();
    }
    if (success) {
      // The app cast last is the one the car starts with.
      this.queue(() => api.saveConfig('projection', { autoStartPackage: pkg }));
      setTimeout(() => this.mirrorView?.check(), 600);
    } else this.castFailed(result.reason ?? '', result.error ?? '');
  }

  private castFailed(reason: string, error: string) {
    const idle = !this.state.casting;
    if (reason === 'not_installed') {
      fail('projection.app_uninstalled');
      this.loadApps();
    } else if (reason === 'dilink5_mode_required') {
      this.set({ modeRequired: true });
      fail('projection.dilink5_mode_required');
      if (idle) this.setNotice(tr('projection.dilink5_mode_required'), true);
    } else if (reason === 'oem_cluster_takeover') {
      fail('projection.oem_cluster_takeover');
      if (idle) this.setNotice(tr('projection.oem_cluster_takeover'));
    } else showToast(error || tr('projection.cast_failed'), 'error');
  }

  private setNotice(notice: string | null, fromMode = false) {
    this.noticeFromMode = !!notice && fromMode;
    this.set({ notice });
  }

  async stop() {
    const layout = inLayout(this.state);
    this.stops++;
    this.generation = 0;
    this.carWindow = { owns: false, at: null };
    this.commitSeq++;
    this.set({
      busy: true,
      adjusting: false,
      casting: false,
      castPackage: '',
      layoutBusy: layout || this.state.layoutBusy,
      mirror: MIRROR.STOPPED,
    });
    await this.queue(layout ? stopLayout : api.stop);
    this.set({ busy: false });
  }

  // ---- The app's window ----

  private aspect(panel = this.state.panel) {
    return this.state.aspectLocked ? panel[0] / panel[1] : null;
  }

  /** The app the window on screen describes: after a stop still the one before, not the app last picked. */
  private windowOwner() {
    const { casting, castPackage, selected } = this.state;
    return this.boxPackage || (casting && castPackage) || selected;
  }

  private savedWindow(pkg: string): Window | null {
    const w = this.saved?.windows[pkg];
    return w ? [w.l, w.t, w.r, w.b] : null;
  }

  private saveLocally(pkg: string, box: Window) {
    const at = edges(toParts(box, this.state.panel));
    if (this.saved) this.saved.windows[pkg] = at;
    app.saveWindow(pkg, at);
  }

  /** Saved here and, with nothing on the cluster, in the car: casts without this page use that one. */
  private keepWindow() {
    const s = this.state;
    const pkg = this.windowOwner();
    if (!pkg || this.boxUnknown || isHosted(s) || inLayout(s)) return;
    const { box, panel } = s;
    this.saveLocally(pkg, box);
    if (!s.casting) this.queue(() => api.saveWindow(pkg, toParts(box, panel)));
  }

  /** Shows this app's own window, and has the cluster take it if the app is on it. */
  private async restoreWindow(pkg: string) {
    const s = this.state;
    if (isHosted(s) || inLayout(s)) return;
    if (s.casting && s.castPackage && s.castPackage !== pkg) return;
    this.boxPackage = pkg;
    this.boxUnknown = true;
    if (this.showCarWindow()) return;
    let parts = pkg ? this.savedWindow(pkg) : null;
    if (!parts && pkg) {
      const reply = await this.queue(api.config);
      if (this.boxPackage !== pkg || isHosted(this.state)) return;
      // Unknown is not "none saved": showing Full could overwrite the car's.
      if (this.showCarWindow() || !reply) return;
      const at = reply.config?.projection?.windows?.[pkg];
      const { l, t, r, b } = at ?? {};
      if (
        l !== undefined &&
        t !== undefined &&
        r !== undefined &&
        b !== undefined &&
        r > l &&
        b > t
      ) {
        parts = [l, t, r, b];
        this.saveLocally(
          pkg,
          fromParts(parts, this.state.panel, this.aspect()),
        );
      }
    }
    const { panel } = this.state;
    this.boxUnknown = false;
    this.set({
      box: parts
        ? fromParts(parts, panel, this.aspect())
        : presetWindow('full', panel),
    });
    if (parts && this.state.casting && !isDiLink5(this.state)) this.commit();
  }

  private showCarWindow(): boolean {
    if (!this.state.casting || !this.carWindow.owns) return false;
    const { at } = this.carWindow;
    if (at) this.boxUnknown = false;
    if (at && !sameWindow(at, this.state.box)) this.set({ box: at });
    return true;
  }

  /** The frame was dragged: `done` when the finger is up. */
  dragged(box: Window, done: boolean) {
    this.dragging = !done;
    const s = this.state;
    if (isHosted(s) || inLayout(s)) return;
    if (done) return this.move(box);
    if (!s.casting || this.dragSending) return;
    // The next frame waits for this one: a slow car must not fall behind the finger.
    this.dragSending = true;
    const pkg = this.windowOwner();
    this.queue(() => api.resize(box, false, pkg, this.generation)).finally(
      () => (this.dragSending = false),
    );
  }

  private move(box: Window) {
    this.boxUnknown = false;
    this.set({ box });
    this.keepWindow();
    if (this.state.casting) this.commit();
  }

  private commit() {
    if (inLayout(this.state)) return;
    this.sendCommit(++this.commitSeq, this.windowOwner(), this.generation, 0);
  }

  private async sendCommit(
    seq: number,
    pkg: string,
    generation: number,
    attempt: number,
  ) {
    const sent = this.state.box;
    const r = await this.queue(() => api.resize(sent, true, pkg, generation));
    if (
      !r.success ||
      seq !== this.commitSeq ||
      pkg !== this.windowOwner() ||
      generation !== this.generation
    )
      return;
    // The cast is still starting: the same window again shortly.
    if (r.retryable && this.state.casting && attempt < RETRIES) {
      setTimeout(() => {
        if (seq === this.commitSeq && this.state.casting && !this.dragging)
          this.sendCommit(seq, pkg, generation, attempt + 1);
      }, RETRY_MS);
      return;
    }
    const at = r.bounds;
    if (r.applied && at && !this.dragging) {
      const [l, t, right, b] = this.state.box;
      const box: Window = [at.l ?? l, at.t ?? t, at.r ?? right, at.b ?? b];
      if (!sameWindow(box, this.state.box)) {
        this.set({ box });
        this.saveLocally(pkg, box);
      }
    }
    if (!r.applied && !r.deferred && !r.retryable && r.reason)
      warn('projection.resize_not_applied');
  }

  toggleAdjust() {
    const s = this.state;
    if (isHosted(s) || inLayout(s)) return;
    this.dragging = false;
    this.set({ adjusting: !s.adjusting });
    if (s.adjusting) this.keepWindow();
  }

  resizeApp(pkg: string) {
    const s = this.state;
    if (s.casting && s.castPackage === pkg) {
      if (!s.adjusting) this.toggleAdjust();
    } else this.cast(pkg, true);
  }

  presetOf(pkg: string): PresetWindow | null {
    const { casting, castPackage, box, panel } = this.state;
    const parts =
      casting && castPackage === pkg
        ? toParts(box, panel)
        : this.savedWindow(pkg);
    return parts ? matchPreset(parts, panel) : 'full';
  }

  applyPreset(pkg: string, which: PresetWindow) {
    const s = this.state;
    if (!canEditWindow(s)) return;
    const box = presetWindow(which, s.panel);
    // The app the frame describes moves with it, or closing the page would save the frame over this.
    if (s.casting ? s.castPackage === pkg : this.boxPackage === pkg)
      return this.move(box);
    this.saveLocally(pkg, box);
    this.queue(() => api.saveWindow(pkg, toParts(box, s.panel)));
  }

  // ---- Settings ----

  setAspectLocked(on: boolean) {
    app.saveAspectLock(on);
    if (this.saved) this.saved.aspectLock = on;
    this.set({ aspectLocked: on });
    const { box, panel } = this.state;
    if (on) this.move(refit(box, panel[0] / panel[1], panel));
  }

  setScale(scaleMode: number) {
    app.saveScale(scaleMode);
    this.set({ scaleMode });
  }

  private async readSwitches() {
    const writes = { ...this.overlayWrites };
    const reply = await this.queue(api.config);
    const c = reply?.config;
    if (!c) return;
    this.roadSenseAutoProject = !!c.navMap?.autoProjectCluster;
    const seen = c.surveillance ?? {};
    this.set({
      autoStart: !!c.projection?.autoStartOnAcc,
      ...(writes.speed === this.overlayWrites.speed && {
        speed: seen.clusterSpeedEnabled === true,
      }),
      ...(writes.adas === this.overlayWrites.adas && {
        adas: seen.clusterAdasHideEnabled === true,
      }),
    });
  }

  async setAutoStart(on: boolean) {
    const { casting, castPackage, selected } = this.state;
    if (!on) {
      this.set({ autoStart: false });
      const ok = await this.queue(() =>
        api.saveConfig('projection', { autoStartOnAcc: false }),
      );
      if (!ok) this.set({ autoStart: true });
      return;
    }
    const pkg = (casting && castPackage) || selected;
    if (!pkg) return warn('projection.autostart_need_app');
    this.set({ autoStart: true });
    let ok = true;
    if (this.roadSenseAutoProject) {
      ok = await confirm({
        title: tr('projection.autostart_conflict_title'),
        message: tr('projection.autostart_conflict_body'),
        confirmLabel: tr('projection.autostart_conflict_confirm'),
        cancelLabel: tr('common.action_cancel'),
      });
      // RoadSense lets go first: the two are never both on.
      if (ok)
        ok = await this.queue(() =>
          api.saveConfig('navMap', { autoProjectCluster: false }),
        );
      if (ok) this.roadSenseAutoProject = false;
    }
    if (ok)
      ok = await this.queue(() =>
        api.saveConfig('projection', {
          autoStartOnAcc: true,
          autoStartPackage: pkg,
        }),
      );
    if (!ok) this.set({ autoStart: false });
  }

  /** Both are RoadSense's switches too. */
  async setOverlay(which: 'speed' | 'adas', on: boolean) {
    const write = ++this.overlayWrites[which];
    this.set({ [which]: on });
    const key =
      which === 'speed' ? 'clusterSpeedEnabled' : 'clusterAdasHideEnabled';
    const ok = await this.queue(() =>
      api.saveConfig('surveillance', { [key]: on }),
    );
    if (ok || write !== this.overlayWrites[which]) return;
    this.set({ [which]: !on });
    fail('projection.setting_save_failed');
  }

  async setTransport(transportConfigured: string) {
    const before = this.state.transportConfigured;
    this.transportSaving = true;
    this.set({ transportConfigured });
    const r = await this.queue(() => api.transport(transportConfigured));
    this.transportSaving = false;
    if (!r.success) {
      this.set({ transportConfigured: before });
      return fail('projection.transport_save_failed');
    }
    this.set({
      transport: r.clusterTransport || this.state.transport,
      transportSource: r.clusterTransportSource ?? '',
    });
    if (r.restartRequired) warn('projection.transport_restart_required');
  }

  async setPath(path: string) {
    const before = this.state.path;
    this.set({ path });
    const ok = await this.queue(() =>
      api.saveConfig('projection', { di5ProjectionTransport: path }),
    );
    if (!ok) this.set({ path: before });
  }

  async setTarget(target: string) {
    const before = this.state.target;
    this.set({ target });
    const ok = await this.queue(() =>
      api.saveConfig('projection', { di5ProjectionTarget: target }),
    );
    if (!ok) this.set({ target: before });
  }

  async setSlider(key: SliderKey, value: number) {
    this.set({ sliders: { ...this.state.sliders, [key]: value } });
    const ok = await this.queue(() =>
      api.saveConfig('projection', { [key]: value }),
    );
    if (!ok) fail('projection.setting_save_failed');
    else if (this.state.casting) warn('projection.transport_restart_required');
  }

  async setHdmi(enabled: boolean) {
    const { hdmi } = this.state;
    if (!hdmi.kind) return;
    const patch = { [SWITCH_KEY[hdmi.kind]]: enabled };
    // Some Sealion 7s are on with either switch: off clears both.
    if (!enabled && hdmi.kind !== 'd50f_display')
      patch[SWITCH_KEY.di5_hdmi_experiment] = false;
    this.set({ hdmi: { ...hdmi, enabled, saving: true } });
    const ok = await this.queue(() => api.saveConfig('projection', patch));
    this.set({
      hdmi: {
        ...this.state.hdmi,
        enabled: ok ? enabled : hdmi.enabled,
        saving: false,
      },
    });
    if (!ok) fail('projection.setting_save_failed');
  }
}

const stopLayout = () => clusterToolsApi.stopLayout();

export const cluster = new ClusterSession();

export const useCluster = () =>
  useSyncExternalStore(cluster.subscribe, () => cluster.state);
