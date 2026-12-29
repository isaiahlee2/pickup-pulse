import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import { C } from '@/lib/theme';

const UI = {
  bell: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.9 1.9 0 0 0 3.4 0'],
  map: ['M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z', 'M9 4v13.5M15 6.5V20'],
  list: ['M8 6h12M8 12h12M8 18h12', 'M4 6h.01M4 12h.01M4 18h.01'],
  plus: ['M12 5v14M5 12h14'],
  minus: ['M5 12h14'],
  directions: ['M3 11l18-8-8 18-2-8z'],
  share: ['M12 3v13M7 8l5-5 5 5', 'M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  x: ['M6 6l12 12M18 6L6 18'],
  left: ['M15 5l-7 7 7 7'],
  right: ['M9 5l7 7-7 7'],
  down: ['M6 9l6 6 6-6'],
  chat: ['M4 5h16v11H10l-4.5 4V16H4z'],
  pin: ['M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z', 'M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'],
  filter: ['M4 6h16M7 12h10M10 18h4'],
  alert: ['M12 4L2.8 20h18.4z', 'M12 10v4.5M12 17.4h.01'],
  mail: ['M3 6h18v12H3z', 'M3 7l9 7 9-7'],
  camera: ['M3 8h4l1.6-2.5h6.8L17 8h4v11.5H3z', 'M12 17a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2z'],
  shrug: ['M9.2 9a3 3 0 1 1 4.3 2.7c-1 .5-1.5 1.2-1.5 2.3', 'M12 17.6h.01'],
} as const;

export type IconName = keyof typeof UI | 'crew' | 'me' | 'post' | 'clock' | 'locate' | 'invite';

export function Icon({ name, size = 22, color = C.ink, width = 2.2 }: { name: IconName; size?: number; color?: string; width?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {name === 'crew' || name === 'invite' ? <Circle cx={9} cy={8} r={3.5} /> : null}
      {name === 'crew' ? <Path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.5 3.5 5.2" /> : null}
      {name === 'invite' ? <Path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M19 8v6M16 11h6" /> : null}
      {name === 'me' ? <><Circle cx={12} cy={8} r={4} /><Path d="M4 21c1-4.2 4-6.5 8-6.5s7 2.3 8 6.5" /></> : null}
      {name === 'post' ? <><Circle cx={12} cy={12} r={9} /><Path d="M12 8v8M8 12h8" /></> : null}
      {name === 'clock' ? <><Circle cx={12} cy={12} r={9} /><Path d="M12 7v5.5l3.5 2" /></> : null}
      {name === 'locate' ? <><Circle cx={12} cy={12} r={4} /><Path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></> : null}
      {name in UI ? UI[name as keyof typeof UI].map((d) => <Path key={d} d={d} />) : null}
    </Svg>
  );
}

const BALLS: Record<string, string> = {
  Basketball: 'M3 12h18M12 3v18M5.6 5.6c3 3 3 9.8 0 12.8M18.4 5.6c-3 3-3 9.8 0 12.8',
  Volleyball: 'M12 3c0 5 2 8 7 10M12 12c-4 2-6 5-6 8M12 12c4 1 8 0 9-3',
  Soccer: 'M12 7.5l3.8 2.8-1.5 4.4h-4.6l-1.5-4.4zM12 7.5V3M15.8 10.3l4.4-1.6M14.3 14.7l2.7 3.8M9.7 14.7L7 18.5M8.2 10.3L3.8 8.7',
  Tennis: 'M4.2 7.5c5 .3 9 4.4 8.9 13.3M19.8 16.5c-5-.3-9-4.4-8.9-13.3',
  Softball: 'M6.8 4.8c2.2 4.4 2.2 10 0 14.4M17.2 4.8c-2.2 4.4-2.2 10 0 14.4M7 9.5l2.6-.7M7 14.5l2.6.7M17 9.5l-2.6-.7M17 14.5l-2.6.7',
};

/** One outlined glyph per sport; anything unlisted gets a star */
export function SportIcon({ sport, size = 24, color = C.ink }: { sport: string; size?: number; color?: string }) {
  const ball = BALLS[sport];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {ball ? <><Circle cx={12} cy={12} r={9} /><Path d={ball} /></>
        : sport === 'Pickleball' ? <><Rect x={4} y={3} width={11} height={13} rx={5} /><Path d="M9.5 16v5" /><Circle cx={19} cy={17} r={2.2} /></>
        : sport === 'Football' ? <Path d="M4.4 19.6C2.9 11 9 3.4 19.6 4.4 20.9 14.6 13.5 21 4.4 19.6zM9 15l6-6M10.2 11.2l2.6 2.6M12 9.4l2.6 2.6" />
        : sport === 'Ultimate' ? <><Ellipse cx={12} cy={12} rx={9.5} ry={5.5} /><Ellipse cx={12} cy={10.8} rx={5.5} ry={2.4} /></>
        : <Path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9l-5.3 2.8 1.1-5.9L3.5 9.7l5.9-.8z" />}
    </Svg>
  );
}
