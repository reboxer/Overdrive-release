// Shared: where a web page link the car stored ("/events.html?file=x", "/parking.html#/session/7") opens in this app.
import { routeForHref } from './routes';

interface AppLink {
  route: string;
  params: Record<string, string>;
}

/** Null for anything but a page of this app: a stored link must never leave it. */
export function appLink(url: string | null | undefined): AppLink | null {
  const m = /^\/(?!\/)([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/.exec(url ?? '');
  const route = m && routeForHref(m[1]);
  if (!route) return null;
  const params: Record<string, string> = {};
  for (const pair of (m[2] ?? '').split('&')) {
    const [name, value = ''] = pair.split('=');
    if (!name) continue;
    try {
      params[name] = decodeURIComponent(value.replace(/\+/g, ' '));
    } catch {
      // A broken value: the page opens without it.
    }
  }
  const session = /^\/session\/(.+)$/.exec(m[3] ?? '');
  if (session) params.id = session[1];
  // The address keeps its first #tab when another one is opened.
  else if (m[3]) params.tab ??= m[3];
  return { route: route.id, params };
}
