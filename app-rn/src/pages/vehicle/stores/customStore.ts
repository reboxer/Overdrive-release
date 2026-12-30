// Shared: settings the Simple interface hides that aren't as delivered, and whether they are shown anyway.
import { create } from 'zustand';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { useCarCharging } from './chargingStore';
import { useSound } from './commands';
import { useDiag } from './diagStore';

export type Custom = 'acCurrent' | 'engineSound' | 'remoteKey';

/** The tab that holds each. */
export const HOLDER: Record<Custom, string> = {
  acCurrent: 'charging',
  engineSound: 'sound',
  remoteKey: 'diagnostics',
};

export const useRevealed = create(() => ({ revealed: false }));

export function useCustoms(): Custom[] {
  const current = useCarCharging(
    ({ current: c }) =>
      c.supported === true && c.available === true && !!c.state && c.state < 5,
  );
  const engine = useSound(s => !s.missing && s.engine && s.on);
  const key = useDiag(
    ({ diag }) =>
      !!diag && (diag.frameFormat === 'dynamic' || diag.mcuReadyGate === false),
  );
  const list: Custom[] = [];
  if (current) list.push('acCurrent');
  if (engine) list.push('engineSound');
  if (key) list.push('remoteKey');
  return list;
}

/** Simple leaves it out, unless it was changed and asked for. */
export function useHidden(what: Custom): boolean {
  const simple = useUiMode(isSimple);
  const customs = useCustoms();
  const revealed = useRevealed(s => s.revealed);
  return simple && !(revealed && customs.includes(what));
}
