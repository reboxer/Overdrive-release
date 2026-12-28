// Car: whether OverDrive runs while the car is off, chosen in the first-start guide (OnboardingHost).
import { apiChange } from '@api/client';
import { within } from '@api/within';

const TRIES = 5;
const ANSWER_MS = 6000;

/** Sent until the car service says it is stored: on a first start it isn't up yet. */
async function store(change: object): Promise<boolean> {
  for (let i = 1; i <= TRIES; i++) {
    const saved = await within(ANSWER_MS, signal =>
      apiChange('POST', '/api/surveillance/config', change, signal),
    ).catch(() => null);
    if (saved?.success) return true;
    await new Promise<void>(resolve => setTimeout(resolve, i * 2000));
  }
  return false;
}

export const operatingModeApi = {
  save: (operatingMode: 'onAndOff' | 'onOnly') => store({ operatingMode }),
  /** Forgets that somebody chose it, or a choice made in the guide again could be dropped. */
  forgetChoice: () => store({ operatingModeSetByUser: false }),
};
