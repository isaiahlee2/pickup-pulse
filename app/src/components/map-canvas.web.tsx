import type { Map as MapLibre, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { formatStart } from '@/lib/game-time';
import { mapStyle } from '@/lib/map-style';
import { inWindow, type Spot, type When } from '@/lib/spots';
import { C, sportColor } from '@/lib/theme';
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

const PADDING = { top: 120, bottom: 270, left: 24, right: 24 };

export function MapCanvas({ spots, when, now, me, center, selected, recenter, onSelect, onFail }: MapCanvasProps) {
  const box = useRef<HTMLDivElement>(null);
  const [ctx, setCtx] = useState<{ map: MapLibre; lib: Lib } | null>(null);
  const start = useRef(center);
  const cb = useRef({ onSelect, onFail });
  useEffect(() => { cb.current = { onSelect, onFail }; });

  useEffect(() => {
    let map: MapLibre | null = null;
    let gone = false;
    loadLib().then((lib) => {
      if (gone || !box.current) return;
      map = new lib.Map({
        container: box.current, style: mapStyle, center: [start.current.lng, start.current.lat], zoom: 14.7, minZoom: 10, maxZoom: 18.5,
        attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
      });
      map.touchZoomRotate.disableRotation();
      map.setPadding(PADDING);
      map.on('click', () => cb.current.onSelect(null));
      setCtx({ map, lib });
    }).catch(() => { if (!gone) cb.current.onFail(); });   // no WebGL, or the library didn't load
    return () => { gone = true; map?.remove(); };
  }, []);

  // First real location (or falling back to campus) moves the map once; after that it's the person's to drag
  useEffect(() => { ctx?.map.jumpTo({ center: [center.lng, center.lat] }); }, [ctx, center.lat, center.lng]);
  useEffect(() => {
    if (recenter && ctx && me) ctx.map.easeTo({ center: [me.lng, me.lat], zoom: 15, duration: 600 });
  }, [recenter]); // eslint-disable-line react-hooks/exhaustive-deps
  const target = spots.find((s) => s.key === selected);
  const tLat = target?.lat, tLng = target?.lng;
  useEffect(() => {
    if (ctx && tLat !== undefined && tLng !== undefined) ctx.map.easeTo({ center: [tLng, tLat], zoom: Math.max(ctx.map.getZoom(), 14.3), duration: 450 });
  }, [ctx, tLat, tLng]);

  return (
    <div style={{ position: 'absolute', inset: 0, background: '#E9E4FF', isolation: 'isolate' }}>
      <div ref={box} style={{ position: 'absolute', inset: 0 }} aria-label="Map of courts and games" role="region" />
      {ctx && me ? (
        <Pin ctx={ctx} lat={me.lat} lng={me.lng} z={1}>
          <div role="img" aria-label="You are here" style={{ width: 24, height: 24, boxSizing: 'border-box', borderRadius: 12, background: '#7CC8FF', border: `3px solid ${C.ink}`, boxShadow: '0 0 0 8px rgba(124,200,255,0.4)', pointerEvents: 'none' }} />
        </Pin>
      ) : null}
      {ctx ? spots.map((s) => (
        <Pin key={s.key} ctx={ctx} lat={s.lat} lng={s.lng} z={s.key === selected ? 5 : s.games.length ? 3 : 2}>
          <SpotPin spot={s} when={when} now={now} on={s.key === selected} onPress={() => onSelect(s.key)} />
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

function SpotPin({ spot, when, now, on, onPress }: { spot: Spot; when: When; now: number; on: boolean; onPress: () => void }) {
  const matching = spot.games.filter((g) => inWindow(g, when, now));
  const g = matching[0] ?? spot.games[0];
  const press = (e: { stopPropagation: () => void }) => { e.stopPropagation(); onPress(); };
  const reset = { padding: 0, margin: 0, font: 'inherit', cursor: 'pointer', background: 'none', border: 0, position: 'relative' } as const;

  // A court with nothing on: small and quiet, still tappable (44px target around a 26px dot)
  if (!g) {
    return (
      <button type="button" onClick={press} aria-label={`${spot.name}, no games right now`} style={{ ...reset, width: 44, height: 44, display: 'grid', placeItems: 'center' }}>
        <span style={{ width: 30, height: 30, boxSizing: 'border-box', borderRadius: 15, background: on ? C.accent : '#fff', border: `2px ${on ? 'solid' : 'dashed'} ${C.ink}`, display: 'grid', placeItems: 'center' }}>
          <SportIcon sport={spot.court?.sport_types[0] ?? 'Other'} size={16} />
        </span>
      </button>
    );
  }

  const live = g.status === 'live' || g.status === 'check';
  const faded = matching.length === 0;
  const size = live ? 58 : 48;
  const tag = live ? (g.spots_open > 0 ? `need ${g.spots_open}` : 'full') : shortWhen(g.game_start_time);
  return (
    <button type="button" onClick={press} style={{ ...reset, width: size, height: size, opacity: faded ? 0.45 : 1 }}
      aria-label={`${g.sport} at ${spot.name}, ${live ? 'happening now' : formatStart(g.game_start_time)}, ${g.spots_open > 0 ? `need ${g.spots_open}` : 'full'}${spot.games.length > 1 ? `, ${spot.games.length} games here` : ''}`}>
      <span style={{ position: 'absolute', inset: 0, boxSizing: 'border-box', borderRadius: size, background: sportColor(g.sport), border: `2.5px solid ${C.ink}`, display: 'grid', placeItems: 'center', boxShadow: on ? `0 0 0 5px ${C.accent}, 0 0 0 7px ${C.ink}` : `3px 3px 0 ${C.ink}` }}>
        <SportIcon sport={g.sport} size={live ? 30 : 25} />
      </span>
      <span style={{ position: 'absolute', left: '50%', bottom: -14, transform: 'translateX(-50%)', whiteSpace: 'nowrap', background: live && g.spots_open > 0 ? C.accent : '#fff', border: `2px solid ${C.ink}`, borderRadius: 99, padding: '0 8px', fontFamily: "'Bricolage Grotesque', system-ui, sans-serif", fontSize: 12, lineHeight: '18px', fontWeight: 800, color: C.ink }}>{tag}</span>
      {spot.games.length > 1 ? (
        <span style={{ position: 'absolute', right: -7, top: -5, minWidth: 20, height: 20, boxSizing: 'border-box', borderRadius: 10, background: C.pink, border: `2px solid ${C.ink}`, fontFamily: "'Bricolage Grotesque', system-ui, sans-serif", fontSize: 11, lineHeight: '16px', fontWeight: 800, color: C.ink, textAlign: 'center' }}>{spot.games.length}</span>
      ) : null}
    </button>
  );
}

/** Short enough for a sticker: "7 pm" today, then just "tmrw" or "tue" (the card has the full time) */
function shortWhen(iso: string) {
  const [day, ...rest] = formatStart(iso).split(' ');
  if (day === 'Today') return rest.join(' ').replace(':00', '').toLowerCase();
  return day === 'Tomorrow' ? 'tmrw' : day.toLowerCase();
}
