import type { Map as MapLibre, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { formatStart } from '@/lib/game-time';
import { metersBetween } from '@/lib/geo';
import { mapStyle } from '@/lib/map-style';
import { isLive, type Spot } from '@/lib/spots';
import { C } from '@/lib/theme';
import { SportIcon } from './icons';
import type { MapCanvasProps } from './map-canvas';

type Lib = { Map: typeof MapLibre; Marker: typeof Marker };
export const MAP_AVAILABLE = true;

const BASE = '/vendor/maplibre-5.24.2/maplibre-gl';
let loading: Promise<Lib> | null = null;
/** The map library is ~1 MB, so it's fetched the first time the map is shown, never on sign-in or shared links. */
function loadLib(): Promise<Lib> {
  loading ??= new Promise<Lib>((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = `${BASE}.css`;
    const js = document.createElement('script');
    js.src = `${BASE}.js`; js.async = true;
    js.onload = () => resolve((window as unknown as { maplibregl: Lib }).maplibregl);
    js.onerror = () => { loading = null; js.remove(); reject(new Error('map library failed to load')); };
    document.head.append(css, js);
  });
  return loading;
}

export function MapCanvas({ spots, now, me, center, zoom, pad, selected, recenter, onSelect, onFail }: MapCanvasProps) {
  const box = useRef<HTMLDivElement>(null);
  const [ctx, setCtx] = useState<{ map: MapLibre; lib: Lib } | null>(null);
  const start = useRef({ center, zoom, pad });
  const last = useRef(center);
  const cb = useRef({ onSelect, onFail });
  useEffect(() => { cb.current = { onSelect, onFail }; });

  useEffect(() => {
    let map: MapLibre | null = null;
    let gone = false;
    loadLib().then((lib) => {
      if (gone || !box.current) return;
      map = new lib.Map({
        container: box.current, style: mapStyle, center: [start.current.center.lng, start.current.center.lat], zoom: start.current.zoom, minZoom: 9.5, maxZoom: 18.5,
        attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
      });
      map.touchZoomRotate.disableRotation();
      map.setPadding({ ...start.current.pad, right: 20 });
      map.on('click', () => cb.current.onSelect(null));
      setCtx({ map, lib });
    }).catch(() => { if (!gone) cb.current.onFail(); });   // no WebGL, or the library didn't load
    return () => { gone = true; map?.remove(); };
  }, []);

  // Finding out where you are (or switching area) moves the map. Small GPS corrections don't, so it never slides while you're looking around.
  useEffect(() => {
    if (!ctx) return;
    const moved = metersBetween(last.current, center);
    if (moved < 250) return;
    last.current = center;
    const to = { center: [center.lng, center.lat] as [number, number], zoom };
    if (moved > 40_000) ctx.map.jumpTo(to); else ctx.map.easeTo({ ...to, duration: 700 });
  }, [ctx, center, zoom]);
  // Opening a court and resizing the sheet happen together, so they share one glide
  const target = spots.find((s) => s.key === selected);
  const tLat = target?.lat, tLng = target?.lng;
  useEffect(() => {
    if (!ctx) return;
    const padding = { top: pad.top, bottom: pad.bottom, left: pad.left, right: 20 };
    if (tLat !== undefined && tLng !== undefined) ctx.map.easeTo({ center: [tLng, tLat], zoom: Math.max(ctx.map.getZoom(), 13), padding, duration: 450 });
    else ctx.map.easeTo({ padding, duration: 220 });
  }, [ctx, tLat, tLng, pad.top, pad.bottom, pad.left]);
  useEffect(() => {
    if (recenter && ctx) { last.current = center; ctx.map.easeTo({ center: [center.lng, center.lat], zoom, duration: 600 }); }
  }, [recenter]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ position: 'absolute', inset: 0, background: C.map, isolation: 'isolate' }}>
      <div ref={box} style={{ position: 'absolute', inset: 0 }} aria-label="Map of courts and games" role="region" />
      {ctx && me ? (
        <Pin ctx={ctx} lat={me.lat} lng={me.lng} z={1}>
          <div role="img" aria-label="You are here" style={{ width: 22, height: 22, boxSizing: 'border-box', borderRadius: 11, background: C.you, border: '3px solid #fff', boxShadow: '0 0 0 8px rgba(47,111,222,0.16), 0 1px 3px rgba(0,0,0,0.3)', pointerEvents: 'none' }} />
        </Pin>
      ) : null}
      {ctx ? spots.map((s) => (
        <Pin key={s.key} ctx={ctx} lat={s.lat} lng={s.lng} z={s.key === selected ? 5 : !s.games.length ? 2 : isLive(s.games[0]) ? 4 : 3}>
          <SpotPin spot={s} on={s.key === selected} onPress={() => onSelect(s.key)} />
        </Pin>
      )) : null}
    </div>
  );
}

/** Pins a bit of React to a spot on the map */
function Pin({ ctx, lat, lng, z, children }: { ctx: { map: MapLibre; lib: Lib }; lat: number; lng: number; z: number; children: ReactNode }) {
  const [el] = useState(() => document.createElement('div'));
  useEffect(() => {
    const m = new ctx.lib.Marker({ element: el, anchor: 'center' }).setLngLat([lng, lat]).addTo(ctx.map);
    return () => { m.remove(); };
  }, [ctx, el, lat, lng]);
  // eslint-disable-next-line react-hooks/immutability
  useEffect(() => { el.style.zIndex = String(z); }, [el, z]);
  return createPortal(children, el);
}

const LABEL = { fontFamily: "'Bricolage Grotesque', system-ui, sans-serif", fontWeight: 700, whiteSpace: 'nowrap' } as const;

/** White circle: a court. With a time under it: a game coming up. Lime: on right now. */
function SpotPin({ spot, on, onPress }: { spot: Spot; on: boolean; onPress: () => void }) {
  const g = spot.games[0];
  const live = !!g && isLive(g);
  const size = live ? 44 : g ? 38 : 32;
  const need = !g ? '' : g.spots_open > 0 ? `need ${g.spots_open}` : 'full';
  const fill = live ? C.accent : '#fff';
  const what = !g ? 'no games right now' : `${g.sport} ${live ? 'on now' : formatStart(g.game_start_time)}, ${need}${spot.games.length > 1 ? `, ${spot.games.length} games here` : ''}`;
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); onPress(); }} aria-label={`${spot.name}, ${what}`} aria-pressed={on}
      style={{ padding: 0, margin: 0, cursor: 'pointer', background: 'none', border: 0, position: 'relative', width: 44, height: 44, display: 'grid', placeItems: 'center' }}>
      <span style={{ width: size, height: size, boxSizing: 'border-box', borderRadius: size, background: fill, border: on ? `3px solid ${C.ink}` : `1.5px solid ${g ? C.ink : '#9A9EA8'}`, display: 'grid', placeItems: 'center' }}>
        <SportIcon sport={g?.sport ?? spot.court?.sport_types[0] ?? 'Other'} size={live ? 24 : g ? 20 : 17} />
      </span>
      {g ? <span style={{ ...LABEL, position: 'absolute', left: '50%', bottom: live ? -14 : -11, transform: 'translateX(-50%)', background: fill, border: `1.5px solid ${C.ink}`, borderRadius: 99, padding: '0 8px', fontSize: 12, lineHeight: '18px', color: C.ink }}>{live ? need : shortWhen(g.game_start_time)}</span> : null}
      {spot.games.length > 1 ? <span style={{ ...LABEL, position: 'absolute', right: -4, top: -4, minWidth: 18, height: 18, borderRadius: 9, background: C.ink, fontSize: 11, lineHeight: '18px', color: '#fff', textAlign: 'center' }}>{spot.games.length}</span> : null}
    </button>
  );
}

/** Short enough for a pin: "7 pm" today, then just "tmrw" or "tue" (the list has the full time) */
function shortWhen(iso: string) {
  const [day, ...rest] = formatStart(iso).split(' ');
  if (day === 'Today') return rest.join(' ').replace(':00', '').toLowerCase();
  return day === 'Tomorrow' ? 'tmrw' : day.toLowerCase();
}
