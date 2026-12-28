import type { Coords } from '@/hooks/use-location';
import type { Spot, When } from '@/lib/spots';

export type MapCanvasProps = {
  spots: Spot[]; when: When; now: number; me: Coords | null; center: Coords; selected: string | null;
  /** Change this number to glide to `me` */
  recenter: number;
  onSelect: (key: string | null) => void; onFail: () => void;
};

/** The phone-app build has no map yet, so it always shows the list. The browser build uses map-canvas.web.tsx. */
export const MAP_AVAILABLE = false;
export function MapCanvas(_: MapCanvasProps) { return null; }
