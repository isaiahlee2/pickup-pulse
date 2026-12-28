import type { Coords } from '@/hooks/use-location';
import { metersBetween } from './geo';

/** Places the app has courts. To add a town: add it here, and add its courts to the locations table. */
export type Area = Coords & { id: string; name: string; detail: string; zoom: number };
export const AREAS: Area[] = [
  { id: 'eastside', name: 'Eastside', detail: 'Redmond, Kirkland, Bellevue, Woodinville', lat: 47.672, lng: -122.15, zoom: 11.6 },
  { id: 'corvallis', name: 'Corvallis', detail: 'Oregon State and around town', lat: 44.5638, lng: -123.2794, zoom: 13.1 },
];

/** Same reach as the server's feed radius, so the map and the games always cover the same ground */
export const AREA_KM = 25;
/** The area someone is standing in, or null if there are no courts around them */
export const areaAt = (c: Coords) => AREAS.find((a) => metersBetween(a, c) < AREA_KM * 1000) ?? null;
export const areaById = (id: string | null) => AREAS.find((a) => a.id === id) ?? null;
