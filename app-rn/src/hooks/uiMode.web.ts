// Browser: the new interface's switches (app-shell.js). The car keeps them; this browser remembers them for the first
// paint. Without "Show advanced options" the menu and the search leave the advanced pages out.
import { create } from 'zustand';
import {
  getWebAppearance,
  saveWebAppearance,
} from '@api/endpoints/webAppearance.web';
import { forget, remember, remembered } from '@platform/storage';

const KEY = 'overdrive.uiMode';

interface UiMode {
  newInterface: boolean;
  advanced: boolean;
}

const kept = remembered(KEY);
export const useUiMode = create<UiMode>(() => ({
  newInterface: kept === 'simple' || kept === 'advanced',
  advanced: kept === 'advanced',
}));

export const isSimple = (s: UiMode) => s.newInterface && !s.advanced;

/** Switched on this page: a late answer from the car must not undo it. */
let picked = false;

function show(change: Partial<UiMode>) {
  useUiMode.setState(change);
  const { newInterface, advanced } = useUiMode.getState();
  if (newInterface) remember(KEY, advanced ? 'advanced' : 'simple');
  else forget(KEY);
}

export function followUiMode({ newInterface, advanced }: Partial<UiMode>) {
  if (!picked)
    show({ newInterface: newInterface === true, advanced: advanced === true });
}

let changes = 0;

export async function setUiMode(change: Partial<UiMode>) {
  picked = true;
  const mine = ++changes;
  show(change);
  const saved = await saveWebAppearance(change).catch(() => null);
  // Offline keeps the choice here; an answer without it means the car didn't take it.
  if (!saved) return;
  const taken = Object.entries(change).every(
    ([key, value]) => saved[key as keyof UiMode] === value,
  );
  if (taken || mine !== changes) return;
  picked = false;
  getWebAppearance().then(followUiMode, () => undefined);
}
