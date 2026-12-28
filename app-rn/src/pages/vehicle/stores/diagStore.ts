// Shared: the remote-key diagnostics.
import { create } from 'zustand';
import {
  remoteKeyDiag,
  type RemoteKeyDiag,
} from '@api/endpoints/vehicleControl';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';

export const useDiag = create<{
  diag: RemoteKeyDiag | null;
  failed: boolean;
  busy: boolean;
}>(() => ({ diag: null, failed: false, busy: false }));

export async function readDiag() {
  try {
    const diag = await remoteKeyDiag();
    if (!useDiag.getState().busy) useDiag.setState({ diag, failed: false });
  } catch {
    useDiag.setState({ diag: null, failed: true });
  }
}

export async function saveDiag(
  edit: Partial<Pick<RemoteKeyDiag, 'frameFormat' | 'mcuReadyGate'>>,
) {
  const { diag, busy } = useDiag.getState();
  if (!diag || busy) return;
  const next = { ...diag, ...edit };
  useDiag.setState({ busy: true, diag: next });
  try {
    const { frameFormat, mcuReadyGate } = next;
    const saved = await remoteKeyDiag({ frameFormat, mcuReadyGate });
    useDiag.setState({ busy: false, diag: saved });
  } catch {
    useDiag.setState({ busy: false });
    showToast(tr('common.settings_save_failed'), 'error');
    readDiag();
  }
}
