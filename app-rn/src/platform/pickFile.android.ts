// Car: no file picker in the app yet, so pages hide their upload buttons here.
export const canPickFile = false;

export function pickFile(_accept: string): Promise<Blob | null> {
  return Promise.resolve(null);
}
