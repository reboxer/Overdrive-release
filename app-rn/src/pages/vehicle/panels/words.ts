// Shared: the control dock's texts.
import { tr } from '@i18n/useT';

export const say = (key: string, args: Record<string, unknown> = {}) =>
  tr(`vehicle.${key}`, args);

export const vc = (key: string, args: Record<string, unknown> = {}) =>
  tr(`vehicle_control.${key}`, args);
