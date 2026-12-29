import type { StyleSpecification } from 'maplibre-gl';

import { C } from './theme';

const ROAD = '#ECEEF1';
const EDGE = '#A1A8B3';
const WATER = '#8EABC2';
const width = (a: number, b: number, c: number) => ['interpolate', ['exponential', 1.6], ['zoom'], 12, a, 15, b, 18, c] as unknown as number;
const cls = (...names: string[]) => ['match', ['get', 'class'], names, true, false] as unknown as boolean;

/**
 * Real streets in soft gray, a few shades darker than the app. Shapes come from OpenStreetMap through
 * OpenFreeMap (free, no key). Kept quiet on purpose: no shops, no parking
 * lanes, no dark outlines, so the pins are what you notice.
 */
export const mapStyle: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': C.map } },
    { id: 'campus', type: 'fill', source: 'omt', 'source-layer': 'landuse', filter: cls('university', 'school', 'college'), paint: { 'fill-color': '#BCC1CA' } },
    { id: 'green', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: cls('grass', 'wood', 'wetland'), paint: { 'fill-color': ['match', ['get', 'class'], 'wood', '#A3B79C', '#B1C2AA'] as unknown as string } },
    { id: 'pitch', type: 'fill', source: 'omt', 'source-layer': 'landuse', filter: cls('pitch', 'playground', 'stadium', 'track'), paint: { 'fill-color': '#97AD8F', 'fill-outline-color': '#849B7B' } },
    { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': WATER } },
    { id: 'creek', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': WATER, 'line-width': width(1, 2.5, 6) } },
    { id: 'path', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 16, filter: cls('path'), paint: { 'line-color': EDGE, 'line-width': 1.5, 'line-dasharray': [2, 2] } },
    { id: 'building', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': '#BABFC8', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 14.6, 1] } },
    { id: 'building-edge', type: 'line', source: 'omt', 'source-layer': 'building', minzoom: 15.5, paint: { 'line-color': EDGE, 'line-width': 1, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 15.5, 0, 16.2, 1] } },
    { id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: cls('rail'), paint: { 'line-color': EDGE, 'line-width': 1.5, 'line-dasharray': [4, 2] } },
    { id: 'service', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 16, filter: cls('service'), paint: { 'line-color': ROAD, 'line-width': width(0, 2, 8) } },
    { id: 'minor-edge', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 13, filter: cls('minor'), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#B2B7C1', 'line-width': width(1, 7, 22) } },
    { id: 'main-edge', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: cls('motorway', 'trunk', 'primary', 'secondary', 'tertiary'), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': EDGE, 'line-width': width(3, 10.5, 30) } },
    { id: 'minor', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 12.5, filter: cls('minor'), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ROAD, 'line-width': width(1, 5, 19) } },
    { id: 'main', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: cls('motorway', 'trunk', 'primary', 'secondary', 'tertiary'), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ROAD, 'line-width': width(2, 9, 28) } },
    { id: 'main-name', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 13.5, filter: cls('primary', 'secondary', 'tertiary', 'trunk'), layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'symbol-spacing': 420 }, paint: { 'text-color': C.textDim, 'text-halo-color': ROAD, 'text-halo-width': 1.5 } },
    { id: 'minor-name', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 15.5, filter: cls('minor'), layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'symbol-spacing': 420 }, paint: { 'text-color': C.textMuted, 'text-halo-color': ROAD, 'text-halo-width': 1.5 } },
    { id: 'town', type: 'symbol', source: 'omt', 'source-layer': 'place', maxzoom: 13.5, filter: cls('city', 'town', 'village'), layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 14 }, paint: { 'text-color': C.ink, 'text-halo-color': ROAD, 'text-halo-width': 2 } },
  ],
};
