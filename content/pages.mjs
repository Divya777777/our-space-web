// Public guide pages for search engines and AI answer engines (ChatGPT, Perplexity, Google AI Overviews, Copilot).
// Built into plain HTML at deploy by scripts/pages.mjs (no JavaScript needed to read them), added to sitemap.xml,
// llms.txt and llms-full.txt. Each page opens with a short direct answer (what answer engines quote), then detail.
// Keep facts in line with the front page (src/pages/Landing.tsx). When the phone apps launch, change APPS below.

export const SITE_NAME = 'Denzyy';
export const UPDATED = '2026-12-06';
/** One line about where Denzyy runs. Update when the store listings are live. */
export const APPS = 'Denzyy works in your browser today on any computer or phone; the Android and iPhone apps are coming soon.';
/** Your public profiles (Instagram, YouTube, X, LinkedIn…). Add full URLs here: they tell search engines these accounts are Denzyy. */
export const SOCIAL = [];
export const ONE_LINER = 'Denzyy is a free, private space for couples, long-distance partners, family and friends to watch YouTube, Netflix, Prime Video, JioHotstar and more together in sync, listen to Apple Music together, video call, chat with end-to-end encryption, share moments, play games and keep shared goals and plans, from anywhere.';

// ---- Facts used across every page (keep in line with the app)
export const COMPUTER_SERVICES = ['Netflix', 'Prime Video', 'JioHotstar', 'Apple TV+', 'Disney+', 'HBO Max', 'Crunchyroll', 'Sony LIV', 'ZEE5'];
export const PHONE_SERVICES = ['Prime Video', 'JioHotstar', 'Apple TV+', 'Disney+', 'HBO Max', 'Sony LIV', 'ZEE5'];
const SERVICES = COMPUTER_SERVICES.join(', ').replace(/, ([^,]*)$/, ' and $1');
const PHONE_LIST = PHONE_SERVICES.join(', ').replace(/, ([^,]*)$/, ' and $1');
export const PLATFORMS = `YouTube and Apple Music on every device; ${SERVICES} on a computer with the free Denzyy browser extension; and, in the Denzyy phone app, ${PHONE_LIST} right on your phone (Netflix and Crunchyroll need a computer).`;
/** Everything Denzyy does, grouped. Used by the Features page, llms.txt and the FAQ. */
export const FEATURES = [
  ['Private dens', ['Invite-only rooms (“dens”) for two or for a group, joined with an invite link', 'You approve who comes in; remove or block anyone at any time', '8 den themes: Midnight, Aurora, Golden hour, Sakura, Deep sea, Fireflies, Spellbound and Kira Kira']],
  ['Watch together in sync', ['YouTube: search or paste a link, play for everyone, Up next queue anyone can add to and reorder, shared volume', `Streaming services: ${SERVICES}, each person on their own account`, 'Personal and shared den playlists for videos and songs', 'Floating window (picture in picture) that keeps playing while you do other things, plus full screen', 'If a YouTube ad plays for one person, the den waits for them']],
  ['Listen together', ['Apple Music in sync: shared queue and playlists, each person on their own subscription', 'Keep talking on a call while the music plays']],
  ['Voice and video calls', ['One-to-one or the whole den, with faces floating over the video', 'Join a call that’s already going', 'Phone-style ringing on the lock screen (iPhone and Android app)', 'Choose a ringtone, or use your own sound from your files']],
  ['End-to-end encrypted chat', ['Messages, photos and files up to 16 MB, voice messages, GIFs, animated stickers and emoji', 'Reply (double-tap or swipe), react (long-press), edit, delete for everyone, star messages', 'Sent, delivered and seen ticks', 'Private messages to one person inside a group den', 'History on your own devices, backup to a folder you choose, copy chats to a computer with a QR code']],
  ['Moments', ['Share a square photo of what you’re doing, seen by the dens you pick for 24 hours', 'Dual camera (what’s in front of you, with you in the corner), filters, captions, mood and “watching now” stickers', 'Reactions and comments; end-to-end encrypted', 'Home-screen widget shows your people’s latest moments']],
  ['Games', ['Scribble: draw and guess on the same canvas', 'Truth or Dare with sweet, fun and spicy decks', 'How well do you know me', 'Monthly scores, and game invites that pop up during a call']],
  ['Goals together', ['Shared goals with daily progress, cheers and streaks', 'Steps counted automatically from Apple Health or Health Connect, only if you allow it', 'Monthly records, reminders and home-screen widgets']],
  ['Plans', ['Movie dates, study dates and playdates', 'A reminder one hour before']],
  ['You', ['Profile picture (or your initial)', 'Notifications for calls, messages and join requests, on phones and on the web', 'Works on the web today; Android and iPhone apps coming soon']],
];

const SERVICE_NOTES = {
  'Prime Video': 'movies, Amazon Originals and live sports where available',
  'JioHotstar': 'cricket, IPL, Indian TV shows and movies',
  'Apple TV+': 'Apple Originals series and films',
  'Disney+': 'Disney, Pixar, Marvel and Star Wars',
  'HBO Max': 'HBO series and Warner Bros. films',
  'Crunchyroll': 'anime, including simulcasts',
  'Sony LIV': 'sports, Indian shows and movies',
  'ZEE5': 'Indian movies, shows and originals in many languages',
};
const slugOf = name => 'watch-' + name.toLowerCase().replace(/\+/g, '-plus').replace(/[^a-z0-9]+/g, '-').replace(/-+$/, '') + '-together';
/** One page per streaming service (Netflix has its own longer page above). */
function servicePage(name) {
  const phone = PHONE_SERVICES.includes(name);
  return {
    slug: slugOf(name),
    title: `How to Watch ${name} Together on a Video Call | Denzyy`,
    description: `Watch ${name} together in sync with your partner or friends while you video call. Free; each person uses their own ${name} account.${phone ? ' Works on phones too.' : ''}`,
    h1: `How to watch ${name} together`,
    answer: `Open a den on Denzyy, start a call and pick ${name}. Everyone watches the same title on their own ${name} account while play, pause and seeking stay in sync, and you see and hear each other. ${phone ? `It works on a computer with the free Denzyy extension, and right on your phone in the Denzyy app.` : `It works on a computer with the free Denzyy browser extension.`}`,
    steps: { name: `Watch ${name} together with Denzyy`, items: [
      ['Create a den', 'Sign in at denzyy.com and create a den, then send the invite link to your person.'],
      ['Start a call', 'Voice or video, with your faces floating over the show.'],
      [phone ? 'Pick your device' : 'Add the extension once', phone ? `On a computer, add the free Denzyy extension once. On a phone, open the Denzyy app; ${name} plays inside it.` : 'On a computer, add the free Denzyy extension for Chrome, Edge, Brave, Arc or Firefox.'],
      [`Open ${name} from the den`, `Choose ${name} in the den and pick what to watch, each on your own account.`],
      ['Watch in sync', 'Play, pause and seeking happen for everyone; anyone who falls behind is brought back in line.'],
    ] },
    sections: [
      { h: `Great for`, p: [`${name}: ${SERVICE_NOTES[name] || 'its shows and movies'}, watched side by side from anywhere.`] },
      { h: 'What you need', list: [`A ${name} account for each person`, phone ? 'A computer with Chrome, Edge, Brave, Arc or Firefox, or the Denzyy phone app' : 'A computer with Chrome, Edge, Brave, Arc or Firefox', 'A free Denzyy account'] },
      { h: 'Also in your den', list: ['End-to-end encrypted chat, voice messages, GIFs and stickers', 'Games: Scribble, Truth or Dare, How well do you know me', 'YouTube, Apple Music and every other service in the same place', 'Plans with a reminder before your next movie night'] },
    ],
    faq: [
      [`Is it free to watch ${name} together on Denzyy?`, `Yes. Denzyy is free; each person needs their own ${name} subscription.`],
      [`Can we watch ${name} together on our phones?`, phone ? `Yes, in the Denzyy app for Android and iPhone: ${name} plays inside the app, in sync with the den.` : `Not yet. ${name} needs a computer with the Denzyy extension. YouTube, Apple Music, calls, chat and games work on phones.`],
      ['Does Denzyy stream or record the video?', `No. Each person streams from their own ${name} account; Denzyy only keeps play, pause and position in sync and never records anything.`],
    ],
    related: ['watch-netflix-together', 'watch-party-with-video-call', 'features'],
  };
}

export const PAGES = [
  {
    slug: 'watch-netflix-together',
    title: 'How to Watch Netflix Together on a Video Call | Denzyy',
    description: 'Watch Netflix together in perfect sync while you see and hear each other. Free, each person uses their own Netflix account. Step-by-step guide.',
    h1: 'How to watch Netflix together on a video call',
    answer: `Open a den on Denzyy, start a call, add the Denzyy browser extension once, then open Netflix from the den. Play, pause and seeking stay in sync for everyone while you see and hear each other. Each person watches on their own Netflix account; Denzyy never shares or streams the video itself.`,
    steps: { name: 'Watch Netflix together with Denzyy', items: [
      ['Create a den', 'Go to denzyy.com, sign in with Google and create a den (a private room). Send the invite link to your person.'],
      ['Start a call', 'Tap the call button in the den. Your faces float over the video so you can react together.'],
      ['Add the extension once', 'On a computer, add the free Denzyy extension for Chrome, Edge, Brave, Arc or Firefox. It only works on the streaming sites and on Denzyy.'],
      ['Open Netflix from the den', 'Pick Netflix in the den and choose what to watch. Everyone in the call opens the same title on their own account.'],
      ['Watch in sync', 'When anyone plays, pauses or skips, it happens for everyone. If someone falls behind, Denzyy brings them back in line.'],
    ] },
    sections: [
      { h: 'What you need', list: ['A computer with Chrome, Edge, Brave, Arc or Firefox for each person', 'A Netflix account for each person (Netflix doesn’t allow sharing one stream)', 'A free Denzyy account', 'Headphones help, so the movie doesn’t echo into the call'] },
      { h: 'Which other services work', p: [PLATFORMS], links: COMPUTER_SERVICES.filter(n => n !== 'Netflix').map(n => [`How to watch ${n} together`, `/${slugOf(n)}/`]) },
      { h: 'Why use Denzyy instead of a screen share', p: ['Screen sharing sends a low-quality copy of the movie and is often blocked by streaming services. With Denzyy each person streams in full quality from their own account, and only play, pause and position are kept in sync. Your call, chat, games and plans stay in the same private den.'] },
    ],
    faq: [
      ['Is it free to watch Netflix together on Denzyy?', 'Yes. Denzyy, the extension, calls and chat are free. Each person needs their own Netflix subscription.'],
      ['Can we watch Netflix together on phones?', `Not yet: Netflix needs a computer with the extension. In the Denzyy phone app, ${PHONE_LIST} play right on your phone, and YouTube, Apple Music, calls, chat and games work everywhere.`],
      ['Does Denzyy see what we watch?', 'The extension only reads the player’s play, pause, position and title so the people on your call stay in sync. That goes directly between your browsers; Denzyy doesn’t store it.'],
      ['How many people can watch together?', 'Everyone you let into the den can join the call and watch along.'],
    ],
    related: ['watch-party-with-video-call', 'watch-youtube-together', 'long-distance-date-ideas'],
  },
  {
    slug: 'watch-youtube-together',
    title: 'Watch YouTube Together in Sync, on Any Device | Denzyy',
    description: 'Watch YouTube videos together in sync with a shared queue, playlists and a video call. Works on computers and phones, nothing to install. Free.',
    h1: 'How to watch YouTube together in sync',
    answer: `Create a den on Denzyy, invite your person, then search YouTube or paste a link and press play. The video plays for everyone at the same moment; play, pause and seeking are shared, and an Up next queue keeps it going. It works on computers and phones with nothing to install, and you can video call while you watch.`,
    steps: { name: 'Watch YouTube together with Denzyy', items: [
      ['Open denzyy.com', 'Sign in with Google and create a den.'],
      ['Invite your people', 'Share the den’s invite link. You approve who comes in.'],
      ['Search or paste a link', 'Type in the search box under the player, or paste a YouTube link. Tap play for everyone, or + to add it to Up next.'],
      ['Call while you watch', 'Start a voice or video call; faces float over the video.'],
    ] },
    sections: [
      { h: 'What you can do', list: ['Play, pause and seek together, in sync', 'Up next queue that anyone can add to and reorder', 'Personal and shared den playlists', 'Shared volume, and a floating window that keeps playing while you do other things', 'Voice or video call, and end-to-end encrypted chat beside the video'] },
      { h: 'Devices', p: [APPS + ' YouTube works on all of them.'] },
    ],
    faq: [
      ['Do we need a YouTube account?', 'No. Search and play work without signing in to YouTube.'],
      ['Does it work for long videos and live streams?', 'Yes. Everyone stays on the same second, and anyone who falls behind is brought back in line.'],
      ['Is there a limit on how many people can watch?', 'Everyone you approve into the den can watch together.'],
    ],
    related: ['watch-party-with-video-call', 'listen-to-apple-music-together', 'watch-netflix-together'],
  },
  {
    slug: 'listen-to-apple-music-together',
    title: 'Listen to Apple Music Together in Sync | Denzyy',
    description: 'Listen to Apple Music together with your partner or friends, in sync, with a shared queue and playlists. Each person uses their own subscription.',
    h1: 'How to listen to Apple Music together',
    answer: `In a Denzyy den, switch the search to Apple Music, pick a song and press play. Each person taps “Connect Apple Music” once and listens with their own Apple Music subscription, while Denzyy keeps everyone on the same song and second, with a shared Up next queue and playlists.`,
    steps: { name: 'Listen to Apple Music together with Denzyy', items: [
      ['Open your den', 'Sign in at denzyy.com and open a den with your person.'],
      ['Switch search to Apple Music', 'Under the player, choose Apple Music and search for a song or artist.'],
      ['Connect once', 'Each person taps Connect Apple Music and signs in with their own Apple ID.'],
      ['Listen along', 'Tap Listen along. Play, pause and skips are shared; the queue moves on by itself.'],
    ] },
    sections: [
      { h: 'Good to know', list: ['Everyone needs their own Apple Music subscription; Apple doesn’t allow sharing one', 'On the web, people without a subscription hear 30-second previews', 'Songs and YouTube videos can share the same Up next queue and playlists', 'Talk on a call while the music plays'] },
    ],
    faq: [
      ['Does Denzyy see my Apple ID or listening history?', 'No. Apple handles the sign-in and playback. Denzyy only keeps the song IDs you add to a den or playlist.'],
      ['Does it work with Spotify?', 'Not yet. Spotify only lets a handful of test users use its playback for apps like this, so Denzyy starts with Apple Music and YouTube.'],
    ],
    related: ['watch-youtube-together', 'long-distance-date-ideas', 'faq'],
  },
  {
    slug: 'watch-party-with-video-call',
    title: 'Watch Party With a Video Call, Free and Private | Denzyy',
    description: 'Host a watch party with a built-in video call. Watch YouTube, Netflix, Prime Video and more in sync while you see each other. Free and private.',
    h1: 'A watch party with a video call built in',
    answer: `Denzyy is a free watch party with a built-in voice and video call: everyone in your den watches the same video in sync while your faces float over it. It covers ${PLATFORMS}`,
    sections: [
      { h: 'How it works', list: ['Create a private den and invite people with a link; you approve who joins', 'Start a call: one-to-one or the whole den', 'Pick something on YouTube, or open a streaming service with the extension', 'Play, pause and seeking stay in sync for everyone'] },
      { h: 'More than a watch party', list: ['Listen to Apple Music together, in sync', 'End-to-end encrypted chat with photos, voice messages, GIFs and animated stickers', 'Games: Scribble, Truth or Dare and How well do you know me', 'Moments: share a photo of what you’re doing, gone after 24 hours', 'Shared goals with step counting, plans with reminders, and 8 den themes'] },
      { h: 'Devices', p: [APPS] },
    ],
    faq: [
      ['Do I need to install anything for a watch party?', `Not for YouTube, Apple Music, calls, chat or games. On a computer, the streaming services need the small Denzyy browser extension, added once. In the Denzyy phone app, ${PHONE_LIST} work without it.`],
      ['Is the call recorded?', 'No. Calls go directly between devices and are never recorded.'],
    ],
    related: ['watch-netflix-together', 'watch-youtube-together', 'long-distance-relationship-games'],
  },
  {
    slug: 'long-distance-relationship-games',
    title: 'Online Games for Long-Distance Couples | Denzyy',
    description: 'Fun online games for long-distance couples: drawing (Scribble), Truth or Dare from sweet to spicy, and How well do you know me. Free, on a video call.',
    h1: 'Online games for long-distance couples',
    answer: `Denzyy has three free games made for couples and close friends to play on a video call: Scribble (one draws, the other guesses), Truth or Dare with sweet, fun and spicy questions, and How well do you know me. Scores add up each month, so there’s always a rematch.`,
    sections: [
      { h: 'The games', list: ['Scribble: take turns drawing a word while the other guesses, live on the same canvas', 'Truth or Dare: pick sweet, fun or spicy and take turns', 'How well do you know me: answer questions about each other and see who knows who better', 'Monthly scores for every game', 'Game invites pop up during a call, so starting one takes a tap'] },
      { h: 'How to play', p: ['Open your den on Denzyy, start a call and open the Play tab. Invite your person to a game; it starts for both of you instantly.'] },
      { h: 'Why couples like them', p: ['They give a call something to do together besides talking, they work across any distance, and everything stays private in your den.'] },
    ],
    faq: [
      ['Are the games free?', 'Yes.'],
      ['Can more than two people play?', 'Yes. Everyone in the den can join.'],
    ],
    related: ['long-distance-date-ideas', 'watch-party-with-video-call', 'faq'],
  },
  {
    slug: 'long-distance-date-ideas',
    title: '15 Long-Distance Date Ideas to Do Online | Denzyy',
    description: 'Simple long-distance date night ideas: watch a movie in sync, cook the same recipe on a call, play games, listen to music together, and more.',
    h1: '15 long-distance date ideas you can do online',
    answer: `The easiest long-distance dates are things you’d do side by side, done in sync: watch the same movie, listen to the same songs, play a game, or cook the same recipe on a video call. Denzyy puts these in one private space so you can start in a minute.`,
    sections: [
      { h: 'Ideas', list: [
        'Movie night: watch the same film on Netflix or Prime Video in sync, on a call',
        'YouTube rabbit hole: take turns adding videos to a shared Up next queue',
        'Listening date: build a playlist together and listen along with Apple Music',
        'Cook the same recipe on a video call, then eat “together”',
        'Draw-and-guess with Scribble',
        'Truth or Dare, from sweet to spicy',
        'How well do you know me: the quiz that starts the best arguments',
        'Plan your next visit: add it to Plans with a reminder',
        'Start a shared goal: walk 8,000 steps a day and cheer each other on',
        'Share a Moment: a photo of your day, gone after 24 hours',
        'Study date: work side by side on a quiet call',
        'Watch a concert or live stream at the same time',
        'Read the same chapter and talk about it',
        'Rewatch the show you started together',
        'End the night with a voice note',
      ] },
      { h: 'Make it a habit', p: ['Put a recurring date in Plans so it’s on both calendars, with a reminder an hour before.'] },
    ],
    faq: [
      ['What’s the best free app for long-distance dates?', 'Denzyy brings watching together, calls, private chat, games, goals and plans into one free, invite-only space for the two of you.'],
    ],
    related: ['long-distance-relationship-games', 'watch-netflix-together', 'listen-to-apple-music-together'],
  },
  {
    slug: 'private-chat-for-couples',
    title: 'A Private, End-to-End Encrypted Chat for Couples | Denzyy',
    description: 'End-to-end encrypted chat for couples, family and close friends: photos, voice messages, stickers and seen ticks. History stays on your own devices.',
    h1: 'A private chat for just the two of you',
    answer: `Denzyy’s chat is end-to-end encrypted: messages, photos and voice notes are locked on your device and only your people can read them. Our server only passes along data it can’t read and deletes it once delivered, and your history stays on your own devices.`,
    sections: [
      { h: 'What you get', list: ['Messages, photos and files up to 16 MB, voice messages, GIFs, animated stickers and emoji', 'Sent, delivered and seen ticks', 'Reply (double-tap or swipe), react (long-press), edit, delete for everyone and star messages', 'Backup to a folder you choose, and copy chats to a computer with a QR code', 'Private messages to one person inside a group den', 'Profile pictures, and voice or video calls from the same chat'] },
      { h: 'Who can see your den', p: ['Only people you approve. Anyone new has to ask to join, and you can remove or block people at any time.'] },
    ],
    faq: [
      ['Can Denzyy read our messages?', 'No. Chat is end-to-end encrypted; the server only relays data it cannot read and deletes it after delivery (at most 7 days).'],
      ['Are there ads?', 'No. Denzyy doesn’t show ads or sell your data.'],
    ],
    related: ['watch-party-with-video-call', 'faq', 'long-distance-date-ideas'],
  },
  {
    slug: 'watch-movies-together-online',
    title: 'Watch Movies Together Online, Free and in Sync | Denzyy',
    description: 'How to watch movies together online with someone far away: Netflix, Prime Video, Disney+, YouTube and more play in sync for both of you, with a video call. Free.',
    h1: 'How to watch movies together online',
    answer: `Make a free den on Denzyy, send your person the link, pick a movie and press play: it plays for both of you at the same second, with your faces on a video call on top. It covers ${PLATFORMS}`,
    sections: [
      { h: 'Step by step', list: ['Open denzyy.com and create a den (it takes a few seconds)', 'Send the invite link to your person and approve them when they ask to join', 'Start a voice or video call from the den', 'Pick a movie: YouTube right inside Denzyy, or Netflix, Prime Video, Disney+ and the rest with the free browser extension', 'Press play. Pause, seeking and the next episode stay in sync for both of you'] },
      { h: 'What you need', p: ['Each of you watches on your own streaming account; Denzyy only keeps everyone at the same moment. Nothing to install for YouTube, calls or chat.', APPS] },
      { h: 'Make it a movie night', list: ['Share snacks on camera with your faces floating over the film', 'React in the encrypted chat without pausing', 'Plan the next one in Plans and get a reminder an hour before', 'Play Scribble or Truth or Dare while the credits roll'] },
    ],
    faq: [
      ['Is it free to watch movies together on Denzyy?', 'Yes. Denzyy is free; you only need your own subscription for paid services like Netflix or Prime Video.'],
      ['Does it work for long-distance couples?', 'That is exactly who it was made for: watch the same movie at the same second from different cities or countries, with a call on top.'],
      ['How many people can watch together?', 'As many as you invite to your den. Calls work one-to-one or with the whole den.'],
    ],
    related: ['long-distance-movie-night', 'watch-netflix-together', 'watch-party-with-video-call'],
  },
  {
    slug: 'watch-together-app',
    title: 'Watch Together App for Couples and Friends | Denzyy',
    description: 'Denzyy is a free watch-together app: movies, shows, YouTube and Apple Music in perfect sync, with a video call, private chat and games. Browser, Android and iPhone.',
    h1: 'A watch-together app for you and your people',
    answer: `Denzyy is a free watch-together app. Everyone in your private den watches the same thing at the same second, with a video call and an end-to-end encrypted chat beside it. It covers ${PLATFORMS}`,
    sections: [
      { h: 'What you can watch together', list: ['Movies and shows on Netflix, Prime Video, JioHotstar, Disney+, Apple TV+, HBO Max, Crunchyroll, Sony LIV and ZEE5', 'YouTube videos, playlists and live streams', 'Music on Apple Music, in sync'] },
      { h: 'Why people pick Denzyy', list: ['Private: only people you approve can join your den', 'The call is built in, so you see each other while you watch', 'Chats are end-to-end encrypted and stay on your own devices', 'Games, moments, shared goals and plans for the days you are not watching'] },
      { h: 'Where it works', p: [APPS] },
    ],
    faq: [
      ['What is the best app to watch together?', 'One that keeps the video in sync and lets you see each other. Denzyy does both, for free, and works with the services you already pay for.'],
      ['Is Denzyy the same as Denzy?', 'Yes. The name is spelled Denzyy, with two y’s.'],
    ],
    related: ['watch-movies-together-online', 'watch-youtube-together', 'features'],
  },
  {
    slug: 'long-distance-movie-night',
    title: 'Long-Distance Movie Night: Watch a Movie Together | Denzyy',
    description: 'Plan a long-distance movie night that feels like the same sofa: watch the same movie in sync on a video call, plus snack ideas, games and a reminder. Free.',
    h1: 'A long-distance movie night that feels like the same sofa',
    answer: 'With Denzyy you and your person watch the same movie at the same second from different cities, with your faces on a video call over it. Add the date to Plans and both of you get a reminder an hour before.',
    sections: [
      { h: 'Set it up in two minutes', list: ['Make a den and send your person the link', 'Add the movie night to Plans so you both get a reminder', 'At the time, start a call and press play', 'Everything stays in sync, even if one of you pauses for snacks'] },
      { h: 'Ideas to make it special', list: ['Order the same snack to both places', 'Pick the movie with a round of How well do you know me', 'Share a Moment of your setup before it starts', 'Change your den to the Midnight or Golden hour theme'] },
    ],
    faq: [
      ['What do we need for a long-distance movie night?', 'A phone or computer each, the Denzyy link, and your own account on the streaming service if the movie is on one.'],
      ['Can we watch on different devices?', 'Yes. One of you can be on a laptop and the other on a phone; it stays in sync either way.'],
    ],
    related: ['long-distance-date-ideas', 'watch-movies-together-online', 'long-distance-relationship-games'],
  },
  {
    slug: 'netflix-party-alternative',
    title: 'A Netflix Party Alternative With a Video Call | Denzyy',
    description: 'Looking for a Netflix Party (Teleparty) alternative? Denzyy keeps Netflix in sync and adds a built-in video call, encrypted chat and more services. Free.',
    h1: 'A Netflix Party alternative with the call built in',
    answer: `Denzyy keeps Netflix in sync for everyone in your den, like Netflix Party (now Teleparty), and adds a built-in voice and video call, an end-to-end encrypted chat and more services: ${COMPUTER_SERVICES.join(', ')} and YouTube.`,
    sections: [
      { h: 'What you get', list: ['Netflix and other services in sync, each person on their own account', 'Your faces on a video call over the movie', 'Private, invite-only dens instead of public links', 'YouTube and Apple Music together too, on phones as well'] },
      { h: 'How to switch', list: ['Add the free Denzyy browser extension (Chrome, Edge, Firefox, Safari)', 'Create a den and send the link', 'Open Netflix from the den and press play'] },
    ],
    faq: [
      ['Is Denzyy free like Netflix Party?', 'Yes. You only need your own Netflix account.'],
      ['Does it work on phones?', 'YouTube and Apple Music do, and in the phone app Prime Video, JioHotstar, Disney+ and others too. Netflix needs a computer.'],
    ],
    related: ['watch-netflix-together', 'watch-party-with-video-call', 'watch-movies-together-online'],
  },
  {
    slug: 'faq',
    title: 'Denzyy FAQ: Watching Together, Calls, Chat, Privacy',
    description: 'Answers about Denzyy: is it free, which streaming services work, phones, privacy, encrypted chat, Apple Music, games and how to invite people.',
    h1: 'Denzyy: questions and answers',
    answer: ONE_LINER,
    sections: [],
    faq: [
      ['What is Denzyy?', ONE_LINER],
      ['Is Denzyy free?', 'Yes. Watching, calls, chat and games are free. Extras for people who want more may come later, and we’ll always say clearly what’s free.'],
      ['Which streaming services and apps work?', `${PLATFORMS} Each of you watches on your own account; Denzyy only keeps play, pause and position in sync.`],
      ['Does it work on phones?', `${APPS} In the phone app, ${PHONE_LIST} play right on your phone; Netflix and Crunchyroll need a computer.`],
      ['Can we listen to music together?', 'Yes, with Apple Music: each person connects their own subscription and Denzyy keeps everyone on the same song and second.'],
      ['Where are our chats stored?', 'On your own devices. Messages are end-to-end encrypted and only pass through our server, unreadable, until they reach the other person; then they’re deleted from it.'],
      ['Who can see our den?', 'Only the people you approve. Anyone new has to ask to join, and you can remove or block people anytime.'],
      ['Do I need to install anything?', 'Not for YouTube, calls, chat or games. Only the streaming services need the small browser extension, added once.'],
      ['What games are there?', 'Scribble, Truth or Dare (sweet, fun or spicy) and How well do you know me, with monthly scores.'],
      ['Is Denzyy the same as Our Space?', 'Yes. Our Space is now called Denzyy, and getourspace.com moved to denzyy.com.'],
      ['Is it Denzyy or Denzy?', 'Denzyy, with two y’s (say “den-zee”). If you searched for Denzy or Denzi, it’s the same app for watching movies together online.'],
      ['What are Moments?', 'A square photo of what you’re doing right now (or a Dual photo with you in the corner), with filters, a caption and stickers, seen by the dens you pick for 24 hours. End-to-end encrypted, with a home-screen widget.'],
      ['Can we set shared goals?', 'Yes: shared goals with daily progress, cheers, streaks and monthly records. Step goals count automatically from Apple Health or Health Connect if you allow it.'],
      ['Can we plan dates?', 'Yes. Add movie dates, study dates or playdates to Plans and everyone gets a reminder an hour before.'],
      ['Can I change how our den looks?', 'Yes, pick one of 8 themes: Midnight, Aurora, Golden hour, Sakura, Deep sea, Fireflies, Spellbound or Kira Kira.'],
      ['Do calls ring like a normal phone call?', 'In the phone app, yes: calls ring on the lock screen like a regular call, with a ringtone you choose or your own sound.'],
      ['How do I delete my account?', 'In the app: You → Delete account. It’s deleted immediately. You can also ask at denzyy.com/delete-account/.'],
    ],
    related: ['watch-netflix-together', 'watch-youtube-together', 'private-chat-for-couples'],
  },
  {
    slug: 'features',
    title: 'Denzyy Features: Watch, Listen, Call, Chat, Play | Denzyy',
    description: 'Everything in Denzyy: watch YouTube, Netflix, Prime Video, JioHotstar and more in sync, Apple Music, calls, encrypted chat, moments, games, goals and plans.',
    h1: 'Everything you can do in Denzyy',
    answer: ONE_LINER,
    sections: [{ h: 'Where it works', p: [PLATFORMS, APPS] }, ...FEATURES.map(([h, list]) => ({ h, list }))],
    faq: [['Is all of this free?', 'Yes. Watching, listening, calls, chat, moments, games, goals and plans are free.']],
    related: ['watch-party-with-video-call', 'faq', 'guides'],
  },
  ...COMPUTER_SERVICES.filter(n => n !== 'Netflix').map(servicePage),
];
