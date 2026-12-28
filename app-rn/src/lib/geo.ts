// Shared: distances on the ground.
const RAD = Math.PI / 180;

/** Metres between two places, each [latitude, longitude]. */
export function metres(
  [lat1, lng1]: readonly [number, number],
  [lat2, lng2]: readonly [number, number],
): number {
  const a =
    Math.sin(((lat2 - lat1) * RAD) / 2) ** 2 +
    Math.cos(lat1 * RAD) *
      Math.cos(lat2 * RAD) *
      Math.sin(((lng2 - lng1) * RAD) / 2) ** 2;
  return 12742e3 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
