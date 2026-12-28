import { useState } from 'react';

import { alert } from '@/lib/alert';
import { formatStart } from '@/lib/game-time';
import { gameUrl, shareLink } from '@/lib/share';
import { friendlyError, supabase } from '@/lib/supabase';
import type { FeedGame } from '@/lib/types';

export const ETAS = [
  { label: 'I’m here', min: 0 },
  { label: '~5 min', min: 5 },
  { label: '~15 min', min: 15 },
  { label: '~30 min', min: 30 },
];

/** Join / leave / end / share, shared by the list card and the map card so they can't drift apart. */
export function useGameActions(g: FeedGame, onChanged: () => void) {
  const [busy, setBusy] = useState<string | null>(null);
  const [askEta, setAskEta] = useState(false);
  const [bump, setBump] = useState(0);

  async function run(key: string, fn: () => PromiseLike<{ data: unknown; error: unknown }>, success?: (d: { status?: string } | null) => string | null) {
    setBusy(key);
    const { data, error } = await fn();
    setBusy(null);
    if (error) return alert('Hmm', friendlyError(error));
    const msg = success?.(data as { status?: string } | null);
    if (msg) alert('You’re on the waitlist', msg);
    setBump((b) => b + 1);
    onChanged();
  }

  const join = (eta: number | null) => {
    setAskEta(false);
    return run('join', () => supabase.rpc('rsvp_join', eta === null ? { p_game_id: g.id } : { p_game_id: g.id, p_eta_minutes: eta }),
      (d) => (d?.status === 'waitlisted' ? 'This game’s full. You’ll get a notification if a spot opens.' : null));
  };
  // Live games ask "when will you get there?"; games that haven't started just need a yes
  const tapIn = () => { if (g.status === 'upcoming') join(null); else setAskEta(true); };
  const leave = () => run('leave', () => supabase.rpc('rsvp_cancel', { p_game_id: g.id }));
  const end = () => alert(g.status === 'upcoming' ? 'Cancel this game?' : 'End this game?', 'It comes off the map for everyone.', [
    { text: 'Keep it', style: 'cancel' },
    { text: g.status === 'upcoming' ? 'Cancel game' : 'End game', style: 'destructive',
      onPress: () => { run('end', () => supabase.rpc('end_game', { p_game_id: g.id })); } },
  ]);
  const share = async () => {
    const when = g.status === 'upcoming' ? formatStart(g.game_start_time) : 'right now';
    const need = g.spots_open > 0 ? `need ${g.spots_open}` : 'full';
    const r = await shareLink({
      title: `${g.sport} at ${g.location_name}`,
      text: `${g.sport} at ${g.location_name}, ${when} — ${need}. Tap to join:`,
      url: gameUrl(g.id),
    });
    if (r === 'copied') alert('Link copied', 'Paste it in any chat.');
    if (r === 'failed') alert('Couldn’t share', gameUrl(g.id));
  };

  return { busy, askEta, setAskEta, bump, join, tapIn, leave, end, share };
}
