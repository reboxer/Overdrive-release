// Browser: a picked file as a data URL. Rejects with the browser's reason.
export function dataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(reader.error?.name));
    reader.onabort = () => reject(new Error());
    reader.readAsDataURL(file);
  });
}
