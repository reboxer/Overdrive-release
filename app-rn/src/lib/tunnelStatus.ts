// Shared: what the WireGuard tunnel's reply says, for the page and the car's dialog, which word it themselves.
import type { WireGuardReply } from '@api/endpoints/wireGuard';

interface TunnelStatus {
  state:
    | 'none'
    | 'stopped'
    /** Running, but it has not said anything yet. */
    | 'starting'
    | 'connecting'
    | 'connected'
    | 'reloading'
    | 'error';
  endpoint: string;
  error: string;
  /** Only while connected. */
  handshake?: { key: 'none' | 'seconds' | 'minutes' | 'hours'; n: number };
  addresses: string[];
  routes: string[];
  /** Where the dashboard answers inside the tunnel. */
  dashboard: string[];
}

function handshake(at = 0): TunnelStatus['handshake'] {
  if (at <= 0) return { key: 'none', n: 0 };
  const ago = Math.max(0, Math.floor(Date.now() / 1000) - at);
  if (ago < 120) return { key: 'seconds', n: ago };
  if (ago < 7200) return { key: 'minutes', n: Math.floor(ago / 60) };
  return { key: 'hours', n: Math.floor(ago / 3600) };
}

export function tunnelStatus(r: WireGuardReply): TunnelStatus {
  const status = r.running ? r.status : null;
  // The peer with the newest handshake, else the first one.
  const [peer] = [...(status?.peers ?? [])].sort(
    (a, b) => (b.last_handshake ?? 0) - (a.last_handshake ?? 0),
  );
  const state = (): TunnelStatus['state'] => {
    if (!r.configured) return 'none';
    if (!r.running) return 'stopped';
    if (!status) return 'starting';
    return status.state === 'connected' ||
      status.state === 'reloading' ||
      status.state === 'error' ||
      status.state === 'stopped'
      ? status.state
      : 'connecting';
  };
  const pick = (a?: string[], b?: string[]) => (a?.length ? a : b ?? []);
  const port = status?.expose?.[0];
  const now = state();
  return {
    state: now,
    endpoint: peer?.endpoint || r.summary?.endpoints?.[0] || '',
    error: status?.error ?? '?',
    handshake:
      now === 'connected' ? handshake(peer?.last_handshake) : undefined,
    addresses: pick(status?.addresses, r.summary?.addresses),
    routes: pick(status?.routes, r.summary?.routes),
    dashboard:
      r.expose_dashboard && port !== undefined
        ? (status?.addresses ?? [])
            .map(a => a.split('/')[0])
            .filter(Boolean)
            .map(
              ip =>
                `http://${ip.includes(':') ? `[${ip}]` : ip}${
                  port === 80 ? '' : `:${port}`
                }`,
            )
        : [],
  };
}
