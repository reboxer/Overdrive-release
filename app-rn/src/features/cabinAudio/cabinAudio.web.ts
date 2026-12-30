// Browser: listening to the cabin. One listen at a time, for every page that offers it.
import { create } from 'zustand';
import { dropSocket, openCarSocket } from '@api/carSocket';
import {
  getCommunicateStatus,
  getListenTicket,
} from '@api/endpoints/remoteCommunication';
import { tr } from '@i18n/useT';
import { openLivePlayer, type LivePlayer } from '@platform/audioPlayback';
import { showToast } from '@platform/toast';

/** With the car off, a listen waits this long for it to turn on. */
const WAIT_LIMIT_MS = 10 * 60 * 1000;
const WAIT_POLL_MS = 3000;
const STATUS_TIMEOUT_MS = 5000;

type CabinState = 'idle' | 'connecting' | 'waiting' | 'live' | 'paused';

export const useCabinAudio = create<{ state: CabinState }>(() => ({
  state: 'idle',
}));
const setState = (state: CabinState) => useCabinAudio.setState({ state });
const isOpen = () => useCabinAudio.getState().state !== 'idle';

const say = (key: string) => tr(`communicate.listener_${key}`);

/** Counts listens, so a stopped one can't come back. */
let turn = 0;
let player: LivePlayer | undefined;
let socket: WebSocket | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let talking = false;
let carPaused = false;

export function stopListening(): void {
  turn++;
  clearTimeout(timer);
  dropSocket(socket);
  socket = null;
  player?.close();
  player = undefined;
  carPaused = false;
  setState('idle');
}

function fail(text: string) {
  stopListening();
  showToast(text, 'error');
}

/** Silent while the person talks, so the car's speakers don't come back to them. */
export function pauseForTalking(on: boolean): void {
  talking = on;
  player?.mute(on);
  showLive();
}
function showLive() {
  const { state } = useCabinAudio.getState();
  if (state === 'live' || state === 'paused')
    setState(talking || carPaused ? 'paused' : 'live');
}

function onControl(raw: string) {
  let m: { type?: string; reason?: string; sampleRate?: number };
  try {
    m = JSON.parse(raw);
  } catch {
    return;
  }
  switch (m.type) {
    case 'ready':
      if (m.sampleRate) player?.setSampleRate(m.sampleRate);
      setState(talking || carPaused ? 'paused' : 'live');
      break;
    case 'paused':
    case 'resumed':
      carPaused = m.type === 'paused';
      player?.reset();
      setState(talking || carPaused ? 'paused' : 'live');
      break;
    case 'failed':
      fail(m.reason || say('audio_unavailable'));
      break;
    case 'stopped':
      fail(m.reason || say('stopped'));
  }
}

async function connect(mine: number) {
  setState('connecting');
  player?.resume();
  const { ticket, error } = await getListenTicket();
  if (mine !== turn) return;
  if (!ticket) return fail(error || say('start_failed'));
  const opened = await openCarSocket(
    `/ws/cabin-audio?ticket=${encodeURIComponent(ticket)}`,
  );
  if (mine !== turn) return dropSocket(opened);
  socket = opened;
  player?.resume();
  opened.onmessage = ({ data }) => {
    if (typeof data === 'string') onControl(data);
    else if (!talking && !carPaused) player?.play(data);
  };
  opened.onerror = () => fail(say('connection_failed'));
  opened.onclose = () => fail(say('connection_lost'));
}

/** Null when it can't be read; the connection itself then says what is wrong. */
async function readStatus() {
  const abort = new AbortController();
  const late = setTimeout(() => abort.abort(), STATUS_TIMEOUT_MS);
  try {
    return await getCommunicateStatus(abort.signal);
  } catch {
    return null;
  } finally {
    clearTimeout(late);
  }
}

async function connectWhenOn(mine: number, since: number): Promise<void> {
  const s = await readStatus();
  if (mine !== turn) return;
  const off = s?.carState === 'off' && s.listenerState === 'car_off';
  const waiting = useCabinAudio.getState().state === 'waiting';
  if (!off && (s || !waiting)) return connect(mine);
  if (Date.now() - since >= WAIT_LIMIT_MS) return fail(say('car_not_on'));
  setState('waiting');
  timer = setTimeout(() => connectWhenOn(mine, since), WAIT_POLL_MS);
}

/** Straight from a press, or the browser won't play. */
export async function toggleListening(): Promise<void> {
  if (isOpen()) return stopListening();
  const mine = ++turn;
  setState('connecting');
  try {
    const opened = await openLivePlayer();
    if (mine !== turn) return opened?.close();
    if (!opened) return fail(say('browser_unsupported'));
    player = opened;
    if (talking) opened.mute(true);
    await connectWhenOn(mine, Date.now());
  } catch {
    if (mine === turn) fail(say('start_failed'));
  }
}
