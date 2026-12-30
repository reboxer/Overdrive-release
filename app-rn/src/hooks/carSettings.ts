// Shared: the car's settings every page goes by, from its status: the 12/24-hour clock and screenshot privacy. The
// last known ones hold until it answers.
import { create } from 'zustand';
import { getCarSettings } from '@api/endpoints/carSettings';
import { hidePrivateText } from '@platform/privateText';
import { remember, remembered } from '@platform/storage';
import { useRead } from './useRead';

const EVERY_MS = 15_000;
const CLOCK = 'overdrive_clock_24h';
const PRIVACY = 'overdrive_screenshot_privacy';
const CLOCKS: Record<string, boolean> = { '24': true, '12': false };

interface CarSettings {
  /** null: the car has none set; the language decides. */
  clock24h: boolean | null;
  privacy: boolean;
}

export const useCarSettings = create<CarSettings>(() => ({
  clock24h: CLOCKS[remembered(CLOCK) ?? ''] ?? null,
  privacy: remembered(PRIVACY) === '1',
}));
hidePrivateText(useCarSettings.getState().privacy);

function setClock(clock24h: boolean | null) {
  if (clock24h === useCarSettings.getState().clock24h) return;
  remember(CLOCK, clock24h === null ? '' : clock24h ? '24' : '12');
  useCarSettings.setState({ clock24h });
}

export function setPrivacy(privacy: boolean) {
  if (privacy === useCarSettings.getState().privacy) return;
  remember(PRIVACY, privacy ? '1' : '0');
  hidePrivateText(privacy);
  useCarSettings.setState({ privacy });
}

export function useFollowCarSettings() {
  useRead(
    ['car-settings'],
    async signal => {
      const s = await getCarSettings(signal);
      setClock(s.clock24h ?? null);
      setPrivacy(!!s.screenshotPrivacyMode);
      return s;
    },
    { every: EVERY_MS },
  );
}
