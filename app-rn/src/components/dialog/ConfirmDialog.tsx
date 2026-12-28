// Shared: the pages' confirm dialog (core.js BYD.utils.confirmDialog), now drawn by the app's one dialog
// host (components/dialog), so the car shows its classic dialog and the browser its web look.
import { confirm } from './dialog';

interface ConfirmOptions {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
}

/** Asks; false when cancelled. */
export function confirmDialog(opts: ConfirmOptions): Promise<boolean> {
  return confirm({
    title: opts.title,
    message: opts.body,
    confirmLabel: opts.confirmLabel,
    cancelLabel: opts.cancelLabel,
    danger: opts.danger,
  });
}

/** Kept for the pages that still mount it; the app-wide DialogHost draws the dialog now. */
export function ConfirmHost() {
  return null;
}
