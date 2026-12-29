import { LegalPage } from '@/components/legal-page';

export default function Privacy() {
  return (
    <LegalPage title="Privacy" intro="Pickup Pulse helps people find pickup games. Here’s what it keeps, who can see it, and how to erase it. There are no ads and no trackers, and nothing is sold." sections={[
      { h: 'What we keep', list: [
        'Your name, username and the sports you pick.',
        'Your photo, if you add one. We shrink it first, which strips hidden details like where it was taken.',
        'Your email, only if you save your account with one. We use it for login codes and nothing else.',
        'Games you post or join, your crew, and messages you send.',
        'Where you were when you checked in to a game. We need it to confirm you were at the court.',
        'Your area for nearby alerts, if you set one.',
        'An address for each device you turn notifications on for, so we can reach it.',
        'Reports you send us.',
      ] },
      { h: 'Your location', p: 'While the app is open, your location is used to find games near you. It’s sent to our database to look those up, but it isn’t saved. It’s only saved when you check in or set your alert area, and other players never see either one.' },
      { h: 'What other players can see', list: [
        'Your photo, if you add one. Anyone with its direct link can open it too.',
        'Your name, username, sports, and how many games you’ve posted, joined and checked in to.',
        'That you’re in a game, and when you said you’d arrive.',
        'Your messages, only for the person you sent them to.',
      ] },
      { h: 'Companies that help run it', list: [
        'Supabase stores the data and runs logins.',
        'Netlify hosts the website.',
        'OpenFreeMap sends the map, so it sees which part of it you’re looking at.',
        'Apple, Google, Mozilla or Microsoft delivers your notifications, depending on your browser. The contents are encrypted on the way.',
        'An email service delivers login codes.',
      ] },
      { h: 'Erasing it', p: 'Go to Me, then Account, then Delete my account. Your profile, games, check-ins, crew, messages, photo and email are erased right away. Saved copies of your photo can take about an hour to clear.' },
      { h: 'Age', p: 'Pickup Pulse is for people 18 and older. We remove accounts that belong to anyone younger.' },
      { h: 'Changes', p: 'If this changes in a way that matters, we’ll say so in the app before it takes effect.' },
    ]} />
  );
}
