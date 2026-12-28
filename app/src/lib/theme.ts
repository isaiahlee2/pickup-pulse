/** Sticker Pop: thick black outlines, hard shadows, one lime accent, pastel sports. */
export const C = {
  bg: '#E6E1FF',
  card: '#FFFFFF',
  cardAlt: '#F5F2FF',
  ink: '#111111',
  text: '#111111',
  textDim: '#3B3B3B',
  textMuted: '#55505F',
  placeholder: '#6B6577',
  disabled: '#D9D4EA',
  accent: '#C6F432',
  pink: '#FF5FA2',
  orange: '#FFB86B',
  yellow: '#FFE76B',
  blue: '#9FD8FF',
  mint: '#B9F5C9',
  rose: '#FFC9C2',
  greenText: '#136B32',
  dangerText: '#B3261E',
  warnText: '#A33A00',
} as const;

/** The hard offset shadow that makes things look like stickers */
export const pop = (n: number) => ({ boxShadow: `${n}px ${n}px 0px ${C.ink}` });

/** Room the floating tab bar needs at the bottom of a scrolling screen */
export const TAB_SPACE = 108;

export const SPORTS = ['Basketball', 'Soccer', 'Volleyball', 'Pickleball', 'Football', 'Tennis', 'Ultimate', 'Softball'] as const;
const SPORT_COLORS: Record<string, string> = {
  Basketball: C.orange, Soccer: C.mint, Volleyball: C.yellow, Pickleball: C.blue,
  Football: '#E8B48F', Tennis: '#DDF58A', Ultimate: '#FFB3D4', Softball: C.rose,
};
/** Anything typed into "Other" (Spikeball, hockey, …) gets lilac */
export const sportColor = (sport: string) => SPORT_COLORS[sport] ?? '#CFC6FF';
/** "Basketball" is a mouthful on a sticker */
export const sportWord = (sport: string) => (sport === 'Basketball' ? 'Hoops' : sport);
export const isListedSport = (sport: string) => (SPORTS as readonly string[]).includes(sport);
export const SKILL_LEVELS = ['Any', 'Casual', 'Intermediate', 'Competitive'] as const;
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Fallback when location permission is denied: OSU campus */
export const OSU = { lat: 44.5638, lng: -123.2794 };
