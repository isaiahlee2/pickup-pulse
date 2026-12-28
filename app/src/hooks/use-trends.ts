import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import type { Trend } from '@/lib/types';
import { useUserId } from './use-session';

/** "Usually busy" predictions, soonest day first. null while loading. */
export function useTrends(sport: string): Trend[] | null {
  const [trends, setTrends] = useState<Trend[] | null>(null);
  const uid = useUserId();
  useEffect(() => {
    if (!uid) return;
    supabase.rpc('get_trends', { p_sport: sport === 'All' || sport === 'Other' ? null : sport }).then(({ data }) => {
      const today = new Date().getDay();
      setTrends([...((data ?? []) as Trend[])].sort((a, b) => ((a.day_of_week - today + 7) % 7) - ((b.day_of_week - today + 7) % 7)));
    });
  }, [sport, uid]);
  return trends;
}
