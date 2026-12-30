import { recordingApi as api } from '@api/endpoints/recordingSettings';
import { recording } from './recording';
import { useRecording } from './state';

const quality = (change: object) =>
  jest.spyOn(api, 'quality').mockResolvedValue({
    success: true,
    recordingQuality: 'STANDARD',
    cameraFps: 15,
    lastModified: 1,
    ...change,
  } as Awaited<ReturnType<typeof api.quality>>);

const state = useRecording.getState;

beforeEach(async () => {
  jest.useFakeTimers();
  // The car answers nothing but what a test says.
  Object.keys(api).forEach(name =>
    jest.spyOn(api, name as 'quality').mockResolvedValue(null as never),
  );
  globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline'));
  jest.spyOn(api, 'unified').mockResolvedValue({
    success: true,
    config: { recording: { mode: 'NONE', rectifyStrength: 0 } },
  } as Awaited<ReturnType<typeof api.unified>>);
  quality({});
  await recording.start();
});
afterEach(() => {
  recording.stop();
  jest.useRealTimers();
});

const nextReload = () => {
  recording.refresh();
  return jest.advanceTimersByTimeAsync(1000);
};

test('a change made elsewhere shows up', async () => {
  quality({ recordingQuality: 'HIGH', lastModified: 2 });
  await nextReload();
  expect(state().config.recordingQuality).toBe('HIGH');
  expect(state().dirty.quality).toBe(false);
});

test('an older answer changes nothing', async () => {
  quality({ recordingQuality: 'HIGH', lastModified: 1 });
  await nextReload();
  expect(state().config.recordingQuality).toBe('STANDARD');
});

test('a reload never takes away an unsaved edit', async () => {
  recording.setQuality({ fps: 30 });
  expect(state().dirty).toEqual({ capture: false, quality: true, oem: false });
  quality({ cameraFps: 8, recordingQuality: 'HIGH', lastModified: 2 });
  await nextReload();
  expect(state().config).toMatchObject({
    cameraFps: 30,
    recordingQuality: 'STANDARD',
  });
  recording.setQuality({ fps: 15 });
  expect(state().dirty.quality).toBe(false);
});
