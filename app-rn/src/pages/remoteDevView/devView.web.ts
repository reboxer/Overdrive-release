// Browser: one Remote dev view session: its pictures (a live stream, or one at a time where that fails) and
// what is sent back to the car.
import { create } from 'zustand';
import { carSocketUrl, dropSocket } from '@api/carSocket';
import {
  devViewApi,
  DevViewError,
  type FrameInfo,
  type RemoteInput,
} from '@api/endpoints/remoteDevView';
import i18next from '@i18n';
import { tr } from '@i18n/useT';
import { getSession } from '@platform/auth';
import { saveBlob } from '@platform/downloads';
import { askedToSignIn } from '@auth/signInGate';

const RETRIES = 3;
const POLL_MS = 100;
const STREAM = { maxWidth: 960, quality: 55 };
const EXPIRED = 1008;
const ONE_DIGIT = { minimumFractionDigits: 1, maximumFractionDigits: 1 };

interface DevView {
  phase: 'stopped' | 'starting' | 'running';
  /** Beside the live dot; null says what the phase says. */
  connection: string | null;
  size: string;
  capture: string | null;
  activity: string;
  /** action: about something the user did, so the next picture doesn't clear it. */
  message: { text: string; error: boolean; action?: boolean } | null;
  /** In place of the picture; null asks to start a session. */
  hint: string | null;
  /** A picture is on the canvas. */
  picture: boolean;
  shooting: boolean;
}

export const useDevView = create<DevView>(() => ({
  phase: 'stopped',
  connection: null,
  size: '--',
  capture: null,
  activity: '--',
  message: null,
  hint: null,
  picture: false,
  shooting: false,
}));
const set = useDevView.setState;

export const say = (key: string, args: Record<string, unknown> = {}) =>
  tr(`remote_dev.${key}`, args);

let session: string | null = null;
/** Goes up when the page is left or the session ends, so an answer still on its way is dropped. */
let visit = 0;
let canvas: HTMLCanvasElement | null = null;

const WHY = {
  locked: 'unlock_resume',
  compat_display: 'compat_display',
  no_activity: 'no_activity',
  bridge: 'bridge_unavailable',
  expired: 'session_expired',
};
/** The car's own words are English, for logs: the known cases have the page's text. */
const errorText = (e: unknown) =>
  e instanceof DevViewError && e.why
    ? say(WHY[e.why])
    : (e as Error)?.message || String(e);
const complain = (text: string, action = false) =>
  set({ message: { text, error: true, action } });

// ---- The picture ----
let drawing = false;
/** Only the newest picture waits, so a slow browser never shows old ones. */
let waiting: Blob | null = null;
let clears = 0;
let shownAt: number[] = [];

export function setCanvas(el: HTMLCanvasElement | null) {
  canvas = el;
}

function clearPicture(hint: string | null) {
  clears++;
  waiting = null;
  shownAt = [];
  canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
  set({ picture: false, hint });
}

function countShown() {
  shownAt = [...shownAt.slice(-11), Date.now()];
  const took = shownAt[shownAt.length - 1] - shownAt[0];
  const fps = took > 0 && ((shownAt.length - 1) * 1000) / took;
  set({
    picture: true,
    ...(fps && {
      connection: `${say('live')} · ${tr('recording.unit_fps', {
        n: fps.toLocaleString(i18next.language, ONE_DIGIT),
      })}`,
    }),
  });
}

async function draw(picture: Blob) {
  if (!picture.size) return;
  if (drawing) {
    waiting = picture;
    return;
  }
  drawing = true;
  const mine = clears;
  try {
    const image = await createImageBitmap(picture);
    if (mine === clears && canvas) {
      if (canvas.width !== image.width) canvas.width = image.width;
      if (canvas.height !== image.height) canvas.height = image.height;
      canvas.getContext('2d', { alpha: false })?.drawImage(image, 0, 0);
      countShown();
    }
    image.close();
  } catch {
    // A broken picture: the next one replaces it.
  }
  drawing = false;
  const next = waiting;
  waiting = null;
  if (next) draw(next);
}

function describe(i: FrameInfo) {
  const { message } = useDevView.getState();
  set({
    ...(i.width && i.height && { size: `${i.width} × ${i.height}` }),
    capture: `${i.backend || 'PixelCopy'} ${i.result || '--'} (${
      i.code ?? '--'
    })`,
    activity: i.activity?.split('.').pop() || '--',
    message: message?.action ? message : null,
  });
}

function showLocked() {
  clearPicture(say('unlock_resume'));
  set({ connection: say('locked') });
  complain(say('unlock_resume'));
}

function showWaiting() {
  if (useDevView.getState().picture) return;
  set({ connection: say('waiting_frame'), hint: say('waiting_frame_long') });
}

// ---- Where pictures come from ----
let socket: WebSocket | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let retries = 0;
let polling = false;
let fetching = false;
let failures = 0;
/** Ask for the next picture at once: something was just pressed. */
let hurry = false;

function stopPictures() {
  clearTimeout(timer);
  dropSocket(socket);
  socket = null;
  polling = false;
}

function stop(message: string | null = null) {
  session = null;
  visit++;
  stopPictures();
  clearPicture(null);
  typed = '';
  clearTimeout(typing);
  set({
    phase: 'stopped',
    connection: null,
    message: message === null ? null : { text: message, error: true },
  });
}

async function poll() {
  if (!session || !polling || fetching || document.hidden) return;
  clearTimeout(timer);
  fetching = true;
  const mine = visit;
  const failed = await devViewApi.frame(session, STREAM).then(
    ({ picture, info }) => {
      if (mine !== visit) return false;
      describe(info);
      draw(picture);
      return false;
    },
    (e: unknown) => {
      if (mine !== visit) return true;
      if (e instanceof DevViewError && e.ended) stop(errorText(e));
      else if (e instanceof DevViewError && e.why === 'locked') showLocked();
      else if (useDevView.getState().picture)
        set({ connection: say('holding_last_frame') });
      else showWaiting();
      return true;
    },
  );
  fetching = false;
  failures = failed ? failures + 1 : 0;
  if (polling)
    timer = setTimeout(
      poll,
      hurry ? 0 : failed ? Math.min(1000, 120 * failures) : POLL_MS,
    );
  hurry = false;
}

function pollNow() {
  if (fetching) hurry = true;
  else poll();
}

function startPolling(why: string) {
  stopPictures();
  polling = true;
  failures = 0;
  set({
    connection: say('connected_compat'),
    message: { text: say(why), error: false },
  });
  poll();
}

function onStreamText(text: string) {
  let m: any;
  try {
    m = JSON.parse(text);
  } catch {
    return;
  }
  if (m.type !== 'frame') return;
  if (m.success)
    describe({
      width: m.width,
      height: m.height,
      backend: m.captureBackend,
      result: m.pixelCopyResult,
      code: m.pixelCopyCode,
      activity: m.activity,
    });
  else if (m.pixelCopyResult === 'LOCKED') showLocked();
  else showWaiting();
}

async function openStream() {
  const mine = ++visit;
  stopPictures();
  if (!session || document.hidden) return;
  if (!(await getSession())) return startPolling('compat_unavailable');
  const url = await carSocketUrl('/ws/dev-view');
  if (mine !== visit) return;
  let ws: WebSocket;
  try {
    // The session goes as a subprotocol, so it never shows in an address.
    ws = new WebSocket(url, ['overdrive-dev-view', session]);
  } catch {
    return startPolling('compat_start_failed');
  }
  socket = ws;
  ws.binaryType = 'blob';
  ws.onopen = () => set({ connection: say('live_stream'), message: null });
  ws.onmessage = e => {
    // Not on opening: one that opens and drops at once would be retried for ever.
    retries = 0;
    if (typeof e.data === 'string') onStreamText(e.data);
    else draw(e.data);
  };
  ws.onclose = e => {
    socket = null;
    if (e.code === EXPIRED) return stop(say('session_expired'));
    if (document.hidden) return;
    if (++retries > RETRIES) return startPolling('compat_disconnected');
    set({ connection: say('stream_reconnecting') });
    timer = setTimeout(openStream, Math.min(1500, retries * 350));
  };
}

export function refreshPicture() {
  if (polling) return pollNow();
  retries = 0;
  openStream();
}

/** A hidden tab gets no pictures; back in it, they start again. */
export function onTabShown() {
  if (!session) return;
  if (document.hidden) {
    stopPictures();
    clearPicture(say('resume_tab'));
  } else refreshPicture();
}

// ---- The session ----
export async function startSession() {
  if (useDevView.getState().phase !== 'stopped') return;
  set({ phase: 'starting', message: null });
  const mine = ++visit;
  try {
    const started = await devViewApi.start();
    if (mine !== visit) {
      // Left meanwhile: nobody will use it.
      devViewApi.end(started.session).catch(() => undefined);
      return;
    }
    session = started.session;
    retries = 0;
    set({
      phase: 'running',
      hint: say(started.activityReady ? 'connecting_stream' : 'waiting_render'),
    });
    openStream();
  } catch (e) {
    if (mine !== visit) return;
    stop(askedToSignIn(e) ? null : errorText(e));
  }
}

/** silent: the page is being left. */
export async function endSession(silent = false) {
  const ended = session;
  stop();
  if (!ended) return;
  const mine = visit;
  const message = await devViewApi.end(ended).then(
    () => ({ text: say('session_ended'), error: false }),
    (e: unknown) => ({ text: errorText(e), error: true }),
  );
  if (!silent && mine === visit) set({ message });
}

// ---- What is sent to the car, in order ----
let sending: Promise<void> = Promise.resolve();

export function send(input: RemoteInput) {
  const to = session;
  if (!to) return;
  sending = sending.then(async () => {
    if (to !== session) return;
    try {
      await devViewApi.input(to, input);
      if (useDevView.getState().message?.action) set({ message: null });
      if (polling) pollNow();
    } catch (e) {
      if (to !== session) return;
      if (e instanceof DevViewError && e.ended) stop(errorText(e));
      else complain(errorText(e), true);
    }
  });
}

const TEXT_MAX = 256;
const TYPING_MS = 120;
let typed = '';
let typing: ReturnType<typeof setTimeout> | undefined;

/** Typed letters go together, once typing pauses. */
export function sendTyped() {
  clearTimeout(typing);
  for (let at = 0; at < typed.length; at += TEXT_MAX)
    send({ type: 'text', text: typed.slice(at, at + TEXT_MAX) });
  typed = '';
}

export function typeText(text: string) {
  if (!text || !session) return;
  typed += text;
  clearTimeout(typing);
  if (typed.length >= TEXT_MAX) sendTyped();
  else typing = setTimeout(sendTyped, TYPING_MS);
}

export function pressKey(key: string) {
  sendTyped();
  send({ type: 'key', key });
}

// ---- Screenshot ----
export async function takeScreenshot() {
  if (!session || useDevView.getState().shooting) return;
  const from = session;
  set({ shooting: true });
  try {
    const { picture } = await devViewApi.frame(from, {
      maxWidth: 1920,
      quality: 100,
      format: 'png',
    });
    if (from === session) {
      const now = new Date().toISOString().replace(/[:.]/g, '-');
      saveBlob(picture, `overdrive-dev-view-${now}.png`);
      set({ message: null });
    }
  } catch (e) {
    if (from === session) {
      const text = say('screenshot_failed', { error: errorText(e) });
      if (e instanceof DevViewError && e.ended) stop(text);
      else complain(text, true);
    }
  }
  set({ shooting: false });
}
