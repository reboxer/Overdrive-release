// Browser: where the person is.

export const CAN_LOCATE = true;

/** null: this browser has no location. Throws when it can't be found or isn't allowed. */
export function locate(): Promise<{
  at: [number, number];
  accuracy: number;
} | null> {
  if (!navigator.geolocation) return Promise.resolve(null);
  return new Promise((done, failed) =>
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) =>
        done({ at: [c.latitude, c.longitude], accuracy: c.accuracy }),
      failed,
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 },
    ),
  );
}
