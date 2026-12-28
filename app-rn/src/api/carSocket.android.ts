// Car: a live connection to the car service, with the app's own session.
import { getSession } from '@platform/auth';
import { BASE_URL } from './transport';

export async function openCarSocket(path: string): Promise<WebSocket> {
  const token = await getSession();
  const mark = path.includes('?') ? '&' : '?';
  const socket = new WebSocket(
    BASE_URL.replace(/^http/, 'ws') +
      path +
      (token ? `${mark}token=${encodeURIComponent(token)}` : ''),
  );
  // React Native has it, but its types don't.
  Object.assign(socket, { binaryType: 'arraybuffer' });
  return socket;
}

/** Closes it without its handlers hearing about it. */
export function dropSocket(socket: WebSocket | null): void {
  if (!socket) return;
  socket.onopen = null;
  socket.onmessage = null;
  socket.onerror = null;
  socket.onclose = null;
  socket.close(1000, 'stop');
}
