// Shared: /api calls for Remote dev view: OverDrive's own window in the car, seen and used from a browser.
import { apiResponse } from '@api/client';

export type RemoteInput =
  | {
      type: 'touch';
      phase: 'down' | 'move' | 'up' | 'cancel';
      x: number;
      y: number;
    }
  | { type: 'key'; key: string }
  | { type: 'text'; text: string };

interface Refusal {
  success?: boolean;
  error?: string;
  detail?: string;
  /** Only step-up and sign-in answers have one, already in the app's language. */
  message?: string;
  reason?: string;
  pixelCopyResult?: string;
}

export class DevViewError extends Error {
  /** The session is over, or was never valid. */
  readonly ended: boolean;
  readonly why:
    | 'locked'
    | 'compat_display'
    | 'no_activity'
    | 'bridge'
    | 'expired'
    | null;

  constructor(status: number, d: Refusal) {
    super(d.error || d.detail || d.pixelCopyResult || `HTTP ${status}`);
    this.ended = status === 403;
    const own = !d.message;
    if (d.pixelCopyResult === 'LOCKED' || d.reason === 'locked')
      this.why = 'locked';
    else if (d.reason === 'compat_display' || d.reason === 'no_activity')
      this.why = d.reason;
    else if (status === 503 && own && !d.pixelCopyResult) this.why = 'bridge';
    else this.why = this.ended && own ? 'expired' : null;
  }
}

async function call<T>(
  method: 'POST' | 'DELETE',
  path: string,
  body: object,
  init?: RequestInit,
): Promise<T> {
  const resp = await apiResponse(method, `/api/dev-view/${path}`, body, init);
  const data = (await resp.json().catch(() => ({}))) as Refusal;
  if (!resp.ok || data.success === false)
    throw new DevViewError(resp.status, data);
  return data as T;
}

/** What was captured, as the stream's metadata and a single picture's headers say it. */
export interface FrameInfo {
  width?: number | string | null;
  height?: number | string | null;
  backend?: string | null;
  result?: string | null;
  code?: number | string | null;
  activity?: string | null;
}

export const devViewApi = {
  start: () =>
    call<{ session: string; activityReady?: boolean }>('POST', 'session', {
      confirm: 'I UNDERSTAND',
    }),
  /** keepalive: it is also sent while the page closes. */
  end: (session: string) =>
    call('DELETE', 'session', { session }, { keepalive: true }),
  input: (session: string, input: RemoteInput) =>
    call('POST', 'input', { ...input, session }),
  frame: async (
    session: string,
    want: { maxWidth: number; quality: number; format?: 'png' },
  ): Promise<{ picture: Blob; info: FrameInfo }> => {
    const resp = await apiResponse('POST', '/api/dev-view/frame', {
      session,
      ...want,
    });
    if (!resp.ok)
      throw new DevViewError(
        resp.status,
        (await resp.json().catch(() => ({}))) as Refusal,
      );
    const head = (name: string) => resp.headers.get(`X-Overdrive-${name}`);
    return {
      picture: await resp.blob(),
      info: {
        width: head('Width'),
        height: head('Height'),
        backend: head('Capture-Backend'),
        result: head('PixelCopy-Result'),
        code: head('PixelCopy-Code'),
        activity: head('Activity'),
      },
    };
  },
};
