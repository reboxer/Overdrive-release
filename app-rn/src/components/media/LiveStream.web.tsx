// Browser: the live picture. The best decoder the browser has: its own (WebCodecs, secure pages only), its video
// element (JMuxer, from the internet as on the classic page), or the car's own decoder on the processor (Broadway).
import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLatest } from '@hooks/useLatest';
import { carSocketUrl, dropSocket, openCarSocket } from '@api/carSocket';
import { BASE_URL } from '@api/transport';
import { addScript, carScript } from '@platform/carScript';
import type { LiveStreamProps } from './liveStreamTypes';

/** SotaPlayer.js. */
interface CodecPlayer {
  onFrame: () => void;
  onDisconnected: () => void;
  onError: () => void;
  start(): void;
  stop(): void;
}
interface Muxer {
  feed(data: { video: Uint8Array }): void;
  destroy(): void;
}
/** Player.js. */
interface SoftPlayer {
  canvas: HTMLCanvasElement;
  worker?: Worker;
  decode(data: Uint8Array): void;
  onPictureDecoded: (b: unknown, width: number, height: number) => void;
}
const page = window as unknown as {
  VideoDecoder?: unknown;
  SotaPlayer: new (canvas: HTMLCanvasElement, url: string) => CodecPlayer;
  JMuxer: new (o: object) => Muxer;
  Player: new (o: object) => SoftPlayer;
};

const JMUXER = 'https://cdn.jsdelivr.net/npm/jmuxer@2.0.4/dist/jmuxer.min.js';
const RETRY_MS = 2000;
/** Behind by more than this, the video element jumps to the newest picture. */
const LATE_S = 1.5;
const SILENT_MS = 8000;
/** More than the stream's headers: pictures came. */
const HEADERS = 2000;

type Kind = 'codecs' | 'video' | 'processor';
interface Hooks {
  frame: (width: number, height: number) => void;
  lost: () => void;
  fail: () => void;
}
const once = <T,>(load: () => Promise<T>) => {
  let going: Promise<T> | null = null;
  return () =>
    (going ??= load().catch(e => {
      going = null;
      throw e;
    }));
};

const LOADERS: Record<Kind, () => Promise<unknown>> = {
  codecs: once(() => carScript('SotaPlayer.js?v=17')),
  video: once(() => addScript(JMUXER)),
  processor: once(() =>
    Promise.all(
      ['Decoder.js?v=pool1', 'YUVCanvas.js?v=3', 'Player.js?v=4'].map(
        carScript,
      ),
    ),
  ),
};
const apple =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));

/** Best first; one that fails is dropped for as long as the page is open. */
const kinds: Kind[] = [
  ...(page.VideoDecoder ? (['codecs'] as const) : []),
  ...('MediaSource' in window && !apple ? (['video'] as const) : []),
  'processor',
];

/** Loads the decoder to use; throws when none can be. */
export async function prepareDecoder(): Promise<'hardware' | 'software'> {
  for (;;) {
    try {
      await LOADERS[kinds[0]]();
      return kinds[0] === 'processor' ? 'software' : 'hardware';
    } catch (e) {
      if (!retireDecoder()) throw e;
    }
  }
}

/** Moves on to the next decoder; false when there is none. */
export function retireDecoder(): boolean {
  if (kinds.length < 2) return false;
  kinds.shift();
  return true;
}

const fill = (el: HTMLElement) =>
  Object.assign(el.style, {
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    display: 'block',
  });

/** The browser's own decoder: the player connects and reconnects by itself. */
async function playCodecs(host: HTMLElement, hooks: Hooks) {
  const canvas = document.createElement('canvas');
  fill(canvas);
  host.appendChild(canvas);
  const player = new page.SotaPlayer(canvas, await carSocketUrl('/ws'));
  player.onFrame = () => hooks.frame(canvas.width, canvas.height);
  player.onDisconnected = hooks.lost;
  player.onError = hooks.fail;
  player.start();
  return () => {
    player.onDisconnected = () => undefined;
    player.stop();
  };
}

/** Keeps a connection open, handing over each packet. */
function connect(
  path: string,
  take: (d: Uint8Array) => void,
  lost: () => void,
) {
  let socket: WebSocket | null = null;
  let timer: ReturnType<typeof setTimeout>;
  let over = false;
  let lastAt = Date.now();
  const again = () => {
    clearTimeout(timer);
    dropSocket(socket);
    socket = null;
    if (over) return;
    lost();
    timer = setTimeout(open, RETRY_MS);
  };
  const open = async () => {
    const opened = await openCarSocket(path).catch(() => null);
    if (over) return dropSocket(opened);
    if (!opened) return again();
    socket = opened;
    lastAt = Date.now();
    opened.onmessage = ({ data }) => {
      lastAt = Date.now();
      take(new Uint8Array(data));
    };
    opened.onclose = again;
  };
  open();
  // A connection can stay open with nothing coming through.
  const watch = setInterval(() => {
    if (
      socket?.readyState === WebSocket.OPEN &&
      Date.now() - lastAt > SILENT_MS
    )
      again();
  }, RETRY_MS);
  return () => {
    over = true;
    clearTimeout(timer);
    clearInterval(watch);
    dropSocket(socket);
  };
}

async function playVideo(host: HTMLElement, hooks: Hooks) {
  const video = document.createElement('video');
  Object.assign(video, { muted: true, autoplay: true, playsInline: true });
  fill(video);
  host.appendChild(video);
  const muxer = new page.JMuxer({
    node: video,
    mode: 'video',
    flushingTime: 0,
    fps: 10,
    debug: false,
    onReady: () => void video.play().catch(() => undefined),
    onError: () => undefined,
  });
  let shown = false;
  let bytes = 0;
  const silent = setTimeout(() => {
    if (!shown && bytes > HEADERS) hooks.fail();
  }, SILENT_MS);
  const newest = setInterval(() => {
    const { buffered } = video;
    if (!video.paused && buffered.length) {
      const end = buffered.end(buffered.length - 1);
      if (end - video.currentTime > LATE_S) video.currentTime = end - 0.1;
    }
  }, 2000);
  const disconnect = connect(
    '/ws',
    data => {
      bytes += data.length;
      muxer.feed({ video: data });
      if (!video.videoWidth) return;
      shown = true;
      hooks.frame(video.videoWidth, video.videoHeight);
    },
    hooks.lost,
  );
  return () => {
    clearTimeout(silent);
    clearInterval(newest);
    disconnect();
    try {
      muxer.destroy();
    } catch {
      // It was never ready.
    }
  };
}

async function playProcessor(host: HTMLElement, hooks: Hooks) {
  // The decoder's worker runs from a copy of its script, where a relative address means nothing.
  const base = new URL(`${BASE_URL}/shared/`, window.location.href).href;
  const code = await (await fetch(`${base}Decoder.js?v=pool1`)).text();
  const wasm = `"${base}avc.wasm"`;
  const worker = URL.createObjectURL(
    new Blob(
      [
        `var Module = Module || {}; Module.locateFile = p => p.endsWith('.wasm') ? ${wasm} : p;\n`,
        code.replace(/["']avc\.wasm["']/g, wasm),
      ],
      { type: 'application/javascript' },
    ),
  );
  const player = new page.Player({
    useWorker: true,
    transferMemory: true,
    workerFile: worker,
    webgl: true,
    reuseMemory: true,
    size: { width: 1280, height: 960 },
  });
  fill(player.canvas);
  host.appendChild(player.canvas);
  let shown = false;
  let bytes = 0;
  player.onPictureDecoded = (_, width, height) => {
    shown = true;
    hooks.frame(width, height);
  };
  const silent = setTimeout(() => {
    if (!shown && bytes > HEADERS) hooks.fail();
  }, SILENT_MS);
  const disconnect = connect(
    '/ws?decoder=broadway',
    data => {
      bytes += data.length;
      player.decode(data);
    },
    hooks.lost,
  );
  return () => {
    clearTimeout(silent);
    disconnect();
    player.worker?.terminate();
    URL.revokeObjectURL(worker);
  };
}

const PLAY = { codecs: playCodecs, video: playVideo, processor: playProcessor };

export default function LiveStream(props: LiveStreamProps) {
  const host = useRef<View>(null);
  const latest = useLatest(props);
  const asked = useRef(true);
  useEffect(() => {
    asked.current = true;
  }, [props.round]);
  useEffect(() => {
    const el = host.current as unknown as HTMLElement;
    let stop: (() => void) | null = null;
    let over = false;
    const live =
      <A extends unknown[]>(fn: (...a: A) => void) =>
      (...a: A) => {
        if (!over) fn(...a);
      };
    const hooks: Hooks = {
      frame: live((w, h) => {
        if (!asked.current) return;
        asked.current = false;
        latest.current.onFrame(w, h);
      }),
      lost: live(() => {
        asked.current = true;
        latest.current.onLost();
      }),
      fail: live(() => latest.current.onFail()),
    };
    PLAY[kinds[0]](el, hooks).then(
      s => {
        if (over) s();
        else stop = s;
      },
      () => hooks.fail(),
    );
    return () => {
      over = true;
      stop?.();
      el.replaceChildren();
    };
  }, [latest]);
  return <View ref={host} style={StyleSheet.absoluteFill} />;
}
