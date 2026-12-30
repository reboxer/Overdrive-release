import { getSession, renewSession, setSession, useSignIn } from './auth.web';

beforeAll(() =>
  Object.assign(globalThis, {
    location: { protocol: 'http:' },
    document: { cookie: '' },
  }),
);
beforeEach(() => {
  setSession('old');
  useSignIn.setState({ needed: false });
});

test('a refused read goes on once the user has signed in', async () => {
  const session = renewSession('old', true);
  await Promise.resolve();
  await Promise.resolve();
  expect(useSignIn.getState().needed).toBe(true);
  expect(await getSession()).toBeNull();
  setSession('new');
  expect(await session).toBe('new');
  expect(useSignIn.getState().needed).toBe(false);
});

test('a refused change is not kept for later', async () => {
  await expect(renewSession('old', false)).rejects.toThrow();
  expect(useSignIn.getState().needed).toBe(true);
});

test('a late refusal does not end the newer session', async () => {
  setSession('new');
  expect(await renewSession('old', true)).toBe('new');
  expect(useSignIn.getState().needed).toBe(false);
});

test('a page that is left stops waiting', async () => {
  const page = new AbortController();
  const session = renewSession('old', true, page.signal);
  page.abort();
  await expect(session).rejects.toMatchObject({ name: 'AbortError' });
});
