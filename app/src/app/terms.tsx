import { LegalPage } from '@/components/legal-page';

export default function Terms() {
  return (
    <LegalPage title="Terms" intro="By using Pickup Pulse you agree to these. They’re short on purpose." sections={[
      { h: 'Who can use it', p: 'You need to be 18 or older, and the account needs to be yours.' },
      { h: 'You’re meeting real people', p: 'Games are posted by other players. We don’t run them, supervise them or background-check anyone. Meet in public, trust your gut, and leave if something feels off.' },
      { h: 'Playing is at your own risk', p: 'Sports can hurt you. You’re responsible for whether you’re fit to play, and for how you treat people and property. As far as the law allows, Pickup Pulse isn’t responsible for injuries, losses or disputes that come out of a game.' },
      { h: 'Don’t', list: [
        'Post fake games or check in to games you’re not at.',
        'Harass, threaten or discriminate against anyone.',
        'Use a profile photo that’s nude, hateful, or of someone else.',
        'Spam people, or use the app to sell things.',
        'Copy people’s information out of the app, or try to break it.',
      ] },
      { h: 'Courts and gyms', p: 'We list places so people can find each other. We don’t own them or speak for them. Follow their hours, fees and rules.' },
      { h: 'If something goes wrong', p: 'Report a game or a player from their page. We can remove posts and accounts that break these rules. In an emergency, call 911.' },
      { h: 'No promises', p: 'Pickup Pulse is free and comes as it is. Listings can be wrong, and the app can go down or change.' },
      { h: 'Who we are', p: 'Pickup Pulse is an independent project. It isn’t affiliated with Oregon State University or any park, gym or league.' },
    ]} />
  );
}
