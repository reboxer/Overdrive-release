// Car: the new interface's switches (Settings > Appearance). The rail and the pages follow the same ones.
import { useAppearance } from './appearance';
import { setInterfaceFlag } from '@platform/appearance';
import type { AppearanceState } from '@platform/appearanceTypes';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';

export type UiMode = Pick<AppearanceState, 'newInterface' | 'advanced'>;

export const useUiMode = useAppearance;
export const isSimple = (s: UiMode) => s.newInterface && !s.advanced;

/** Shown at once; back again when it couldn't be saved. */
export async function setUiMode(change: Partial<UiMode>) {
  const { newInterface, advanced } = useAppearance.getState();
  useAppearance.setState(change);
  for (const [key, on] of Object.entries(change))
    await setInterfaceFlag(key as keyof UiMode, on).catch(() => {
      useAppearance.setState({ newInterface, advanced });
      showToast(tr('common.toast_failed_to_save_short'), 'error');
    });
}
