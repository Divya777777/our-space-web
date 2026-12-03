import { useEffect, useState } from 'react';
import { NotifyPrompt } from '../components/NotifyPrompt';
import type { Room } from '../lib/model';
import { lastVisitOf, useRoomsByVisit } from '../lib/recentRooms';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMoments } from '../lib/moments';
import { MomentCapture, MomentViewer, MomentsFaces, MomentsPile } from '../components/Moments';
import { useSpace } from '../lib/space';
import { Avatar, Button, Notice, Skeleton, firstName } from '../components/ui';
import { CreateRoomSheet, JoinRoomSheet } from '../components/RoomBits';
import { CoverArt, roomVideos } from '../components/CoverArt';
import { Ambient } from '../components/Ambient';
import { Plans } from '../components/Planner';
import { Icon } from '../components/Icon';
import { Checklist, FirstRun } from '../components/GettingStarted';

const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

export default function Home() {
  const space = useSpace();
  const nav = useNavigate();
  const [sheet, setSheet] = useState<'create' | 'join' | null>(null);
  const fresh = space.synced && space.rooms.length === 0;
  // Big card: the room you opened last in this browser. A tap on a room circle below shows that room here instead.
  const ordered = useRoomsByVisit(space.rooms);
  const [picked, setPicked] = useState<string | null>(null);
  const live = ordered.find(r => r.code === picked) || ordered[0];
  const lead = !!live && live.code === ordered[0]?.code && lastVisitOf(live.code) > 0;
  const waiting = space.rooms.filter(r => r.hostId === space.user.id && r.requests.length > 0);
  const others = live ? live.members.filter(m => m.id !== space.user.id) : [];
  // Moments: faces row under the greeting, the pile in the corner, the viewer and the snap camera.
  const moments = useMoments();
  const [params, setParams] = useSearchParams();
  const [viewing, setViewing] = useState<string | null>(null);
  const [snapping, setSnapping] = useState(false);
  // A notification ("Riya shared a moment") opens /?moment=<id>.
  const wanted = params.get('moment');
  useEffect(() => {
    if (!wanted || !moments.loaded) return;
    if (moments.list.some(m => m.id === wanted)) setViewing(wanted);
    setParams(p => { p.delete('moment'); return p; }, { replace: true });
  }, [wanted, moments.loaded, moments.list, setParams]);
  return <div className="page page-ambient">
    {/* The featured room's videos glow softly behind Home, changing as you pick another room. */}
    {live && <Ambient ids={roomVideos(live, space.playlists)} />}
    {!fresh && <div style={{ marginBottom: 18 }}><NotifyPrompt /></div>}
    {!fresh && <div className="row between wrap gap-16">
      <div className="col gap-4"><p className="muted">{greeting()}, {firstName(space.user.name)}</p><h1 className="display" style={{ fontSize: 40 }}>Where to <b>tonight?</b></h1></div>
      {!fresh && <div className="row gap-8"><Button variant="secondary" icon="camera" onClick={() => setSnapping(true)}>Share a moment</Button><Button variant="secondary" icon="enter" onClick={() => setSheet('join')}>Join with code</Button><Button icon="plus" onClick={() => setSheet('create')}>Create a den</Button></div>}
    </div>}
    {space.waking && <div style={{ marginTop: 20 }}><Notice icon="moon">Waking up the server… this can take up to 30 seconds after a quiet spell.</Notice></div>}
    {space.error && !space.waking && space.rooms.length === 0 && <div style={{ marginTop: 20 }}><Notice tone="error">{space.error} <button className="lav" onClick={() => void space.refresh()}>Try again</button></Notice></div>}
    {waiting.map(r => <Link key={r.code} to={`/room/${r.code}?tab=people`} className="glass panel row" style={{ marginTop: 18, padding: '12px 16px', color: 'var(--text)' }}>
      <div className="stack">{r.requests.slice(0, 3).map(p => <Avatar key={p.id} id={p.id} name={p.name} size={32} />)}</div>
      <span className="grow">{r.requests.length === 1 ? `${firstName(r.requests[0].name)} wants to join ${r.name}` : `${r.requests.length} people want to join ${r.name}`}</span>
      <span className="lav small" style={{ fontWeight: 600 }}>Review</span>
    </Link>)}

    <div style={{ marginTop: fresh ? 8 : 28 }}>
      {!space.synced ? <Skeleton h={400} r={34} />
        : live ? <div key={live.code} className="featured featured-swap">
          <div className="featured-bg"><CoverArt name={live.name} videos={roomVideos(live, space.playlists)} /></div>
          <div className="featured-body">
            {live.playback?.playing ? <span className="chip-live" style={{ alignSelf: 'flex-start' }}><span className="eq"><i /><i /><i /></span>Playing now</span> : <span className="small muted">{lead ? 'Pick up where you left off' : 'Your den'}</span>}
            <h2 className="featured-title">{live.name}</h2>
            <p className="muted">{others.length ? `With ${others.slice(0, 3).map(o => firstName(o.name)).join(', ')}${others.length > 3 ? ` and ${others.length - 3} more` : ''}` : 'Only you so far — invite your person from inside.'}</p>
            <div className="row gap-16"><Link to={`/room/${live.code}`} className="btn primary"><Icon name="play" size={16} />{live.playback?.playing ? 'Jump back in' : 'Enter den'}</Link><span className="room-code">{live.code}</span></div>
          </div>
          <div className="featured-side"><div className="stack">{live.members.slice(0, 5).map(m => <Avatar key={m.id} id={m.id} name={m.name} size={38} />)}</div></div>
        </div>
          : <FirstRun onCreate={() => setSheet('create')} onJoin={() => setSheet('join')} />}
    </div>

    {space.synced && live && ordered.length > 1 && <>
      <div className="section-head"><h2 className="h2">Your other dens</h2><Link to="/rooms" className="small">See all</Link></div>
      <RoomCircles rooms={ordered.filter(r => r.code !== live.code)} playlists={space.playlists} onPick={setPicked} />
    </>}

    {/* Moments come after your rooms. */}
    {!fresh && space.rooms.length > 0 && <div style={{ marginTop: 22 }}><MomentsFaces moments={moments} onOpen={setViewing} onSnap={() => setSnapping(true)} /></div>}

    {live && <div style={{ marginTop: 22 }}><Checklist onInvite={() => nav(`/room/${live.code}?tab=people`)} onPlay={() => nav(`/room/${live.code}`)} /></div>}

    {space.rooms.length > 0 && <>
      <div className="section-head"><h2 className="h2">Coming up</h2></div>
      <Plans />
    </>}
    <MomentsPile moments={moments} onOpen={setViewing} />
    {viewing && <MomentViewer moments={moments} startId={viewing} onClose={() => setViewing(null)} onSnapBack={() => setSnapping(true)} />}
    {snapping && <MomentCapture moments={moments} onClose={() => setSnapping(false)} />}
    {sheet === 'create' && <CreateRoomSheet onClose={() => setSheet(null)} />}
    {sheet === 'join' && <JoinRoomSheet onClose={() => setSheet(null)} />}
  </div>;
}

/** Every other room as a small circle, most recently visited first. A click shows it in the big card above. */
function RoomCircles({ rooms, playlists, onPick }: { rooms: Room[]; playlists: Parameters<typeof roomVideos>[1]; onPick: (code: string) => void }) {
  return <div className="room-circles" role="list">
    {rooms.map(r => <button key={r.code} role="listitem" className={`room-circle ${r.playback?.playing ? 'live' : ''}`} aria-label={`Show ${r.name}`} title={r.name} onClick={() => { onPick(r.code); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
      <span className="room-circle-art"><CoverArt name={r.name} videos={roomVideos(r, playlists)} /></span>
      {r.requests.length > 0 && <span className="room-circle-badge">{r.requests.length}</span>}
      <span className="room-circle-name ellipsis">{r.name}</span>
    </button>)}
  </div>;
}
