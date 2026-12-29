import { supabase } from './supabase';

let n = 0;
/**
 * A live-updates channel with its own name every time. Supabase hands back the SAME channel when a name is
 * reused, and adding listeners to one that's already running crashes. Two screens can be open at once
 * (the map stays alive under a court page), so names must never repeat.
 */
export const liveChannel = (topic: string) => supabase.channel(`${topic}-${++n}`);
