import type { FeedGame, Location } from './types';

/** One place on the map: a court plus every game posted there (a game can also have no listed court). */
export type Spot = { key: string; name: string; lat: number; lng: number; court: Location | null; games: FeedGame[] };
export type When = 'all' | 'now' | 'today' | 'tomorrow' | 'day2';

const startOfDay = (ms: number, offset: number) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + offset); return d.getTime(); };

export function inWindow(g: FeedGame, when: When, now: number) {
  if (when === 'all') return true;
  const live = g.status === 'live' || g.status === 'check';
  if (when === 'now') return live;
  const t = new Date(g.game_start_time).getTime();
  const day = { today: 0, tomorrow: 1, day2: 2 }[when];
  if (when === 'today' && live) return true;
  return t >= startOfDay(now, day) && t < startOfDay(now, day + 1);
}

const order = (g: FeedGame) => (g.status === 'live' || g.status === 'check' ? 0 : new Date(g.game_start_time).getTime());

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
