// Shared: the Apply button (surveillance.js applySettings): saves the active tab's changed fields
// and moves only the fields that were saved into the saved baseline, so a failed half stays dirty.
import { apiPost } from '@api/client';
import { showToast } from '@platform/toast';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import { useUiMode } from '@hooks/uiMode';
import { tr } from '@i18n/useT';
import { same } from '@lib/values';
import {
  TAB_FIELDS,
  enqueue,
  get,
  markChanged,
  set,
  setSaved,
  type Config,
  type TabId,
} from './survCore';

type Reply = { success?: boolean; error?: string; code?: string };

/** General and Detection: one partial write of the fields that differ from the baseline. */
async function applyConfigTab(tab: TabId) {
  const cfg = get().config as Record<string, unknown>;
  const base = (get().saved || {}) as Record<string, unknown>;
  const partial: Record<string, unknown> = {};
  TAB_FIELDS[tab].forEach(k => {
    if (cfg[k] === undefined) return;
    if (base[k] !== undefined && same(cfg[k], base[k])) return;
    partial[k] = cfg[k];
  });
  if (Object.keys(partial).length === 0) return;
  let data = await apiPost<Reply>('/api/surveillance/config', partial);
  // The car refuses a save that would turn every object class off unless asked twice.
  if (data && data.success === false && data.code === 'all_classes_off') {
    const ok = await confirmDialog({
      title: tr('surveillance.confirm_disable_all_classes_title'),
      body: tr('surveillance.confirm_disable_all_classes'),
      confirmLabel: tr('surveillance.confirm_disable_all_classes_ok'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (!ok) throw new Error(data.error || tr('surveillance.request_rejected'));
    data = await apiPost<Reply>('/api/surveillance/config', {
      ...partial,
      confirmDisableAllClasses: true,
    });
  }
  if (!data || data.success !== true)
    throw new Error(
      (data && data.error) || tr('surveillance.request_rejected'),
    );
  setSaved(partial as Partial<Config>);
}

const handlers: Partial<Record<TabId, (tab: TabId) => Promise<void>>> = {
  general: applyConfigTab,
  detection: applyConfigTab,
};

export function registerApply(tab: TabId, fn: (tab: TabId) => Promise<void>) {
  handlers[tab] = fn;
}

/** Dashcam and recording first, as the page does. */
const ORDER: TabId[] = ['oem', 'recording', 'general', 'detection'];

/** The open tab; every one with changes where they are all on one page. */
export async function apply() {
  const { saving, dirty, activeTab } = get();
  const onePage = useUiMode.getState().newInterface;
  const tabs = ORDER.filter(
    tab => dirty[tab] && (onePage || tab === activeTab),
  );
  if (saving || !tabs.length) return;
  set({ saving: true });
  try {
    for (const tab of tabs) await enqueue(async () => handlers[tab]?.(tab));
    showToast(tr('surveillance.settings_applied'), 'success');
  } catch (e) {
    const msg = (e instanceof Error && e.message) || tr('errors.generic');
    showToast(tr('surveillance.save_failed', { error: msg }), 'error');
  } finally {
    set({ saving: false });
    markChanged();
  }
}
