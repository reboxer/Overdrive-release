// Browser: this device's own keys stand in for the car's buttons; their codes are the browser's.
export function captureKeys(onKey: (keycode: number) => void): () => void {
  const listen = (e: KeyboardEvent) => {
    if (!e.keyCode) return;
    e.preventDefault();
    onKey(e.keyCode);
  };
  document.addEventListener('keydown', listen, true);
  return () => document.removeEventListener('keydown', listen, true);
}

/** Only the car has them. */
export const openAccessibilitySettings = async (): Promise<void> => undefined;
