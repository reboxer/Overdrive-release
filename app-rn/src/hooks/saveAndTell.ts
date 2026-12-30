// Shared: saves a file from the car and says where it is.
import { tr } from '@i18n/useT';
import { saveFile } from '@platform/downloads';
import { showToast } from '@platform/toast';

/** `texts` holds export_saved and export_failed. */
export async function saveAndTell(path: string, name: string, texts: string) {
  const saved = await saveFile(path, name);
  // The browser shows its own download; only the car needs to be told where the file is.
  if (saved === 'browser') return;
  if (saved) showToast(tr(`${texts}.export_saved`, { path: saved }), 'success');
  else showToast(tr(`${texts}.export_failed`), 'error');
}
