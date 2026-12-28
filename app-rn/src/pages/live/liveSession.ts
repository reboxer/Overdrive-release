// Shared: the live camera: which view is on, starting it, changing it, and going on after a break (stream.js and
// live-view.html). The picture itself is LiveStream; it is on the page while `player` is set.
import { create } from 'zustand';
import {
  disableStream,
  enableStream,
  getQuality,
  setQuality,
  setView,
  VIEW,
  viewStatus,
  type ViewReply,
} from '@api/endpoints/streaming';
import i18next from '@i18n';
import { tr } from '@i18n/useT';
import { prepareDecoder, retireDecoder } from '@components/media/LiveStream';
import { showToast } from '@platform/toast';
import { askedToSignIn } from '@auth/signInGate';
import { makeQueue } from '@lib/queue';

export const QUALITIES = [
  'ULTRA_LOW',
  'LOW',
  'MEDIUM',
  'HIGH',
  'ULTRA_HIGH',
  'SMOOTH',
  'MAX',
];

interface Live {
  /** The view on screen; null: none. */
  view: number | null;
  /** The view that was tapped and is still starting. */
  pending: number | null;
  /** What covers the picture; live: nothing does. */
  phase: 'idle' | 'busy' | 'error' | 'live';
  message: string | null;
  link: 'idle' | 'connecting' | 'live';
  /** A new number is a new connection; null: none. */
  player: number | null;
  /** Asks the picture for word of its next frame. */
  round: number;
  /** null until the car has said which one is kept. */
  quality: string | null;
  aspect: number;
}

const START: Live = {
  view: null,
  pending: null,
  phase: 'idle',
  message: null,
  link: 'idle',
  player: null,
  round: 0,
  quality: null,
  aspect: 4 / 3,
};

export const useLiveSession = create<Live>(() => START);
const get = useLiveSession.getState;
const set = useLiveSession.setState;

const CLIENT = `live${Date.now().toString(36)}${Math.random()
  .toString(36)
  .slice(2)}`;
/** Counts choices: only the newest one may change anything. */
let selection = 0;
let players = 0;
let software = false;
/** What to go back to when the page is shown again; null: all cameras. */
let resume: number | null = null;
/** Requests that change the view go one after the other, so the last choice also reaches the car last. */
const queue = makeQueue();
const inTurn = <T>(mine: number, send: () => Promise<T>) =>
  queue(async () => (mine === selection ? send() : null));
const pick = (mine: number) => ({ client: CLIENT, selection: mine, software });
const route = (view: number, mine: number) =>
  inTurn(mine, () => setView(view, pick(mine)));
const turnOff = (mine: number) =>
  void inTurn(mine, disableStream).catch(() => undefined);

const usesDvr = (view: number) => view === VIEW.dvr || view === VIEW.allAndDvr;
const wait = (ms: number) => new Promise<void>(r => setTimeout(() => r(), ms));

const reasonText = (r: ViewReply) => {
  const key = r.errorCode ? `stream.${r.errorCode}` : '';
  return key && i18next.exists(key) ? tr(key) : r.error || null;
};

/** Asks for a view until the car shows it. null: a newer choice took over; a text: why it can't. */
async function settle(
  view: number,
  mine: number,
): Promise<true | string | null> {
  let reply = await route(view, mine);
  const waits = usesDvr(view)
    ? [500, 1000, 1500, 2000, 3000, 3000, 4000]
    : [500, 1000, 2000, 3000, 4000];
  let told = false;
  for (const ms of waits) {
    if (!reply || !reply.starting || reply.success) break;
    if (!told) {
      told = true;
      const text = reasonText(reply);
      // Over a running picture it is only said in passing.
      if (text && get().player === null) set({ phase: 'busy', message: text });
      else if (text) showToast(text);
    }
    await wait(ms);
    if (mine !== selection) return null;
    // The car finishes warming up the windshield camera by itself.
    const look =
      usesDvr(view) && !/^(pano|stream)_starting$/.test(reply.errorCode ?? '');
    const before: ViewReply = reply;
    reply = await (look
      ? viewStatus(view, pick(mine))
      : route(view, mine)
    ).catch(() => before);
  }
  if (mine !== selection) return null;
  if (!reply || reply.cancelled) return tr('stream.view_unavailable');
  if (reply.success) return true;
  if (reply.starting) return tr('stream.start_failed');
  return reasonText(reply) ?? tr('stream.view_unavailable');
}

function fail(text: string) {
  resume = null;
  set({
    phase: 'error',
    message: text,
    view: null,
    pending: null,
    player: null,
    link: 'idle',
  });
}

async function start(view: number, mine: number) {
  set({
    pending: view,
    phase: 'busy',
    message: null,
    link: 'connecting',
    player: null,
  });
  resume = view;
  const old = () => mine !== selection;
  try {
    software = (await prepareDecoder()) === 'software';
  } catch {
    if (!old()) fail(tr('stream.decoder_failed'));
    return;
  }
  try {
    const { quality } = get();
    if (quality) await setQuality(quality).catch(() => undefined);
    if (old()) return;
    const shown = await settle(view, mine);
    if (shown === null || old()) return;
    if (shown !== true) {
      turnOff(mine);
      return fail(shown);
    }
  } catch (e) {
    if (old()) return;
    turnOff(mine);
    askedToSignIn(e);
    return fail(tr('stream.view_unavailable'));
  }
  const on = await enableStream(software).catch(() => false);
  if (old()) return;
  if (!on) {
    turnOff(mine);
    return fail(tr('liveview.enable_failed'));
  }
  set({ view, pending: null, player: ++players, round: get().round + 1 });
}

async function change(view: number, mine: number) {
  const before = get().view!;
  set({ pending: view });
  const shown = await settle(view, mine).catch(() =>
    tr('stream.view_unavailable'),
  );
  if (shown === null || mine !== selection) return;
  if (shown === true) {
    resume = view;
    set({ view, pending: null, link: 'connecting', round: get().round + 1 });
    return;
  }
  // The picture never stopped: it stays on what it showed.
  set({ pending: null });
  showToast(shown, 'error');
  route(before, mine).catch(() => undefined);
}

/** A tap on a camera: shows it; on the one being shown, stops it. */
export function selectView(view: number): void {
  const s = get();
  if (s.pending === view) return;
  const mine = ++selection;
  if (s.view === view) {
    resume = null;
    set({
      view: null,
      pending: null,
      player: null,
      phase: 'idle',
      message: null,
      link: 'idle',
    });
    turnOff(mine);
  } else if (s.player !== null) change(view, mine);
  else start(view, mine);
}

/** The page is on screen: on with the last camera, or all of them. */
export async function openLive(): Promise<void> {
  const mine = ++selection;
  set({ phase: 'busy', message: null, link: 'connecting' });
  if (!get().quality) {
    const kept = await getQuality().catch(e => {
      askedToSignIn(e);
      return null;
    });
    set({ quality: kept ?? 'MEDIUM' });
    if (mine !== selection) return;
  }
  start(resume ?? VIEW.all, mine);
}

/** The page went out of sight: nothing is received or decoded there. */
export function closeLive(): void {
  selection++;
  set({
    view: null,
    pending: null,
    player: null,
    phase: 'busy',
    message: null,
    link: 'connecting',
  });
}

/** Behind another app or browser tab; a stream that was turned off stays off. */
let paused = false;
export function pauseLive(): void {
  const { view, pending } = get();
  if (view === null && pending === null) return;
  paused = true;
  closeLive();
}
export function resumeLive(): void {
  if (!paused) return;
  paused = false;
  openLive();
}

let qualityTurn = 0;
export async function chooseQuality(id: string): Promise<void> {
  const before = get().quality;
  if (id === before) return;
  const mine = ++qualityTurn;
  set({ quality: id });
  try {
    const r = await setQuality(id);
    if (mine !== qualityTurn) return;
    if (!r.success) throw new Error('refused');
    const name = `stream.quality_${id.toLowerCase()}`;
    showToast(tr('stream.quality_set', { name: tr(name) }));
    // The car uses it from the next connection on.
    const { view, player } = get();
    if (player !== null && view !== null) start(view, ++selection);
  } catch {
    if (mine !== qualityTurn) return;
    set({ quality: before });
    showToast(tr('stream.quality_failed'), 'error');
  }
}

export function onFrame(width: number, height: number): void {
  const aspect = width / height;
  set({
    phase: 'live',
    message: null,
    link: 'live',
    ...(aspect >= 0.5 && aspect <= 3 ? { aspect } : {}),
  });
}

/** It reconnects by itself; the last picture stays. */
export const onLost = () => set({ link: 'connecting' });

export function onFail(): void {
  const { view } = get();
  if (view === null) return;
  const mine = ++selection;
  if (retireDecoder()) {
    showToast(tr('liveview.decoder_fallback'), 'warn');
    start(view, mine);
  } else {
    turnOff(mine);
    fail(tr('stream.decoder_failed'));
  }
}
