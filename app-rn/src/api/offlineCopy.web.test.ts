import {
  forgetAnswers,
  keepAnswer,
  keptAnswer,
} from '@platform/keptAnswers.web';
import {
  changeAllowed,
  fromCar,
  isKept,
  orCopy,
  useOffline,
} from './offlineCopy.web';

let mockStore: Record<string, string> = {};
jest.mock('@platform/keptAnswers.web', () => ({
  keepAnswer: jest.fn(),
  keptAnswer: jest.fn(),
  forgetAnswers: jest.fn(async () => {}),
}));
jest.mock('@platform/auth', () => ({
  getSession: async () =>
    `h.${btoa(JSON.stringify({ exp: Date.now() / 1000 + 9999 }))}.s`,
}));
jest.mock('@platform/storage', () => ({
  remember: (k: string, v: string) => (mockStore[k] = v),
  remembered: (k: string) => mockStore[k] ?? null,
  forget: (k: string) => delete mockStore[k],
}));

const HOUR = 3_600_000;
let start = Date.now();
const reply = (body: unknown, status = 200, marked = true) =>
  new Response(JSON.stringify(body), {
    status,
    headers: marked ? { 'X-OverDrive': '1' } : {},
  });
const status = (offlineCopy?: boolean, deviceId = 'a') =>
  orCopy('/status', async () => reply({ deviceId, link: { offlineCopy } }));
const settle = () => jest.advanceTimersByTimeAsync(5);

beforeEach(async () => {
  jest.useFakeTimers();
  // Each test starts later than what the one before knew about the link.
  jest.setSystemTime((start += HOUR));
  mockStore = {};
  jest.clearAllMocks();
  (keptAnswer as jest.Mock).mockImplementation(async () => ({
    answer: reply({ kept: true }),
    at: 5,
  }));
  useOffline.setState({ at: null, connecting: false });
});
afterEach(() => jest.useRealTimers());

test('only what pages show is kept', () => {
  expect(isKept('/api/trips?days=7')).toBe(true);
  expect(isKept('/api/trips/12')).toBe(true);
  expect(isKept('/api/trips/config')).toBe(false);
  expect(isKept('/api/surveillance/config')).toBe(false);
});

test('nothing is kept unless the link allows it', async () => {
  await status(undefined);
  await settle();
  expect(keepAnswer).not.toHaveBeenCalled();
  await status(true);
  await settle();
  await orCopy('/api/trips', async () => reply([1]));
  await settle();
  expect(keepAnswer).toHaveBeenCalledWith('/api/trips', '[1]');
});

test('another car, or the link no longer allowing it, clears it', async () => {
  await status(true, 'a');
  await settle();
  await status(true, 'b');
  await settle();
  expect(forgetAnswers).toHaveBeenCalledTimes(1);
  await status(false, 'b');
  await settle();
  expect(forgetAnswers).toHaveBeenCalledTimes(2);
});

test('the kept answer shows while the car is away, and changes are refused', async () => {
  mockStore.overdrive_offline_car = 'a';
  const answer = await orCopy('/api/trips', async () => {
    throw new TypeError('Failed to fetch');
  });
  expect(await answer.json()).toEqual({ kept: true });
  expect(useOffline.getState()).toEqual({ at: 5, connecting: false });
  expect(() => changeAllowed('/api/trips/config')).toThrow();
  await status(true);
  expect(useOffline.getState().at).toBeNull();
  expect(() => changeAllowed('/api/trips/config')).not.toThrow();
});

test("the tunnel's own error is not the car's", async () => {
  mockStore.overdrive_offline_car = 'a';
  const kept = await orCopy('/api/trips', async () =>
    fromCar(reply({}, 502, false)),
  );
  expect(await kept.json()).toEqual({ kept: true });
  await status(true);
  const own = await orCopy('/api/trips', async () => fromCar(reply({}, 500)));
  expect(own.status).toBe(500);
});

test('a slow car shows as connecting until it answers', async () => {
  mockStore.overdrive_offline_car = 'a';
  let arrive = (_: Response) => {};
  const asked = orCopy('/api/trips', () => new Promise(r => (arrive = r)));
  await jest.advanceTimersByTimeAsync(3100);
  expect(await (await asked).json()).toEqual({ kept: true });
  expect(useOffline.getState().connecting).toBe(true);
  arrive(reply([1]));
  await settle();
  expect(useOffline.getState().at).toBeNull();
});
