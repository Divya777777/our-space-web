export type Device = { id: string; key: string };
export type Person = { id: string; name: string; /** Profile picture token (see lib/avatars.ts); none = show the initial. */ photo?: string; key?: string; devices?: Device[] };
export type Message = { id: string; userId: string; name: string; text: string; at: number };
export type Playback = { videoId: string; playing: boolean; position: number; updatedAt: number; updatedBy: string; revision: number;
  /** The room is waiting while this person's browser shows a YouTube ad. */ hold?: { by: string; name: string } };
export type QueueItem = { id: string; videoId: string; title: string; source: 'manual' | 'playlist'; addedBy?: string;
  /** Apple Music songs ("am:<id>") carry their cover and artist. */ art?: string; artist?: string };
/** Message status per member: `d` newest chat message their app downloaded, `r` newest one they have seen. */
export type Receipts = Record<string, { d: number; r: number; /** Private chats (group rooms): read mark per person. */ p?: Record<string, number> }>;
/** A call going on in the room right now (who's in it), so people can join later. */
export type LiveCall = { id: string; video: boolean; title: string; people: { id: string; name: string }[] };
/** Live games on right now ("Kabir started Scribble · Join"). `players` = ids with the game open. */
export type LiveGames = { scribble: { id: string; by: string; byName: string; players: string[] } | null; td: { id: string; by: string; byName: string; players: string[] } | null };
export type Room = { /** Who has Denzyy open right now. */ online?: string[]; /** When offline members were last online (ms). */ lastSeen?: Record<string, number>; games?: LiveGames | null; call?: LiveCall | null; theme?: string; receipts?: Receipts; volume?: number; e2eCursor?: number; queue?: QueueItem[]; updateCursor?: number; playlistVersion?: number; goalsVersion?: number; code: string; name: string; hostId: string; members: Person[]; requests: Person[]; messages: Message[]; playback: Playback | null };
export type Track = { videoId: string; title: string; /** Apple Music songs only. */ art?: string; artist?: string; durationSeconds?: number };
export type Playlist = { id: string; name: string; scope: 'personal' | 'room'; ownerId: string; roomCode: string | null; tracks: Track[] };
export type Session = Person & { token: string };
export function youtubeId(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const id = host === 'youtu.be' ? url.pathname.slice(1) : ['youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host) ? (url.searchParams.get('v') || (/^\/(shorts|embed|live)\//.test(url.pathname) ? url.pathname.split('/')[2] : '')) : '';
    return /^[\w-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}
/** How far this computer's clock is from the server's (ms). A laptop clock that's 15 s off used to start songs 15 s in. */
let clockOffset = 0;
/** Server responses carry `serverNow`: turn their times into this computer's clock (once per response). */
export function localizeRoom<T extends { serverNow?: number; playback?: Playback | null }>(room: T): T {
  if (typeof room.serverNow !== 'number') return room;
  const measured = room.serverNow - Date.now();
  // Ignore small wobble from network delay; only real clock differences matter.
  if (Math.abs(measured - clockOffset) > 600) clockOffset = Math.abs(measured) < 600 ? 0 : measured;
  const { serverNow: _n, ...rest } = room; void _n;
  const out = rest as T;
  if (out.playback && clockOffset) out.playback = { ...out.playback, updatedAt: out.playback.updatedAt - clockOffset };
  return out;
}
export function positionNow(playback: Playback) {
  return playback.position + (playback.playing ? Math.max(0, Date.now() - playback.updatedAt) / 1000 : 0);
}
