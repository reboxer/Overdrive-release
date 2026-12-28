// Shared: the glass widgets that float over the car's screen: their settings, and starting or arranging them.
import { apiChange, apiGet } from '@api/client';
import { within } from '@api/within';

const SETTINGS = '/api/settings/unified';
/** A save that never answers gives up, so it can't hold up the ones behind it. */
const SAVE_TIMEOUT = 15000;

export type SavedWidgets = Record<string, unknown>;

export async function getWidgetSettings(): Promise<SavedWidgets> {
  const r = await apiGet<{
    success?: boolean;
    config?: { glassWidgets?: SavedWidgets };
  }>(SETTINGS);
  if (!r?.success || !r.config) throw new Error();
  return r.config.glassWidgets ?? {};
}

/** The car keeps what isn't sent. */
export async function saveWidgetSettings(data: SavedWidgets): Promise<boolean> {
  const body = { section: 'glassWidgets', data };
  try {
    const r = await within(SAVE_TIMEOUT, signal =>
      apiChange('POST', SETTINGS, body, signal),
    );
    return r.success;
  } catch {
    return false;
  }
}

/** The car starts or stops the widgets to match what is saved. */
export const syncWidgets = () =>
  apiChange('POST', '/api/widgets/sync', {}).catch(() => null);

/** Opens arrange mode on the car's own screen; `enabled: false` when the widgets are off. */
export const arrangeWidgets = () =>
  apiChange<{ enabled: boolean | null }>('POST', '/api/widgets/arrange', {});
