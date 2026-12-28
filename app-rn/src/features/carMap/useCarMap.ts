// Shared: the car's position while the page is on screen, and the map following it (map.js).
import { useCallback, useEffect, useId, useState } from 'react';
import { getCarPosition, startGps, type CarPosition } from '@api/endpoints/gps';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import type { LatLon, MapAim } from '@components/map/MapView';
import { locate } from '@platform/geolocation';
import { showToast } from '@platform/toast';
import { metres } from '@lib/geo';

const EVERY_MS = 5000;
const RETRY_MS = 1500;
/** A parked car's position wanders by less than this. */
const MOVED_M = 15;
/** After a drag the map follows again. */
const REST_MS = 15000;
const ZOOM = 18;

/** The car's place, or null: 0, 0 stands for none. */
function placeOf(gps: CarPosition | null): LatLon | null {
  const { lat, lng } = gps ?? {};
  if (!gps?.hasLocation || !Number.isFinite(lat) || !Number.isFinite(lng))
    return null;
  if (Math.abs(lat!) > 90 || Math.abs(lng!) > 180 || (!lat && !lng))
    return null;
  return [lat!, lng!];
}

export interface CarMap {
  gps: CarPosition | null;
  /** The last known place, also while there is no GPS. */
  car: LatLon | null;
  /** Where the person is, once they asked. */
  me: LatLon | null;
  locating: boolean;
  miles: boolean;
  follow: boolean;
  aim: MapAim;
  onTake: () => void;
  toggleFollow: () => void;
  showMe: () => void;
}

/** A page that already polls the car's status passes its own. */
export function useCarMap(
  active: boolean,
  read: typeof getCarPosition = getCarPosition,
): CarMap {
  const [car, setCar] = useState<LatLon | null>(null);
  const [me, setMe] = useState<LatLon | null>(null);
  const [locating, setLocating] = useState(false);
  const [follow, setFollow] = useState(true);
  const [aim, setAim] = useState<MapAim>({ at: [0, 0], zoom: 2 });
  const [live] = useState(() => ({
    car: null as LatLon | null,
    centred: null as LatLon | null,
    follow: true,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
  }));

  const setOn = useCallback(
    (on: boolean) => {
      clearTimeout(live.timer);
      live.follow = on;
      setFollow(on);
    },
    [live],
  );

  useEffect(() => {
    if (!active) return;
    startGps().catch(() => undefined);
  }, [active]);
  // Each map follows the car by itself, so each reads for itself.
  const id = useId();
  const { data: status } = useRead(
    ['carMap', id],
    async () => {
      const s = await read();
      const at = placeOf(s.gps ?? null);
      if (at) {
        live.car = at;
        setCar(at);
        const first = !live.centred;
        if (first || (live.follow && metres(live.centred!, at) > MOVED_M)) {
          live.centred = at;
          setAim(first ? { at, zoom: ZOOM } : { at });
        }
      }
      return s;
    },
    // The last position stays while it can't be read, with its age.
    { off: !active, every: (_, s) => (s.failed ? RETRY_MS : EVERY_MS) },
  );
  useEffect(() => () => clearTimeout(live.timer), [live]);

  const onTake = useCallback(() => {
    setOn(false);
    live.timer = setTimeout(() => {
      setOn(true);
      // It waits for the car to move rather than jump back to a parked one.
      live.centred = live.car ?? live.centred;
    }, REST_MS);
  }, [live, setOn]);

  const toggleFollow = useCallback(() => {
    setOn(!live.follow);
    if (!live.follow || !live.car) return;
    live.centred = live.car;
    setAim({ at: live.car });
  }, [live, setOn]);

  const showMe = async () => {
    setLocating(true);
    try {
      const found = await locate();
      if (!found) showToast(tr('map.geo_not_supported'), 'error');
      else if (found.accuracy > 500)
        showToast(
          tr('map.location_inaccurate', { m: Math.round(found.accuracy) }),
          'warn',
        );
      else {
        setMe(found.at);
        setOn(false);
        setAim(
          live.car
            ? { fit: [live.car, found.at] }
            : { at: found.at, zoom: ZOOM },
        );
        showToast(tr('map.location_found'), 'success');
      }
    } catch {
      showToast(tr('map.location_failed'), 'error');
    } finally {
      setLocating(false);
    }
  };

  return {
    gps: status ? status.gps ?? {} : null,
    car,
    me,
    locating,
    miles: status?.distanceUnit === 'mi',
    follow,
    aim,
    onTake,
    toggleFollow,
    showMe,
  };
}
