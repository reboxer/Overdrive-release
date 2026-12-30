// Car: it has no keyboard.
import type { Session } from './session';

export const useKeys = (
  _session: Session,
  _on: boolean,
  _full: boolean,
  _onFull: (full: boolean) => void,
) => undefined;
