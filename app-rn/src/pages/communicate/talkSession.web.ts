// Browser: one press of the talk button: microphone, then the car, then live until released.
import { dropSocket, openCarSocket } from '@api/carSocket';
import { tr } from '@i18n/useT';
import {
  MicrophoneError,
  openMicrophone,
  type Microphone,
} from '@platform/microphone';

export const MAX_TALK_MS = 30000;
const SILENT_MS = 3000;
/** More unsent sound than this and the car would hear it too late. */
const MAX_UNSENT_BYTES = 131072;

/** Sent to the car, which matches the text: never translated. */
const STOP_REASONS = {
  released: 'Released',
  cancelled: 'Touch cancelled',
  hidden: 'Page hidden',
  left: 'Navigation',
  tab: 'Talk tab closed',
  limit: '30 second limit reached',
  silent: 'Microphone stream became inactive',
};
export type StopReason = keyof typeof STOP_REASONS;

const SHOWN: Partial<Record<StopReason, string>> = {
  cancelled: 'reason_touch_cancelled',
  limit: 'limit_30s',
  silent: 'mic_inactive',
};

interface TalkEnd {
  /** Something went wrong, rather than being stopped. */
  failed: boolean;
  /** Empty when the person simply let go. */
  text: string;
}

const say = (key: string) => tr(`communicate.${key}`);

export interface TalkSession {
  stop: (why: StopReason) => void;
}

export function startTalking(on: {
  live: () => void;
  progress: (elapsedMs: number) => void;
  level: (level: number) => void;
  end: (end: TalkEnd) => void;
}): TalkSession {
  let over = false;
  let mic: Microphone | undefined;
  let socket: WebSocket | null = null;
  let ticker: ReturnType<typeof setInterval> | undefined;

  const end = (result: TalkEnd, reason: string) => {
    if (over) return;
    over = true;
    clearInterval(ticker);
    if (socket?.readyState === WebSocket.OPEN)
      socket.send(JSON.stringify({ type: 'stop', reason }));
    dropSocket(socket);
    mic?.close();
    on.end(result);
  };
  const fail = (text: string) => end({ failed: true, text }, text);
  const stop = (why: StopReason) => {
    const key = SHOWN[why];
    end({ failed: false, text: key ? say(key) : '' }, STOP_REASONS[why]);
  };

  const goLive = async () => {
    if (!mic) return;
    const startedAt = Date.now();
    let heardAt = startedAt;
    let levelAt = 0;
    await mic.start((pcm, level) => {
      if (over) return;
      heardAt = Date.now();
      if (heardAt - levelAt >= 100) {
        levelAt = heardAt;
        on.level(level);
      }
      if (socket?.readyState !== WebSocket.OPEN)
        return fail(say('audio_conn_lost'));
      if (socket.bufferedAmount > MAX_UNSENT_BYTES)
        return fail(say('network_too_slow'));
      socket.send(pcm);
    });
    if (over) return;
    on.live();
    ticker = setInterval(() => {
      const now = Date.now();
      on.progress(now - startedAt);
      if (now - startedAt >= MAX_TALK_MS) stop('limit');
      else if (now - heardAt >= SILENT_MS) stop('silent');
    }, 100);
  };

  const micFailed = (e: unknown) =>
    fail(
      say(`mic_${e instanceof MicrophoneError ? e.problem : 'start_failed'}`),
    );

  const onControl = (raw: string) => {
    let m: { type?: string; reason?: string };
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (m.type === 'live') goLive().catch(micFailed);
    else if (m.type === 'failed')
      fail(m.reason || say('audio_receiver_failed'));
    else if (m.type === 'stopped')
      end({ failed: false, text: m.reason ?? '' }, m.reason ?? '');
  };

  const begin = async () => {
    const opened = await openMicrophone();
    if (over) return opened.close();
    mic = opened;
    let line: WebSocket;
    try {
      line = await openCarSocket('/ws/communicate');
    } catch {
      return fail(say('audio_open_failed'));
    }
    if (over) return dropSocket(line);
    socket = line;
    line.onopen = () =>
      line.send(
        JSON.stringify({
          type: 'start',
          format: 'pcm_s16le',
          sampleRate: opened.sampleRate,
        }),
      );
    line.onmessage = ({ data }) => {
      if (typeof data === 'string') onControl(data);
    };
    line.onerror = () => fail(say('audio_conn_failed'));
    line.onclose = () => fail(say('audio_conn_lost'));
  };
  begin().catch(micFailed);
  return { stop };
}
