// Browser: a live connection to the car. A WebSocket can't send headers, so the session goes in the address.
import { getSession } from '@platform/auth';

export async function carSocketUrl(path: string): Promise<string> {
  const url = new URL(path, window.location.href);
  url.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const token = await getSession();
  if (token) url.searchParams.set('token', token);
  return url.href;
}

export async function openCarSocket(path: string): Promise<WebSocket> {
  const socket = new WebSocket(await carSocketUrl(path));
  socket.binaryType = 'arraybuffer';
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
