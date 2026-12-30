// Browser: the connection to the car's live stream, for any decoder. Reconnects by itself, more slowly each time.
import { dropSocket, openCarSocket } from '@api/carSocket';
import type { LiveEvents } from './livePlayer';

type StreamEvents = Omit<LiveEvents, 'frame'> & {
  data: (packet: Uint8Array<ArrayBuffer>) => void;
};

const FIRST_RETRY_MS = 2000;
const LAST_RETRY_MS = 30000;
const SILENT_MS = 8000;
/** More than the stream's headers: pictures came. */
const HEADERS = 2000;

export function openStream(path: string, on: StreamEvents) {
  let socket: WebSocket | null = null;
  let retry: ReturnType<typeof setTimeout>;
  let first: ReturnType<typeof setTimeout>;
  let tries = 0;
  /** Of connections: an older one may still be opening. */
  let turn = 0;
  let over = false;
  let shown = false;
  let bytes = 0;
  let aliveAt = 0;

  function drop() {
    turn++;
    clearTimeout(retry);
    clearTimeout(first);
    dropSocket(socket);
    socket = null;
  }

  function again() {
    drop();
    on.lost();
    const wait = Math.min(LAST_RETRY_MS, FIRST_RETRY_MS * 2 ** tries++);
    retry = setTimeout(open, wait);
  }

  async function open() {
    drop();
    const mine = turn;
    const opening = await openCarSocket(path).catch(() => null);
    if (mine !== turn) return dropSocket(opening);
    if (!opening) return again();
    socket = opening;
    opening.onclose = again;
    opening.onopen = () => {
      tries = 0;
      bytes = 0;
      aliveAt = Date.now();
      first = setTimeout(() => {
        if (!shown && bytes > HEADERS) fail();
      }, SILENT_MS);
      on.opened?.();
    };
    opening.onmessage = ({ data }) => {
      bytes += data.byteLength;
      if (!shown) aliveAt = Date.now();
      on.data(new Uint8Array(data));
    };
  }

  // A connection can stay open with nothing coming through.
  const watch = setInterval(() => {
    const silent = Date.now() - aliveAt > SILENT_MS;
    if (socket?.readyState === WebSocket.OPEN && silent) again();
  }, FIRST_RETRY_MS);

  // Nobody watches a hidden page: it would use up mobile data.
  function onHide() {
    if (!socket) return drop();
    drop();
    on.lost();
  }
  function onVisibility() {
    if (document.hidden) return onHide();
    if (socket) return;
    tries = 0;
    open();
  }
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onHide);

  function stop() {
    if (over) return;
    over = true;
    drop();
    clearInterval(watch);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onHide);
  }

  function fail() {
    if (over) return;
    stop();
    on.fail();
  }

  open();
  return {
    /** Call it at every picture. */
    shown() {
      shown = true;
      aliveAt = Date.now();
    },
    fail,
    stop,
  };
}
