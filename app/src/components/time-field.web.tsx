import type { CSSProperties } from 'react';

import { C } from '@/lib/theme';
import { FONT } from './text';

const pad = (n: number) => String(n).padStart(2, '0');

/** Browser version: the phone's own time picker (the iPhone wheel), and typeable on a laptop. */
export function TimeField({ minuteOfDay, onChange, invalid }: {
  minuteOfDay: number; onChange: (m: number) => void; invalid?: boolean;
}) {
  const value = `${pad(Math.floor(minuteOfDay / 60))}:${pad(minuteOfDay % 60)}`;
  const style: CSSProperties = {
    width: '100%', boxSizing: 'border-box', background: invalid ? C.rose : C.card, color: C.ink, border: `1.5px solid ${C.ink}`, borderRadius: 14,
    padding: '10px 14px', fontSize: 22, fontWeight: 800, fontFamily: FONT, colorScheme: 'light', minHeight: 54, margin: 0, WebkitAppearance: 'none',
  };
  return (
    <input type="time" aria-label="Game time" value={value} step={300} style={style}
      onChange={(e) => {
        const [h, m] = e.target.value.split(':').map(Number);
        if (Number.isFinite(h) && Number.isFinite(m)) onChange(h * 60 + m);
      }} />
  );
}
