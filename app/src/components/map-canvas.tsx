import type { Coords } from '@/hooks/use-location';
import type { Spot } from '@/lib/spots';

export type MapCanvasProps = {
  spots: Spot[]; now: number; me: Coords | null; center: Coords; zoom: number; selected: string | null;
  /** How much of each edge is covered by other things, so "centered" means centered in what you can see */
  pad: { top: number; bottom: number; left: number };
  /** Change this number to glide back to `center` */
  recenter: number;
  onSelect: (key: string | null) => void; onFail: () => void;
};

/** The phone-app build has no map yet, so it shows only the list. The browser build uses map-canvas.web.tsx. */
export const MAP_AVAILABLE = false;
export function MapCanvas(_: MapCanvasProps) { return null; }
