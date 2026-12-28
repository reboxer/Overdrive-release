// Browser: only for type-checking; the car's own screens are not part of the browser UI.
export const carFileSize = (bytes: number) => `${Math.round(bytes / 1e6)} MB`;

export const carRelativeTime = (timeMs: number) =>
  new Date(timeMs).toLocaleString();
