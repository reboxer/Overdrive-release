// Car: there are no picked files.
export const dataUrl = (_file: Blob): Promise<string> =>
  Promise.reject(new Error());
