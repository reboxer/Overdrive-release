// Shared: JSON requests to the car API with the session token.
import { getSession, renewSession } from '@platform/auth';
import { changeAllowed, fromCar, orCopy } from './offlineCopy';
import { answered, unreachable } from './serviceState';
import { passStepUp } from './stepUpGate';
import { BASE_URL } from './transport';
import { limited } from './within';
import { tr } from '@i18n/useT';

const READ_MS = 45_000;
/** The car may ask another service first; its own longest wait is 2 minutes. */
const CHANGE_MS = 150_000;
/** Whole files, or work on many of them. */
const LONG_MS = 600_000;
const LONG_READ = /^\/api\/(factory-dvr|.*\/export\b)/;
const LONG_CHANGE =
  /^\/api\/(backup|logs\/upload|audio\/library|storage\/external|trips\/recover|safekeep\/(restore|dryrun|backfill)|surveillance\/screen-deterrent|.*\/import\b)/;

export const limitOf = (path: string, method = 'GET') =>
  (method === 'GET' ? LONG_READ : LONG_CHANGE).test(path)
    ? LONG_MS
    : method === 'GET'
    ? READ_MS
    : CHANGE_MS;

/** The car took too long. After a change it is not known whether it was made. */
export class TimedOut extends Error {
  constructor() {
    super(tr('errors.timeout'));
  }
}

/**
 * Sends with the session; a refused one is renewed and tried once more. `read` reads the answer: that counts for the
 * time limit too, a person signing in or confirming with their phone does not.
 */
async function send<T>(
  path: string,
  init: RequestInit,
  headers: Record<string, string>,
  read: (resp: Response) => T | Promise<T>,
): Promise<T> {
  const left = init.signal;
  const theirs = left ? limited.get(left) : undefined;
  const own = theirs ? null : limitOf(path, init.method);
  let late = false;
  let stop = () => {};
  const attempt = (jwt: string | null, more?: Record<string, string>) => {
    stop();
    theirs?.goOn();
    const abort = new AbortController();
    const leave = () => abort.abort();
    if (left?.aborted) leave();
    left?.addEventListener('abort', leave);
    const timer =
      own &&
      setTimeout(() => {
        late = true;
        leave();
      }, own);
    stop = () => {
      if (timer) clearTimeout(timer);
      left?.removeEventListener('abort', leave);
    };
    return fetch(BASE_URL + path, {
      ...init,
      signal: abort.signal,
      headers: {
        ...headers,
        ...(jwt && { Authorization: `Bearer ${jwt}` }),
        ...more,
      },
    }).then(
      resp => {
        fromCar(resp);
        answered();
        return resp;
      },
      e => {
        if (!abort.signal.aborted) unreachable();
        throw e;
      },
    );
  };
  try {
    const resp = await answer(path, init, attempt, () => {
      stop();
      theirs?.pause();
    });
    const result = await read(resp);
    if (late) throw new TimedOut();
    return result;
  } catch (e) {
    throw late ? new TimedOut() : e;
  } finally {
    stop();
  }
}

async function answer(
  path: string,
  { method = 'GET', signal }: RequestInit,
  attempt: (
    jwt: string | null,
    more?: Record<string, string>,
  ) => Promise<Response>,
  pause: () => void,
): Promise<Response> {
  const checked = (resp: Response) => {
    if (resp.status === 428) pause();
    return passStepUp(path, resp, async confirmation =>
      attempt(await getSession(), { 'X-OD-StepUp': confirmation }),
    );
  };
  if (method !== 'GET') changeAllowed(path);
  const session = await getSession();
  let resp =
    method === 'GET'
      ? await orCopy(path, () => attempt(session))
      : await attempt(session);
  // Signing in itself: no session to renew.
  if (resp.status !== 401 || path.startsWith('/auth/')) return checked(resp);
  pause();
  const renewed = await renewSession(session, method === 'GET', signal);
  if (renewed) resp = await attempt(renewed);
  if (resp.status === 401) throw new Error(`${path}: HTTP 401`);
  return checked(resp);
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  signal?: AbortSignal,
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body) headers['Content-Type'] = 'application/json';
  return send(path, { ...init, signal }, headers, async resp => {
    if (!resp.ok) throw new Error(`${path}: HTTP ${resp.status}`);
    return (await resp.json()) as T;
  });
}

export function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  return request<T>(path, {}, signal);
}

/** The answer, or null when there is none. */
export const apiTry = <T>(path: string): Promise<T | null> =>
  apiGet<T>(path).catch(() => null);

export function apiPost<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

export function apiPut<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: 'PUT', body: JSON.stringify(body) });
}

export function apiDelete<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, {
    method: 'DELETE',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/** The HTTP status, the body and its parsed JSON (null when it isn't any), without throwing on an error status. */
export async function apiRaw<T>(
  path: string,
  init: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
    /** A body that is JSON text already, sent as it is. */
    json?: string;
    signal?: AbortSignal;
  } = {},
): Promise<{ ok: boolean; status: number; data: T | null; text: string }> {
  // no-store: a format job's status must never come from a cache.
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Cache-Control': 'no-store',
  };
  const body =
    init.json ??
    (init.body === undefined ? undefined : JSON.stringify(init.body));
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const { method = 'GET', signal } = init;
  return send(path, { method, body, signal }, headers, async resp => {
    const text = await resp.text().catch(() => '');
    let data: T | null = null;
    try {
      data = JSON.parse(text) as T;
    } catch {
      // Not JSON.
    }
    return { ok: resp.ok, status: resp.status, data, text };
  });
}

/** The answer itself, for a picture or a page that reads its headers. The time limit ends with the headers. */
export function apiResponse(
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  body?: unknown,
  init: RequestInit = {},
): Promise<Response> {
  return send(
    path,
    { ...init, method, body: JSON.stringify(body) },
    { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    resp => resp,
  );
}

/** A change the car answers with {success, error}: a refusal keeps the car's words, whatever its HTTP status. */
export async function apiChange<T extends object = object>(
  method: 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<Partial<T> & { success: boolean; error?: string }> {
  const { ok, data } = await apiRaw<Partial<T> & { success?: boolean }>(path, {
    method,
    body,
    signal,
  });
  return {
    ...(data ?? ({} as Partial<T>)),
    success: ok && data?.success === true,
  };
}

/** Throws the car's own words when it says no; a body makes it a POST. */
export async function apiAsk<T extends object = object>(
  path: string,
  body?: unknown,
): Promise<T> {
  const { ok, status, data } = await apiRaw<
    T & { success?: boolean; error?: string }
  >(path, { method: body === undefined ? 'GET' : 'POST', body });
  if (!ok || data?.success !== true)
    throw new Error(data?.error || `HTTP ${status}`);
  return data;
}
