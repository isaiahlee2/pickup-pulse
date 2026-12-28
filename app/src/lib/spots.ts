import type { Coords } from '@/hooks/use-location';
import { metersBetween } from './geo';
import type { FeedGame, Location } from './types';

/** One place on the map: a court plus every game posted there (a game can also have no listed court). */
export type Spot = { key: string; name: string; lat: number; lng: number; court: Location | null; games: FeedGame[] };

export const isLive = (g: FeedGame) => g.status === 'live' || g.status === 'check';
const order = (g: FeedGame) => (isLive(g) ? 0 : new Date(g.game_start_time).getTime());

export function buildSpots(games: FeedGame[], courts: Location[]): Spot[] {
  const spots = new Map<string, Spot>();
  for (const c of courts) spots.set(c.id, { key: c.id, name: c.name, lat: c.lat, lng: c.lng, court: c, games: [] });
  for (const g of games) {
    const key = g.location_id ?? `${g.location_lat.toFixed(4)},${g.location_lng.toFixed(4)}`;
    const s = spots.get(key) ?? { key, name: g.location_name, lat: g.location_lat, lng: g.location_lng, court: null, games: [] };
    s.games.push(g);
    spots.set(key, s);
  }
  for (const s of spots.values()) s.games.sort((a, b) => order(a) - order(b));
  return [...spots.values()];
}

/** List order: on now (closest first), then coming up (soonest first), then quiet courts (closest first) */
export function sortSpots(spots: Spot[], here: Coords) {
  const group = (s: Spot) => (!s.games.length ? 2 : isLive(s.games[0]) ? 0 : 1);
  return spots.map((s) => ({ ...s, km: metersBetween(here, s) / 1000 })).sort((a, b) =>
    group(a) - group(b) || (group(a) === 1 ? order(a.games[0]) - order(b.games[0]) : 0) || a.km - b.km);
}
