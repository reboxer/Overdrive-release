// Browser: saves a small text file.
import { saveBlob } from './downloads';

export const saveText = (name: string, text: string) =>
  saveBlob(new Blob([text], { type: 'text/plain' }), name);
