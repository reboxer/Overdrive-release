import { NativeModules } from 'react-native';
import { apiGet, apiRaw, limitOf, TimedOut } from './client';
import { within } from './within';

/** Like the real one: it never answers, and gives up when told to. */
const silent = (_url: string, init: RequestInit) =>
  new Promise<Response>((_, reject) => {
    const stop = () =>
      reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
    if (init.signal?.aborted) stop();
    init.signal?.addEventListener('abort', stop);
  });
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

const fetcher = jest.fn();
beforeEach(() => {
  jest.useFakeTimers();
  fetcher.mockReset();
  globalThis.fetch = fetcher;
});
afterEach(() => jest.useRealTimers());

test('files get longer than other requests', () => {
  expect(limitOf('/api/status')).toBeLessThan(
    limitOf('/api/mqtt/connections', 'POST'),
  );
  expect(limitOf('/api/mqtt/connections', 'POST')).toBeLessThan(
    limitOf('/api/audio/library', 'POST'),
  );
  expect(limitOf('/api/backup/export')).toBe(limitOf('/api/factory-dvr/list'));
});

test('a request the car never answers ends by itself', async () => {
  fetcher.mockImplementation(silent);
  const asked = apiGet('/api/status').catch((e: Error) => e);
  await jest.advanceTimersByTimeAsync(limitOf('/api/status'));
  const error = await asked;
  expect(error).toBeInstanceOf(TimedOut);
  expect((error as Error).message).toBe('Request timed out');
});

test('leaving is not a time-out', async () => {
  fetcher.mockImplementation(silent);
  const page = new AbortController();
  const asked = apiGet('/api/status', page.signal).catch((e: Error) => e);
  await jest.advanceTimersByTimeAsync(10);
  page.abort();
  expect(((await asked) as Error).name).toBe('AbortError');
});

test('a limit of its own replaces the usual one', async () => {
  fetcher.mockImplementation(silent);
  let over = false;
  const long = limitOf('/api/status') * 2;
  const asked = within(long, signal => apiGet('/api/status', signal)).catch(
    () => (over = true),
  );
  await jest.advanceTimersByTimeAsync(long - 1);
  expect(over).toBe(false);
  await jest.advanceTimersByTimeAsync(1);
  await asked;
  expect(over).toBe(true);
});

test('a refused session is renewed once', async () => {
  fetcher
    .mockResolvedValueOnce(reply(401, {}))
    .mockResolvedValueOnce(reply(200, { fine: true }));
  expect(await apiGet('/api/status')).toEqual({ fine: true });
  expect(fetcher.mock.calls.map(c => c[1].headers.Authorization)).toEqual([
    'Bearer first',
    'Bearer second',
  ]);
  expect(jest.getTimerCount()).toBe(0);
});

test('a limit of its own waits while the user signs in', async () => {
  let signIn = (_jwt: string) => {};
  const { token } = NativeModules.OverDriveSession;
  token
    .mockResolvedValueOnce('first')
    .mockReturnValueOnce(new Promise(done => (signIn = done)));
  fetcher
    .mockResolvedValueOnce(reply(401, {}))
    .mockResolvedValueOnce(reply(200, { fine: true }));
  const asked = within(8000, signal => apiGet('/api/status', signal));
  await jest.advanceTimersByTimeAsync(60_000);
  signIn('second');
  expect(await asked).toEqual({ fine: true });
  expect(jest.getTimerCount()).toBe(0);
});

test('apiRaw keeps an error and its words', async () => {
  fetcher.mockResolvedValue(reply(409, { error: 'busy' }));
  expect(await apiRaw('/api/x', { method: 'POST', body: {} })).toMatchObject({
    ok: false,
    status: 409,
    data: { error: 'busy' },
  });
});
