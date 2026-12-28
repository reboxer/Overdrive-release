// Car: it has no passkeys; what needs one is confirmed on a phone.
import type { CanConfirm, NewPasskey, StepUpRequest } from './passkeyTypes';

export const canConfirm: CanConfirm = Object.assign(() => false, {
  secure: false,
});
export const confirmWithPasskey = async (
  _info: StepUpRequest,
): Promise<string | null> => null;
export const canCreate = () => false;
export const createPasskey = async (
  _options: Record<string, unknown>,
): Promise<NewPasskey> => {
  throw new Error('No passkeys in the car');
};
export const HOST = '';
export const phoneName = () => '';
