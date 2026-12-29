import { useEffect, useSyncExternalStore } from 'react';

import { AREAS, areaAt, areaById, type Area } from '@/lib/areas';
import { useApproxLocation, type Coords } from './use-location';

const KEY = 'pp_area';
const listeners = new Set<() => void>();
/** What someone chose from the menu since opening the app. Beats where they're standing, until they tap My location. */
let picked: string | null = null;

const saved = () => { try { return window.localStorage.getItem(KEY); } catch { return null; } };
const save = (id: string) => { try { window.localStorage.setItem(KEY, id); } catch { /* private window — fine */ } };
export function pickArea(id: string | null) {
  picked = id;
  if (id) save(id);
  listeners.forEach((f) => f());
}
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

/**
 * Which area to show and where to measure from: your own spot when you're in an area,
 * otherwise the middle of the one you picked (or used last).
 * area is null when we can't tell yet, or there are no courts near you.
 */
export function useArea() {
  const { coords, permission, refresh } = useApproxLocation();
  const choice = useSyncExternalStore(subscribe, () => picked, () => null);
  const standing = coords ? areaAt(coords) : null;
  // Somewhere with no courts: ask, instead of quietly showing a town they aren't in
  const area: Area | null = areaById(choice) ?? standing ?? (coords ? null : areaById(saved()));
  const nearMe = !!coords && !!area && standing?.id === area.id;
  const here: Coords = nearMe && coords ? coords : area ?? AREAS[0];

  const standingId = standing?.id;
  useEffect(() => { if (standingId && !picked) save(standingId); }, [standingId]);

  return { area, here, nearMe, me: coords, permission, refresh };
}
