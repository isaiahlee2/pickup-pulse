import { router } from 'expo-router';

import { alert } from './alert';
import { pushState } from './web-push';

const KEY = 'pp_alerts_offered';

/**
 * Right after someone joins is the one moment a notification is obviously useful, so that's when we ask. Once.
 * Waitlisted people always get told what happens next.
 */
export async function offerAlerts(joined: 'waitlisted' | 'upcoming' | 'live') {
  const state = await pushState().catch(() => 'unsupported' as const);
  // Only where it's one tap. On iPhone it takes a home screen install first, which is too much to ask here;
  // the steps stay in Me → Notifications for anyone who wants them.
  const canAsk = state === 'off';
  let asked = false;
  try { asked = window.localStorage.getItem(KEY) === '1'; } catch { /* private window */ }

  if (joined === 'waitlisted') {
    const msg = state === 'on' ? 'This game’s full. We’ll notify you if a spot opens.' : 'This game’s full. If a spot opens you move up automatically, and it shows in your Inbox.';
    if (!canAsk) return alert('You’re on the waitlist', msg);
    return alert('You’re on the waitlist', `${msg} Want a notification too?`, [{ text: 'No thanks', style: 'cancel' }, { text: 'Set it up', onPress: () => router.push('/alerts') }]);
  }
  if (joined !== 'upcoming' || asked || !canAsk) return;
  try { window.localStorage.setItem(KEY, '1'); } catch { /* ask again next time */ }
  alert('You’re in', 'Want a reminder 30 minutes before, or a heads up if it’s cancelled?', [{ text: 'No thanks', style: 'cancel' }, { text: 'Set it up', onPress: () => router.push('/alerts') }]);
}
