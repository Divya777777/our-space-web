// Public guide pages for search engines and AI answer engines (ChatGPT, Perplexity, Google AI Overviews, Copilot).
// Built into plain HTML at deploy by scripts/pages.mjs (no JavaScript needed to read them), added to sitemap.xml,
// llms.txt and llms-full.txt. Each page opens with a short direct answer (what answer engines quote), then detail.
// Keep facts in line with the front page (src/pages/Landing.tsx). When the phone apps launch, change APPS below.

export const SITE_NAME = 'Denzyy';
export const UPDATED = '2026-12-03';
/** One line about where Denzyy runs. Update when the store listings are live. */
export const APPS = 'Denzyy works in your browser today on any computer or phone; the Android and iPhone apps are coming soon.';
/** Your public profiles (Instagram, YouTube, X, LinkedIn…). Add full URLs here: they tell search engines these accounts are Denzyy. */
export const SOCIAL = [];
export const ONE_LINER = 'Denzyy is a free, private space for couples, long-distance partners, family and friends to watch YouTube, Netflix, Prime Video and more together in sync, video call, chat with end-to-end encryption, play games and keep shared goals, from anywhere.';

const SERVICES = 'Netflix, Prime Video, Apple TV+, JioHotstar, Disney+, HBO Max, Crunchyroll, Sony LIV and ZEE5';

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
      { h: 'Which other services work the same way', p: [`The same steps work for ${SERVICES}. YouTube works everywhere, including phones, with no extension.`] },
      { h: 'Why use Denzyy instead of a screen share', p: ['Screen sharing sends a low-quality copy of the movie and is often blocked by streaming services. With Denzyy each person streams in full quality from their own account, and only play, pause and position are kept in sync. Your call, chat, games and plans stay in the same private den.'] },
    ],
    faq: [
      ['Is it free to watch Netflix together on Denzyy?', 'Yes. Denzyy, the extension, calls and chat are free. Each person needs their own Netflix subscription.'],
      ['Can we watch Netflix together on phones?', 'Not yet. Netflix and the other streaming services need a computer with the extension. YouTube, calls, chat and games work on phones too.'],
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
    answer: `Denzyy is a free watch party with a built-in voice and video call: everyone in your den watches the same video in sync while your faces float over it. It works with YouTube on any device, and with ${SERVICES} on a computer through a small browser extension.`,
    sections: [
      { h: 'How it works', list: ['Create a private den and invite people with a link; you approve who joins', 'Start a call: one-to-one or the whole den', 'Pick something on YouTube, or open a streaming service with the extension', 'Play, pause and seeking stay in sync for everyone'] },
      { h: 'More than a watch party', list: ['End-to-end encrypted chat with photos, voice messages, GIFs and stickers', 'Games: Scribble, Truth or Dare and How well do you know me', 'Moments: share a photo of what you’re doing, gone after 24 hours', 'Shared goals with step counting, and plans with reminders'] },
      { h: 'Devices', p: [APPS] },
    ],
    faq: [
      ['Do I need to install anything for a watch party?', 'Not for YouTube, calls, chat or games. Only Netflix, Prime Video and the other streaming services need the small browser extension, added once.'],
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
      { h: 'The games', list: ['Scribble: take turns drawing a word while the other guesses, live on the same canvas', 'Truth or Dare: pick sweet, fun or spicy and take turns', 'How well do you know me: answer questions about each other and see who knows who better', 'Monthly scores for every game'] },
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
      { h: 'What you get', list: ['Messages, photos, files, voice messages, GIFs and stickers', 'Sent, delivered and seen ticks', 'Replies (double-tap a message) and reactions (long-press)', 'Backup to a folder you choose, and copy chats to a computer with a QR code', 'Private replies to one person inside a group den'] },
      { h: 'Who can see your den', p: ['Only people you approve. Anyone new has to ask to join, and you can remove or block people at any time.'] },
    ],
    faq: [
      ['Can Denzyy read our messages?', 'No. Chat is end-to-end encrypted; the server only relays data it cannot read and deletes it after delivery (at most 7 days).'],
      ['Are there ads?', 'No. Denzyy doesn’t show ads or sell your data.'],
    ],
    related: ['watch-party-with-video-call', 'faq', 'long-distance-date-ideas'],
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
      ['Which streaming services work?', `YouTube everywhere. On a computer: ${SERVICES}. Each of you watches on your own account; Denzyy only keeps play, pause and position in sync.`],
      ['Does it work on phones?', APPS + ' Netflix, Prime and the other streaming services need a computer for now.'],
      ['Can we listen to music together?', 'Yes, with Apple Music: each person connects their own subscription and Denzyy keeps everyone on the same song and second.'],
      ['Where are our chats stored?', 'On your own devices. Messages are end-to-end encrypted and only pass through our server, unreadable, until they reach the other person; then they’re deleted from it.'],
      ['Who can see our den?', 'Only the people you approve. Anyone new has to ask to join, and you can remove or block people anytime.'],
      ['Do I need to install anything?', 'Not for YouTube, calls, chat or games. Only the streaming services need the small browser extension, added once.'],
      ['What games are there?', 'Scribble, Truth or Dare (sweet, fun or spicy) and How well do you know me, with monthly scores.'],
      ['Is Denzyy the same as Our Space?', 'Yes. Our Space is now called Denzyy, and getourspace.com moved to denzyy.com.'],
      ['How do I delete my account?', 'In the app: You → Delete account. It’s deleted immediately. You can also ask at denzyy.com/delete-account/.'],
    ],
    related: ['watch-netflix-together', 'watch-youtube-together', 'private-chat-for-couples'],
  },
];
