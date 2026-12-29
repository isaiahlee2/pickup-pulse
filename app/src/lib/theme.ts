/** Gray and white with one lime. Lime means "this is on" or "tap this": keep it rare so games stand out. */
export const C = {
  bg: '#F0F1F3',
  card: '#FFFFFF',
  cardAlt: '#F7F8F9',
  soft: '#E6E8EC',
  line: '#DCDFE4',
  map: '#C6CAD2',      // the ground on the map; darker than the app so white pins stand out
  bar: '#D8DBE0',      // bottom tab bar
  barOn: '#C0C5CD',    // the tab you're on
  ink: '#1C1D21',
  text: '#1C1D21',
  textDim: '#4A4D55',
  textMuted: '#5D616B',
  placeholder: '#6A6E78',
  disabled: '#E1E3E7',
  accent: '#D3EE6E',
  you: '#2F6FDE',
  rose: '#F8E1DC',
  greenText: '#2E6A1F',
  dangerText: '#B3261E',
  warnText: '#8A4B00',
} as const;

/** Soft lift for things floating over the map */
export const lift = { boxShadow: '0px 1px 5px rgba(28,29,33,0.14)' };
export const BORDER = 1.5;

/** Height of the bottom tab bar, not counting the phone's own safe area */
export const TAB_H = 62;

export const SPORTS = ['Basketball', 'Soccer', 'Volleyball', 'Pickleball', 'Football', 'Tennis', 'Ultimate', 'Softball'] as const;
/** "Basketball" is a mouthful on a sticker */
export const sportWord = (sport: string) => (sport === 'Basketball' ? 'Hoops' : sport);
export const isListedSport = (sport: string) => (SPORTS as readonly string[]).includes(sport);
export const SKILL_LEVELS = ['Any', 'Casual', 'Intermediate', 'Competitive'] as const;
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
