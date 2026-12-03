// Voice and video calls in the browser, using the same signalling as the phone app (call inbox + per-person
// signals, one RTCPeerConnection per other person, offers from the lower user ID, media state on a data channel).
import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { blockedNow, isBlockedId } from '../lib/safety';
import { AudioDeviceSheet, canPickSpeaker, loadAudioChoice, saveAudioChoice, useAudioDevices } from './AudioDevices';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { usePip, useWantPip } from '../lib/pip';
import { useSpace } from '../lib/space';
import { actionableSignals } from '../lib/callProtocol';
import { cameraBitrate, newUploadQuality, updateUploadQuality, uploadSample } from '../lib/callQuality';
import type { UploadQuality } from '../lib/callQuality';
import type { CallPeer, CallSignal } from '../lib/types';
import type { LiveCall } from '../lib/model';
import { Avatar, IconButton, firstName, useToast } from './ui';
import { Icon } from './Icon';
import { ShareScreenSheet } from './ShareScreenSheet';
import { fullscreenSupported, toggleFullscreen, useFullscreen } from '../lib/fullscreen';

type Phase = 'idle' | 'incoming' | 'outgoing' | 'connecting' | 'connected' | 'reconnecting';
type Candidate = RTCIceCandidateInit;
type Description = RTCSessionDescriptionInit;
type ActiveCall = { id: string; code: string; video: boolean; title: string; starter: CallPeer; members: CallPeer[]; offer?: Description; mine: boolean };
type Peer = { id: string; name: string; pc: RTCPeerConnection; stream: MediaStream | null; channel: RTCDataChannel | null; sender: RTCRtpSender | null; state: 'connecting' | 'connected' | 'reconnecting'; cameraOff: boolean; /** On hold (they took a normal phone call). */ held?: boolean; /** Showing their screen instead of their camera. */ screen: boolean; muted: boolean; out: { ready: boolean; queue: Candidate[]; timer?: ReturnType<typeof setTimeout> };
  /** 2 or more: this person's app can repair a dropped connection in place (it says so on the data channel). Older apps stay 0 and behave as before. */ caps: number;
  /** Was connected at least once. */ live: boolean; /** Their picture and sound are arriving badly right now. */ weak: boolean; /** How this link actually connected: 'relay' (through the TURN relay) or 'direct'. */ via?: 'relay' | 'direct';
  upload: UploadQuality;
  fix: { timer?: ReturnType<typeof setTimeout>; tries: number }; net: { lost: number; got: number; freezes: number; score: number; calm: number; target: number } };
type PeerView = { id: string; name: string; stream: MediaStream | null; cameraOff: boolean; muted: boolean; state: Peer['state']; weak: boolean; screen?: boolean; /** They took a normal phone call (phone app): on hold. */ held?: boolean };
/** Messages for features riding on the call (Netflix / Prime watch party): sent to everyone on the call over the
 * peer-to-peer data channel. Phones ignore what they don't know. */
export type PartyMessage = { w: 'party' } & Record<string, unknown>;
type PartyListener = (msg: PartyMessage, from: { id: string; name: string }) => void;
type Controls = { activeCode?: string; activeId?: string; liveWith: number; phase: Phase; start: (code: string, members: CallPeer[], video: boolean, title: string) => void; open: () => void;
  /** Join a call that's already going on in the room (it rang before you were here). */ join: (code: string, live: LiveCall) => void;
  /** Everyone's video while connected (you first), for the faces grid in games. */ faces: Face[]; cameraOff: boolean; toggleCamera: () => void; video: boolean;
  /** A game is open with the faces grid: the small floating call pill steps aside. */ setInGame: (on: boolean) => void;
  /** Send to everyone connected on the call; returns how many received it. */ sendParty: (msg: PartyMessage) => number; onParty: (fn: PartyListener) => () => void;
  /** Collapse the call into the room (or picture-in-picture), e.g. while watching on another site. */ minimize: () => void;
  /** Float the call above other apps now (call from a click). Safari / older Firefox: the other person's video. */ floatCall: () => Promise<boolean>; canFloat: boolean;
  /** For the room header: the call's own controls live there, so no pop-up covers the page. */ muted: boolean; toggleMute: () => void; hangup: () => void; status: string;
  /** The room page showing the call's controls in its header (then the floating pill hides). */ setDocked: (code: string | null) => void;
  /** Chat over the full-screen call: the room page that can show it says so (`setChatRoom`), the call shows a chat button. */
  layerOpen: boolean; chatOpen: boolean; setChatOpen: (open: boolean) => void; setChatRoom: (code: string | null) => void };
const partyListeners = new Set<PartyListener>();
export type Face = { id: string; name: string; stream: MediaStream | null; cameraOff: boolean; muted: boolean; self?: boolean };
const CallContext = createContext<Controls>({ layerOpen: false, chatOpen: false, setChatOpen: () => {}, setChatRoom: () => {}, faces: [], cameraOff: true, toggleCamera: () => {}, video: false, setInGame: () => {}, liveWith: 0, phase: 'idle', start: () => {}, join: () => {}, open: () => {}, sendParty: () => 0, onParty: () => () => {}, minimize: () => {}, floatCall: async () => false, canFloat: false, muted: false, toggleMute: () => {}, hangup: () => {}, status: '', setDocked: () => {} });
export const useCall = () => useContext(CallContext);
/** Microphone settings. `exact` when the person just picked it (fail loudly); `ideal` at call start (fall back quietly). */
function micConstraints(id: string, exact: boolean): MediaTrackConstraints {
  return { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(id ? { deviceId: exact ? { exact: id } : { ideal: id } } : {}) };
}
const VIDEO: MediaTrackConstraints = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 }, facingMode: 'user' };
/** What each person is sent, by how many others are on the call. Every other person is one more upload from this
 *  computer, so groups get a smaller picture each. One other person: the full picture, exactly as before
 *  ('balanced' keeps motion steady when the link wobbles; 'maintain-resolution' froze and jumped). */
const SEND = [
  { bitrate: 1_500_000, scale: 1, fps: 30 },   // two-person call: 720p
  { bitrate: 900_000, scale: 1.5, fps: 30 },   // 2 others: 480p each
  { bitrate: 600_000, scale: 2, fps: 24 },     // 3 others: 360p each
  { bitrate: 380_000, scale: 2.5, fps: 20 },   // 4 or more others
];
/** A shared screen: always full size. Text and slides ('detail') keep their sharpness and drop frames when tight;
 *  a video with its sound ('motion') keeps moving smoothly. */
const SCREEN = [2_500_000, 1_500_000, 1_000_000, 800_000];
type ShareKind = 'detail' | 'motion';
/** Your microphone and a shared screen's sound, mixed into the one voice track everyone already receives. */
type Mix = { ctx: AudioContext; out: MediaStreamTrack; mic: MediaStreamAudioSourceNode | null; dest: MediaStreamAudioDestinationNode };
/** Weak uplink (mobile data): send a smaller, steadier picture instead of letting a big one collapse into blocks.
 *  cap 0 = fine, 1 = weak (<~700 kbps up), 2 = very weak (<~300 kbps). */
const tuning = new WeakMap<RTCRtpSender, Promise<void>>();
function tune(sender: RTCRtpSender | null | undefined, others: number, screen: ShareKind | null = null, cap = 0, avail = 0) {
  if (!sender) return Promise.resolve();
  // getParameters/setParameters form a transaction. Stats, camera and group changes
  // must not race using the same transactionId.
  const next = (tuning.get(sender) || Promise.resolve()).then(() => tuneSender(sender, others, screen, cap, avail));
  tuning.set(sender, next);
  return next;
}
async function tuneSender(sender: RTCRtpSender, others: number, screen: ShareKind | null, cap: number, avail: number) {
  if (!sender?.track || sender.track.kind !== 'video') return;
  try {
    const params = sender.getParameters() as RTCRtpSendParameters & { degradationPreference?: string };
    if (!params.encodings?.length) return;
    const k = Math.min(Math.max(others, 1), SCREEN.length) - 1;
    if (screen) {
      sender.track.contentHint = screen;
      params.encodings.forEach(e => { e.maxBitrate = SCREEN[k] * (screen === 'motion' ? 1.2 : 1); e.maxFramerate = screen === 'motion' ? (others > 2 ? 24 : 30) : 15; e.scaleResolutionDownBy = 1; e.priority = 'high'; e.networkPriority = 'high'; });
      params.degradationPreference = screen === 'detail' ? 'maintain-resolution' : 'balanced';
      await sender.setParameters(params); return;
    }
    sender.track.contentHint = 'motion';
    const q = SEND[Math.min(Math.max(others, 1), SEND.length) - 1];
    const weak = cap > 0;
    const bitrate = cameraBitrate(q.bitrate, cap, avail);
    const scale = cap === 2 ? Math.max(q.scale, 3) : weak ? Math.max(q.scale, 2) : q.scale;
    const fps = cap === 2 ? Math.min(q.fps, 20) : weak ? Math.min(q.fps, 24) : q.fps;
    params.encodings.forEach(e => { e.maxBitrate = bitrate; e.maxFramerate = fps; e.scaleResolutionDownBy = scale; e.priority = 'high'; e.networkPriority = 'high'; });
    params.degradationPreference = weak ? 'maintain-framerate' : 'balanced';
    await sender.setParameters(params);
  } catch { /* the browser keeps its defaults */ }
}
/** How long the picture is held before it is shown (ms). Voices are never held back. */
const VIDEO_BUFFER = 80;
/** Live call numbers for debugging (off for everyone). */
const SHOW_STATS = false;
function setBuffer(receiver: RTCRtpReceiver, ms: number) { try { (receiver as RTCRtpReceiver & { jitterBufferTarget?: number | null }).jitterBufferTarget = ms; } catch { /* older browsers */ } }
/** Who is talking, worked out once for the whole call (see CallProvider) and read by every face. */
type Voices = { speaking: ReadonlySet<string>; speaker: string | null };
const QUIET: Voices = { speaking: new Set(), speaker: null };
const VoiceContext = createContext<Voices>(QUIET);
const useVoice = (id: string) => useContext(VoiceContext).speaking.has(id);
/** Louder than this counts as talking (0–1, the level the connection reports for each voice). */
const TALK = 0.04;

export function CallProvider({ children }: React.PropsWithChildren) {
  const space = useSpace();
  const nav = useNavigate();
  const toast = useToast();
  const latest = useRef(space); useEffect(() => { latest.current = space; });
  const [phase, setPhase] = useState<Phase>('idle'); const phaseRef = useRef<Phase>('idle');
  const [call, setCall] = useState<ActiveCall | null>(null); const callRef = useRef<ActiveCall | null>(null);
  const [expanded, setExpanded] = useState(true);
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [peerList, setPeerList] = useState<PeerView[]>([]);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(true);
  // Which microphone / speaker calls use ('' = the computer's default, which follows a newly connected headset).
  const [audioChoice, setAudioChoice] = useState(loadAudioChoice);
  const [audioSheet, setAudioSheet] = useState(false);
  const [error, setError] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const peers = useRef(new Map<string, Peer>());
  const pending = useRef(new Set<string>());
  const live = useRef(new Set<string>());
  const early = useRef(new Map<string, Candidate[]>());
  const helloed = useRef(new Set<string>());
  const stream = useRef<MediaStream | null>(null);
  const audioRef = useRef(audioChoice);
  const [micCheck, setMicCheck] = useState(0);
  const [micLabel, setMicLabel] = useState('');
  useEffect(() => { audioRef.current = audioChoice; }, [audioChoice]);
  const ice = useRef<RTCIceServer[] | null>(null);
  const mediaState = useRef({ cameraOff: true, muted: false, screen: false });
  /** Your shared screen while you present: its picture, and (with sound) a mix of your microphone and the screen's sound. */
  const screen = useRef<{ video: MediaStreamTrack; display: MediaStream; kind: ShareKind; mix?: Mix } | null>(null);
  const [sharing, setSharing] = useState<null | { sound: boolean; preview: MediaStream }>(null);
  const [shareMenu, setShareMenu] = useState(false);
  const [chatRoom, setChatRoom] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  // Full-screen call: the top bar and buttons fade away after a few still seconds and come back on any mouse move or touch.
  const [uiIdle, setUiIdle] = useState(false);
  const fullOn = useFullscreen();
  const overUi = useRef(false);
  useEffect(() => { if (!call) setShareMenu(false); }, [call]);
  const tone = useRef<{ stop: () => void } | null>(null);
  /** False when only the public address servers answered: calls through strict networks then can't connect. */
  const hasRelay = () => (ice.current || []).some(x => ([] as string[]).concat(x.urls).some(u => /^turns?:/i.test(u)));

  const transition = (next: Phase) => { phaseRef.current = next; setPhase(next); };
  const select = (next: ActiveCall | null) => { callRef.current = next; setCall(next); };
  const refresh = () => setPeerList([...peers.current.values()].map(p => ({ id: p.id, name: p.name, stream: p.stream, cameraOff: p.cameraOff, muted: p.muted, state: p.state, weak: p.weak, screen: p.screen, held: !!p.held })));
  const sendTo = (to: string, type: CallSignal['type'], payload: Record<string, unknown> = {}, target = callRef.current) => target ? latest.current.signalCall(target.code, to, type, { ...payload, callId: target.id }) : Promise.resolve();
  function flush(peer: Peer) {
    clearTimeout(peer.out.timer); peer.out.timer = undefined;
    const target = callRef.current;
    if (!peer.out.ready || !peer.out.queue.length || !target || peers.current.get(peer.id) !== peer) return;
    void sendTo(peer.id, 'candidate', { candidates: peer.out.queue.splice(0) }, target).catch(() => {});
  }
  function removePeer(id: string) { const p = peers.current.get(id); if (!p) return; clearTimeout(p.out.timer); clearTimeout(p.fix.timer); try { p.pc.close(); } catch { /* closed */ } peers.current.delete(id); early.current.delete(id); tuneAll(); refresh(); }
  function stopTone() { tone.current?.stop(); tone.current = null; }
  function finish(notify = true, message = '') {
    const previous = callRef.current; const wasRinging = phaseRef.current === 'incoming';
    if (previous && (phaseRef.current === 'connected' || phaseRef.current === 'reconnecting')) endSound();
    const everyone = new Set([...peers.current.keys(), ...pending.current]);
    select(null); transition('idle'); setExpanded(true); stopTone();
    [...peers.current.keys()].forEach(removePeer);
    pending.current.clear(); live.current.clear(); early.current.clear(); ice.current = null;
    stream.current?.getTracks().forEach(t => t.stop()); stream.current = null;
    setLocal(null); setPeerList([]); setCameraOff(true); setMuted(false); setElapsed(0); setError(message);
    stopShare(false);
    mediaState.current = { cameraOff: true, muted: false, screen: false };
    if (previous && !wasRinging) void latest.current.callLive(previous.code, { callId: previous.id, leave: true });
    if (!notify || !previous) return;
    if (wasRinging) { void sendTo(previous.starter.id, 'reject', { reason: 'declined' }, previous).catch(() => {}); return; }
    everyone.forEach(id => { void sendTo(id, 'end', {}, previous).catch(() => {}); });
  }
  const finishRef = useRef(finish); useEffect(() => { finishRef.current = finish; });
  useEffect(() => () => finishRef.current(), []);
  useEffect(() => {
    if (!['incoming', 'outgoing', 'connecting', 'reconnecting'].includes(phase)) return;
    const t = setTimeout(() => finishRef.current(phase !== 'incoming', phase === 'incoming' ? 'Missed call.' : phase === 'outgoing' ? 'No answer. Try again when they’re free.' : phase === 'reconnecting' ? 'The connection was lost. Call again when you’re back online.' : hasRelay() ? 'The call could not connect. Please try again.' : 'The call could not connect: our relay service didn’t answer. Please try again in a moment.'), phase === 'reconnecting' ? 35000 : 45000);
    return () => clearTimeout(t);
  }, [phase]);
  useEffect(() => { if (phase !== 'connected' && phase !== 'reconnecting') return; const t = setInterval(() => setElapsed(v => v + 1), 1000); return () => clearInterval(t); }, [phase]);
  // While connected, tell the room "I'm in this call" so people who arrive later can see it and join.
  useEffect(() => {
    if (phase !== 'connected' && phase !== 'reconnecting') return;
    const c = callRef.current; if (!c) return;
    const beat = () => { void latest.current.callLive(c.code, { callId: c.id, video: c.video, title: c.title }); };
    beat(); const t = setInterval(beat, 15000);
    return () => clearInterval(t);
  }, [phase, call?.id]);
  // Closing the tab hangs up properly.
  useEffect(() => { const bye = () => { if (callRef.current) finishRef.current(); }; window.addEventListener('pagehide', bye); return () => window.removeEventListener('pagehide', bye); }, []);

  function updatePhase() {
    if (phaseRef.current === 'idle' || phaseRef.current === 'incoming') return;
    const list = [...peers.current.values()];
    if (list.some(p => p.state === 'connected')) { stopTone(); if (phaseRef.current !== 'connected') { if (phaseRef.current !== 'reconnecting') connectSound(); transition('connected'); setError(''); } }
    else if (list.some(p => p.state === 'reconnecting')) transition('reconnecting');
  }
  function shareMedia(only?: RTCDataChannel) {
    // `v: 2`: this app can repair a dropped connection in place (see repair()).
    const m = mediaState.current;
    const packet = JSON.stringify({ ...m, cameraOff: m.cameraOff && !m.screen, v: 2 });
    for (const ch of only ? [only] : [...peers.current.values()].map(p => p.channel)) if (ch?.readyState === 'open') ch.send(packet);
  }
  function attach(peer: Peer, ch: RTCDataChannel) {
    peer.channel = ch;
    ch.onopen = () => shareMedia(ch);
    ch.onmessage = e => { if (peer.channel !== ch) return; try { const s = JSON.parse(String(e.data)); if (s && s.w === 'party') { partyListeners.forEach(fn => { try { fn(s as PartyMessage, { id: peer.id, name: peer.name }); } catch { /* listener error */ } }); return; } if (typeof s.v === 'number') peer.caps = s.v; peer.held = s.held === true; if (typeof s.cameraOff === 'boolean') peer.cameraOff = s.cameraOff; peer.screen = s.screen === true; if (typeof s.muted === 'boolean') peer.muted = s.muted; refresh(); } catch { /* ignore */ } };
  }
  async function prepare(target: ActiveCall) {
    // Ask for the relay servers while the camera and microphone start, not after them.
    const servers = ice.current ? null : latest.current.iceServers();
    servers?.catch(() => {});
    if (!stream.current) {
      stopTone();
      let media: MediaStream;
      try { media = await navigator.mediaDevices.getUserMedia({ audio: micConstraints(audioRef.current.mic, false), video: target.video ? VIDEO : false }); }
      catch { throw new Error(target.video ? 'Allow camera and microphone for this site (the icon in the address bar), then try again.' : 'Allow the microphone for this site (the icon in the address bar), then try again.'); }
      if (callRef.current !== target) { media.getTracks().forEach(t => t.stop()); return false; }
      stream.current = media; setLocal(media);
      media.getAudioTracks().forEach(t => t.addEventListener('ended', () => setMicCheck(n => n + 1)));
      mediaState.current = { muted: false, cameraOff: !target.video, screen: false }; setCameraOff(!target.video);
    }
    if (servers) { const list = await servers; if (!ice.current) ice.current = list; }
    return callRef.current === target;
  }
  /** Switch the call's microphone without reconnecting: the new mic replaces the old one for everyone. */
  async function switchMic(id: string) {
    const media = stream.current; if (!media) return;
    let fresh: MediaStream;
    try { fresh = await navigator.mediaDevices.getUserMedia({ audio: micConstraints(id, true) }); }
    catch { try { fresh = await navigator.mediaDevices.getUserMedia({ audio: micConstraints('', false) }); } catch { setError('Could not use that microphone.'); return; } }
    const track = fresh.getAudioTracks()[0]; if (!track || stream.current !== media) { fresh.getTracks().forEach(x => x.stop()); return; }
    track.enabled = !mediaState.current.muted;
    const mix = screen.current?.mix;
    if (mix) { try { mix.mic?.disconnect(); mix.mic = mix.ctx.createMediaStreamSource(new MediaStream([track])); mix.mic.connect(mix.dest); } catch { /* keeps the screen's sound */ } }
    else await Promise.all([...peers.current.values()].map(p => {
      const sender = p.pc.getTransceivers().find(x => x.sender.track?.kind === 'audio' || x.receiver.track?.kind === 'audio')?.sender;
      return sender?.replaceTrack(track).catch(() => {});
    }));
    media.getAudioTracks().forEach(old => { media.removeTrack(old); old.stop(); });
    media.addTrack(track);
    // A headset unplugged mid-call ends its track: notice and move to another microphone.
    track.addEventListener('ended', () => setMicCheck(n => n + 1));
    setMicLabel(track.label);
  }
  function createPeer(person: CallPeer, target: ActiveCall, { offerer, ready }: { offerer: boolean; ready: boolean }) {
    removePeer(person.id);
    const pc = new RTCPeerConnection({ iceServers: ice.current || [], iceCandidatePoolSize: 2, bundlePolicy: 'max-bundle', rtcpMuxPolicy: 'require' });
    const peer: Peer = { id: person.id, name: person.name, pc, stream: null, channel: null, sender: null, state: 'connecting', cameraOff: !target.video, screen: false, muted: false, out: { ready, queue: [] }, caps: 0, live: false, weak: false, upload: newUploadQuality(), fix: { tries: 0 }, net: { lost: 0, got: 0, freezes: 0, score: 0, calm: 0, target: VIDEO_BUFFER } };
    peers.current.set(person.id, peer);
    const media = stream.current!;
    const shown = screen.current;
    (shown?.mix ? [shown.mix.out] : media.getAudioTracks()).forEach(t => pc.addTrack(t, media));
    const cam = shown?.video || media.getVideoTracks()[0];
    peer.sender = cam ? pc.addTrack(cam, media) : pc.addTransceiver('video', { direction: 'sendrecv' }).sender;
    // Better picture per bit than the VP8 default: VP9 on computers (phones keep the default, which they encode in hardware).
    try {
      const tr = pc.getTransceivers().find(t => t.sender === peer.sender);
      const caps = RTCRtpReceiver.getCapabilities?.('video')?.codecs;
      if (tr && caps && typeof tr.setCodecPreferences === 'function' && /Chrome\//.test(navigator.userAgent) && !/Firefox|Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
        const rank = (c: { mimeType: string }) => /vp9/i.test(c.mimeType) ? 0 : /vp8/i.test(c.mimeType) ? 1 : /h264/i.test(c.mimeType) ? 2 : 3;
        tr.setCodecPreferences([...caps].sort((a, b) => rank(a) - rank(b)));
      }
    } catch { /* keep the browser default */ }
    if (offerer) attach(peer, pc.createDataChannel('media-state', { ordered: true }));
    pc.ondatachannel = e => attach(peer, e.channel);
    pc.ontrack = e => {
      if (peers.current.get(person.id) !== peer) return;
      // Voices play as soon as they arrive. The picture starts with a small buffer; the quality watch deepens it
      // only while the link is wobbly (that is what stops freeze-and-jump) and brings it back when things settle.
      if (e.track.kind === 'video') setBuffer(e.receiver, peer.net.target);
      if (!peer.stream) peer.stream = e.streams[0] || new MediaStream();
      if (!peer.stream.getTracks().some(t => t.id === e.track.id)) peer.stream.addTrack(e.track);
      refresh();
    };
    pc.onicecandidate = e => { if (e.candidate && peers.current.get(person.id) === peer) { peer.out.queue.push(e.candidate.toJSON()); if (!peer.out.timer) peer.out.timer = setTimeout(() => flush(peer), 120); } };
    pc.oniceconnectionstatechange = () => {
      if (peers.current.get(person.id) !== peer || callRef.current !== target) return;
      const s = pc.iceConnectionState;
      if (s === 'connected' || s === 'completed') { peer.state = 'connected'; peer.live = true; clearTimeout(peer.fix.timer); peer.fix = { tries: 0 }; pending.current.delete(person.id); shareMedia(); tuneAll(); }
      else if (s === 'disconnected') { peer.state = 'reconnecting'; repairSoon(peer, 2500); }
      // A dropped connection is repaired in place when the other side can do that too; otherwise it ends as before.
      else if (s === 'failed') {
        if (peer.live && peer.caps >= 2) { peer.state = 'reconnecting'; repairSoon(peer, 0); }
        else { removePeer(person.id); maybeEnd(`${firstName(person.name)}’s connection dropped.`); return; }
      }
      refresh(); updatePhase();
    };
    refresh();
    return peer;
  }
  function tuneAll() { const n = peers.current.size; const kind = screen.current?.kind ?? null; for (const p of peers.current.values()) void tune(p.sender, n, kind, p.upload.cap, p.upload.available); }
  /** Repair a dropped connection without hanging up (an ICE restart): the lower ID sends a fresh offer over the same
   *  connection, the other side asks for one. Only between apps that both announced it (`v: 2`); with anyone else
   *  nothing changes. Tried again every 6 s until it is back or the "reconnecting" time limit ends the call. */
  function repairSoon(peer: Peer, delay: number) {
    if (peer.caps < 2 || peer.fix.timer) return;
    peer.fix.timer = setTimeout(() => { peer.fix.timer = undefined; void repair(peer); }, delay);
  }
  async function repair(peer: Peer, asked = false) {
    const target = callRef.current;
    if (!target || peers.current.get(peer.id) !== peer || peer.caps < 2) return;
    const s = peer.pc.iceConnectionState;
    // Already back (it can recover by itself without telling us): show it as connected again.
    if (!asked && (s === 'connected' || s === 'completed')) { if (peer.state !== 'connected') { peer.state = 'connected'; refresh(); updatePhase(); } return; }
    if (!asked && peer.fix.tries >= 6) return;
    if (!asked) peer.fix.tries++;
    try {
      if (latest.current.user.id < peer.id) {
        if (peer.pc.signalingState !== 'stable') await peer.pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
        await peer.pc.setLocalDescription(await peer.pc.createOffer({ iceRestart: true }));
        await sendTo(peer.id, 'offer', { description: peer.pc.localDescription!.toJSON(), restart: true }, target);
      } else await sendTo(peer.id, 'hello', { restart: true }, target);
    } catch { /* tried again below */ }
    if (!asked) repairSoon(peer, 6000);
  }
  async function addEarly(peer: Peer) { for (const c of early.current.get(peer.id) || []) await peer.pc.addIceCandidate(c).catch(() => {}); early.current.delete(peer.id); }
  function maybeEnd(message = '') { if (!callRef.current || phaseRef.current === 'incoming') return; if (!peers.current.size && !pending.current.size) finish(false, message); }
  async function offerTo(person: CallPeer, target: ActiveCall) {
    if (!(await prepare(target))) return;
    const peer = createPeer(person, target, { offerer: true, ready: true });
    await peer.pc.setLocalDescription(await peer.pc.createOffer());
    await sendTo(person.id, 'offer', { description: peer.pc.localDescription!.toJSON() }, target);
  }
  async function answerFrom(person: CallPeer, description: Description, target: ActiveCall) {
    if (!(await prepare(target))) return;
    const peer = createPeer(person, target, { offerer: false, ready: true });
    await peer.pc.setRemoteDescription(description);
    await addEarly(peer);
    await peer.pc.setLocalDescription(await peer.pc.createAnswer());
    await sendTo(person.id, 'answer', { description: peer.pc.localDescription!.toJSON() }, target);
  }
  async function start(code: string, members: CallPeer[], video: boolean, title: string) {
    // They're already calling you from this room: calling them back answers their call.
    if (callRef.current && phaseRef.current === 'incoming' && callRef.current.code === code) { void accept(); return; }
    if (callRef.current) { setExpanded(true); return; }
    // Never ring someone you blocked; the rest of the room still gets the call.
    members = members.filter(m => !isBlockedId(blockedNow(), m.id));
    if (!members.length) { toast('You blocked this person, so you can’t call them. Unblock them under People to call again.', { tone: 'info' }); return; }
    const me = latest.current.user;
    const target: ActiveCall = { code, video, title, members, starter: { id: me.id, name: me.name }, mine: true, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}` };
    select(target); transition('connecting'); setExpanded(true); setError('');
    try {
      if (!(await prepare(target))) return;
      members.forEach(m => pending.current.add(m.id));
      transition('outgoing'); tone.current = ringback();
      await Promise.all(members.map(async m => {
        const peer = createPeer(m, target, { offerer: true, ready: false });
        await peer.pc.setLocalDescription(await peer.pc.createOffer());
        if (callRef.current !== target) return;
        await sendTo(m.id, 'invite', { video, title, group: members.length > 1, members: members.map(x => x.id), offer: peer.pc.localDescription!.toJSON() }, target);
        peer.out.ready = true; flush(peer);
      }));
      setTimeout(() => {
        if (callRef.current !== target) return;
        [...pending.current].forEach(id => { if (peers.current.get(id)?.state !== 'connected') { void sendTo(id, 'end', {}, target).catch(() => {}); removePeer(id); pending.current.delete(id); } });
        maybeEnd('No answer. Try again when they’re free.');
      }, 45000);
    } catch (e) { if (callRef.current === target && phaseRef.current !== 'connected') finish(true, (e as Error).message || 'Could not start the call.'); }
  }
  /** Join a call that is already going on: say hello to everyone in it; each of them connects back (the lower ID
   *  sends the offer), exactly as when someone answers a group call late. */
  async function join(code: string, info: LiveCall) {
    if (callRef.current) { if (callRef.current.id === info.id) setExpanded(true); else toast('Hang up this call first to join the other one.', { tone: 'info' }); return; }
    const me = latest.current.user;
    const people = info.people.filter(p => p.id !== me.id && !isBlockedId(blockedNow(), p.id));
    if (!people.length) { toast('That call just ended.', { tone: 'info' }); return; }
    const target: ActiveCall = { code, id: info.id, video: info.video, title: info.title, members: people, starter: people[0], mine: false };
    live.current.clear(); helloed.current.clear();
    select(target); transition('connecting'); setExpanded(true); setError('');
    try {
      if (!(await prepare(target))) return;
      if (callRef.current !== target) return;
      for (const p of people) { helloed.current.add(p.id); void sendTo(p.id, 'hello', {}, target).catch(() => {}); }
      setTimeout(() => { if (callRef.current === target && !peers.current.size) finish(false, 'That call has ended.'); }, 20000);
    } catch (e) { if (callRef.current === target) finish(true, (e as Error).message || 'Could not join the call.'); }
  }
  async function accept() {
    const target = callRef.current; if (!target || phaseRef.current !== 'incoming') return;
    transition('connecting'); stopTone();
    try {
      if (target.offer && live.current.has(target.starter.id)) await answerFrom(target.starter, target.offer, target);
      else await prepare(target);
      if (callRef.current !== target) return;
      const room = latest.current.rooms.find(r => r.code === target.code);
      const everyone = new Map<string, string>();
      [...(room?.members || []), ...target.members].forEach(p => everyone.set(p.id, p.name));
      for (const [id] of everyone) if (id !== latest.current.user.id && id !== target.starter.id) void sendTo(id, 'hello', {}, target).catch(() => {});
      live.current.clear();
      if (!peers.current.size) setTimeout(() => maybeEnd('Everyone already left the call.'), 15000);
      if (target.code) nav(`/room/${target.code}`);
    } catch (e) { if (callRef.current === target) finish(true, (e as Error).message); }
  }
  async function handle(signal: CallSignal) {
    if (!signal.code) return;
    const callId = typeof signal.payload.callId === 'string' ? signal.payload.callId : '';
    const from: CallPeer = { id: signal.from, name: signal.name };
    if (signal.type === 'invite') {
      if (signal.sentAt && Date.now() - signal.sentAt > 45000) return;
      if (isBlockedId(blockedNow(), signal.from)) return; // blocked: never rings
      if (callRef.current?.id === callId) return;
      // Both of you pressed call at the same moment (each is still ringing the other): keep one call. Everyone
      // agrees on which — the call from the lower ID — so that side keeps ringing and the other side drops its own
      // call and answers it at once. No one sees "busy" and no one is left ringing.
      let crossed = false;
      const mine = callRef.current;
      if (mine && mine.mine && mine.code === signal.code && (phaseRef.current === 'outgoing' || phaseRef.current === 'connecting')
        && mine.members.some(m => m.id === signal.from) && ![...peers.current.values()].some(p => p.live)) {
        if (latest.current.user.id < signal.from) return; // ours is the one kept: they answer it
        finish(true); crossed = true; // tells them to stop ringing for our call (they ignore it: theirs is kept)
      }
      if (callRef.current) { await latest.current.signalCall(signal.code, signal.from, 'reject', { reason: 'busy', callId }); return; }
      const offer = signal.payload.offer as Description | undefined;
      const room = latest.current.rooms.find(r => r.code === signal.code);
      const ids = Array.isArray(signal.payload.members) ? (signal.payload.members as unknown[]).map(String) : [];
      const group = signal.payload.group === true;
      const target: ActiveCall = {
        code: signal.code, id: callId || `legacy-${signal.id}`, starter: from, mine: false, video: signal.payload.video !== false,
        members: ids.filter(id => id !== latest.current.user.id).map(id => ({ id, name: room?.members.find(m => m.id === id)?.name || 'Member' })),
        title: group ? (typeof signal.payload.title === 'string' ? signal.payload.title : room?.name || 'Your den') : from.name,
        offer: offer && typeof offer.sdp === 'string' && offer.type === 'offer' ? offer : undefined,
      };
      live.current = new Set([from.id]); helloed.current.clear();
      select(target); transition('incoming'); setExpanded(true); setError('');
      if (crossed) { void accept(); return; }
      tone.current = ringtone();
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        const n = new Notification(group ? `${from.name} is calling ${target.title}` : `${from.name} is calling`, { body: target.video ? 'Video call · Denzyy' : 'Voice call · Denzyy', icon: `${import.meta.env.BASE_URL}icon-192.png`, tag: 'call-' + target.id, requireInteraction: true });
        n.onclick = () => { window.focus(); n.close(); };
      }
      void latest.current.iceServers().then(s => { ice.current = s; }).catch(() => {});
      return;
    }
    const target = callRef.current;
    if (!target || signal.code !== target.code || callId !== target.id) return;
    if (phaseRef.current === 'incoming') {
      if (signal.type === 'hello' || signal.type === 'answer') live.current.add(from.id);
      if (signal.type === 'end') { live.current.delete(from.id); if (!live.current.size) finish(false, 'Missed call.'); }
      if (signal.type === 'candidate' && from.id === target.starter.id) early.current.set(from.id, [...(early.current.get(from.id) || []), ...(Array.isArray(signal.payload.candidates) ? signal.payload.candidates as Candidate[] : [])]);
      return;
    }
    if (signal.type === 'end' || signal.type === 'reject') {
      pending.current.delete(from.id); removePeer(from.id);
      maybeEnd(signal.type === 'reject' ? (target.members.length > 1 ? 'Nobody could answer right now.' : `${firstName(from.name)} is unavailable right now.`) : '');
      return;
    }
    if (signal.type === 'hello') {
      const known = peers.current.get(from.id);
      // "My connection to you dropped" from someone we are already connected to: send them a fresh offer on it.
      if (known) { if (signal.payload.restart === true && known.live && latest.current.user.id < from.id) await repair(known, true); return; }
      if (latest.current.user.id < from.id) await offerTo(from, target);
      else if (!helloed.current.has(from.id)) { helloed.current.add(from.id); await sendTo(from.id, 'hello', {}, target); }
      return;
    }
    if (signal.type === 'offer' && signal.payload.restart === true) {
      // A repair of the connection we already have: answer on it (a new connection would drop picture and sound).
      const known = peers.current.get(from.id); if (!known) return;
      try {
        if (known.pc.signalingState !== 'stable') await known.pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
        await known.pc.setRemoteDescription(signal.payload.description as Description);
        await known.pc.setLocalDescription(await known.pc.createAnswer());
        await sendTo(from.id, 'answer', { description: known.pc.localDescription!.toJSON(), restart: true }, target);
      } catch { /* they try again in a few seconds */ }
      return;
    }
    if (signal.type === 'offer') { await answerFrom(from, signal.payload.description as Description, target); return; }
    const peer = peers.current.get(from.id);
    if (signal.type === 'candidate') {
      const list = Array.isArray(signal.payload.candidates) ? signal.payload.candidates as Candidate[] : [signal.payload as Candidate];
      if (peer?.pc.remoteDescription) { for (const c of list) await peer.pc.addIceCandidate(c).catch(() => {}); }
      else early.current.set(from.id, [...(early.current.get(from.id) || []), ...list]);
      return;
    }
    if (signal.type === 'answer' && peer && peer.pc.signalingState === 'have-local-offer') {
      stopTone(); if (phaseRef.current === 'outgoing') transition('connecting');
      await peer.pc.setRemoteDescription(signal.payload.description as Description);
      await addEarly(peer);
    }
  }
  const handling = useRef(handle); useEffect(() => { handling.current = handle; });
  const inbox = useRef({ after: 0, cursor: undefined as number | undefined });
  useEffect(() => { inbox.current = { after: 0, cursor: undefined }; }, [space.user.id]);
  useEffect(() => {
    if (!space.signedIn) return;
    let stopped = false; let failures = 0; const abort = new AbortController(); let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      let delay = 0;
      try {
        const r = await latest.current.callInbox(inbox.current.after, inbox.current.cursor, abort.signal);
        if (stopped) return; failures = 0;
        for (const s of actionableSignals(r.signals)) {
          if (stopped) break;
          try { await handling.current(s); }
          catch { if (callRef.current && peers.current.has(s.from)) { removePeer(s.from); maybeEnd('Call setup was interrupted. Please try again.'); } }
          inbox.current.after = Math.max(inbox.current.after, s.id);
        }
        for (const s of r.signals) inbox.current.after = Math.max(inbox.current.after, s.id);
        inbox.current.cursor = r.cursor;
      } catch { delay = Math.min(10000, 500 * 2 ** Math.min(failures++, 4)); if (!stopped && failures > 2 && callRef.current) setError('Reconnecting to the call service…'); }
      if (!stopped) timer = setTimeout(poll, delay);
    }
    void poll();
    return () => { stopped = true; abort.abort(); clearTimeout(timer); };
  }, [space.signedIn, space.user.id]);

  function toggleMute() { const next = !mediaState.current.muted; stream.current?.getAudioTracks().forEach(t => { t.enabled = !next; }); mediaState.current.muted = next; setMuted(next); shareMedia(); }
  async function toggleCamera() {
    if (busy || !callRef.current || !stream.current) return;
    const target = callRef.current; const media = stream.current; setBusy(true);
    try {
      let cam = media.getVideoTracks()[0];
      if (!mediaState.current.cameraOff) {
        // Off means off: tell everyone first (they switch to your photo), then stop the camera so its light goes out.
        mediaState.current.cameraOff = true; setCameraOff(true); shareMedia();
        if (cam) {
          if (!screen.current) await Promise.all([...peers.current.values()].map(p => p.sender?.replaceTrack(null).catch(() => {})));
          media.removeTrack(cam); cam.stop();
          if (stream.current === media) setLocal(new MediaStream(media.getTracks()));
        }
        return;
      }
      if (!cam) {
        const cap = await navigator.mediaDevices.getUserMedia({ video: VIDEO }).catch(() => { throw new Error('Allow the camera for this site, then try again.'); });
        if (callRef.current !== target || stream.current !== media) { cap.getTracks().forEach(t => t.stop()); return; }
        cam = cap.getVideoTracks()[0];
        if (!screen.current) await Promise.all([...peers.current.values()].map(p => p.sender?.replaceTrack(cam!)));
        media.addTrack(cam); setLocal(new MediaStream(media.getTracks())); tuneAll();
      }
      cam.enabled = true;
      mediaState.current.cameraOff = false; setCameraOff(false); shareMedia();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  /** Present your screen (a tab, a window or the whole screen). It takes the camera's place for everyone, so every
   *  app sees it. `sound`: the screen's sound is mixed into your microphone (Chrome and Edge: any tab; the whole
   *  screen on Windows and ChromeOS). Your microphone mute still works and doesn't silence the screen. */
  async function startShare(sound: boolean) {
    setShareMenu(false);
    const target = callRef.current; const media = stream.current;
    if (!target || !media || screen.current || !navigator.mediaDevices?.getDisplayMedia) return;
    let display: MediaStream;
    try {
      display = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: sound ? 30 : 15, max: 30 }, width: { max: 1920 }, height: { max: 1080 } },
        audio: sound ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false } as MediaTrackConstraints : false,
        ...(sound ? { systemAudio: 'include' } : {}), selfBrowserSurface: 'exclude', surfaceSwitching: 'include', monitorTypeSurfaces: 'include',
      } as DisplayMediaStreamOptions);
    } catch (e) {
      // Closing the browser's picker is not an error.
      if ((e as Error).name !== 'NotAllowedError' && (e as Error).name !== 'AbortError') toast('Your screen couldn’t be shared. Check that this browser may record the screen (system settings), then try again.', { tone: 'error' });
      return;
    }
    const video = display.getVideoTracks()[0];
    if (!video || callRef.current !== target || stream.current !== media) { display.getTracks().forEach(t => t.stop()); return; }
    const kind: ShareKind = sound ? 'motion' : 'detail';
    try { video.contentHint = kind; } catch { /* older browsers */ }
    let mix: Mix | undefined;
    const heard = display.getAudioTracks()[0];
    if (heard) {
      try {
        const ctx = new AudioContext(); void ctx.resume().catch(() => {});
        const dest = ctx.createMediaStreamDestination();
        const micTrack = media.getAudioTracks()[0];
        const mic = micTrack ? ctx.createMediaStreamSource(new MediaStream([micTrack])) : null; mic?.connect(dest);
        ctx.createMediaStreamSource(new MediaStream([heard])).connect(dest);
        mix = { ctx, dest, mic, out: dest.stream.getAudioTracks()[0] };
      } catch { mix = undefined; }
    }
    screen.current = { video, display, kind, mix };
    await Promise.all([...peers.current.values()].map(p => Promise.all([
      p.sender?.replaceTrack(video).catch(() => {}),
      mix ? p.pc.getSenders().find(x => x.track?.kind === 'audio')?.replaceTrack(mix.out).catch(() => {}) : null,
    ])));
    tuneAll();
    mediaState.current.screen = true; shareMedia();
    // The browser's own "Stop sharing" button (or closing the shared tab) ends it here too.
    video.addEventListener('ended', () => { if (screen.current?.video === video) stopShare(); });
    setSharing({ sound: !!mix, preview: new MediaStream([video]) });
    if (sound && !mix) toast('Your screen is shared, but without sound. To share sound, pick a Chrome tab and keep “Also share tab audio” on.', { tone: 'info' });
  }
  function stopShare(tell = true) {
    const shown = screen.current; if (!shown) return;
    screen.current = null; setSharing(null);
    const media = stream.current;
    const cam = media && !mediaState.current.cameraOff ? media.getVideoTracks()[0] || null : null;
    const mic = media?.getAudioTracks()[0] || null;
    for (const p of peers.current.values()) {
      void p.sender?.replaceTrack(cam).catch(() => {});
      if (shown.mix && mic) void p.pc.getSenders().find(x => x.track?.kind === 'audio')?.replaceTrack(mic).catch(() => {});
    }
    shown.display.getTracks().forEach(t => t.stop());
    void shown.mix?.ctx.close().catch(() => {});
    mediaState.current.screen = false;
    if (tell) { tuneAll(); shareMedia(); }
  }
  const canShare = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  // Back online after a drop (Wi-Fi returned, laptop woke up): repair every connection that is down, now.
  useEffect(() => {
    const back = () => { for (const p of peers.current.values()) if (p.live && p.state !== 'connected') { clearTimeout(p.fix.timer); p.fix.timer = undefined; void repair(p); } };
    window.addEventListener('online', back); return () => window.removeEventListener('online', back);
    // repair only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Who is talking: one check for the whole call, read from the level each connection already reports (no audio
  // graph per face). Faces light up from this; the big face follows the loudest voice, held 1.5 s so it doesn't flicker.
  const [voices, setVoices] = useState<Voices>(QUIET);
  useEffect(() => {
    if (phase !== 'connected' && phase !== 'reconnecting') { setVoices(QUIET); return; }
    const heard = new Map<string, number>(); let lead: string | null = null; let since = 0; let key = '';
    let ctx: AudioContext | null = null; const meters = new Map<string, { an: AnalyserNode; buf: Uint8Array; stream: MediaStream }>();
    const level = (p: Peer) => {
      if (p.muted || p.state !== 'connected') return 0;
      const source = p.pc.getReceivers().find(r => r.track?.kind === 'audio')?.getSynchronizationSources?.()[0];
      if (source && typeof source.audioLevel === 'number') return source.audioLevel;
      // Browsers that don't report a level: one shared analyser for everyone.
      if (!p.stream?.getAudioTracks().length) return 0;
      let m = meters.get(p.id);
      if (!m || m.stream !== p.stream) {
        try { ctx = ctx || new AudioContext(); const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(p.stream).connect(an); m = { an, buf: new Uint8Array(512), stream: p.stream }; meters.set(p.id, m); }
        catch { return 0; }
      }
      m.an.getByteTimeDomainData(m.buf); let sum = 0; for (const v of m.buf) { const d = (v - 128) / 128; sum += d * d; }
      return Math.sqrt(sum / m.buf.length);
    };
    const t = setInterval(() => {
      const now = Date.now(); const list = [...peers.current.values()]; const on: string[] = [];
      let best: string | null = null; let bestLevel = TALK;
      for (const p of list) { const v = level(p); if (v > TALK) heard.set(p.id, now); if (now - (heard.get(p.id) || 0) < 400) on.push(p.id); if (v > bestLevel) { bestLevel = v; best = p.id; } }
      if (list.length < 2) lead = list[0]?.id ?? null;
      else if (best && best !== lead && now - since > 1500) { lead = best; since = now; }
      else if (lead && !list.some(p => p.id === lead)) lead = null;
      const next = `${on.sort().join(',')}|${lead || ''}`;
      if (next !== key) { key = next; setVoices({ speaking: new Set(on), speaker: lead }); }
    }, 150);
    return () => { clearInterval(t); void ctx?.close(); };
  }, [phase]);
  // The quality watch, every 2 s: a person whose picture and sound arrive badly (lost packets, jitter, freezes,
  // a slow round trip) is marked "weak connection", and their picture gets a deeper buffer while that lasts.
  const [selfWeak, setSelfWeak] = useState(false);
  const [, setDiagLine] = useState('');
  const statsPrev = useRef<Map<string, { in: number; out: number; t: number }>>(new Map());
  // '' = fine, 'no-relay' = the TURN relay isn't configured (calls will drop a lot), 'direct' = relay exists but this call is peer-to-peer.
  const [, setDiag] = useState('');
  useEffect(() => {
    if (phase !== 'connected') { setSelfWeak(false); setDiag(''); setDiagLine(''); statsPrev.current.clear(); return; }
    let checking = false;
    const t = setInterval(async () => {
      if (checking) return; checking = true;
      try {
        let changed = false; const list = [...peers.current.values()].filter(p => p.state === 'connected');
        for (const p of list) {
          const report = await p.pc.getStats().catch(() => null);
          if (!report || peers.current.get(p.id) !== p) continue;
          let lost = 0, got = 0, freezes = 0, jitter = 0, rtt = 0; let pair: Record<string, unknown> | null = null; let inV: Record<string, unknown> | null = null; let outV: Record<string, unknown> | null = null;
          report.forEach((r: Record<string, unknown> & { type: string }) => {
            const num = (k: string) => (typeof r[k] === 'number' ? r[k] as number : 0);
            if (r.type === 'inbound-rtp') { lost += num('packetsLost'); got += num('packetsReceived'); if (r.kind === 'video') { freezes += num('freezeCount'); jitter = Math.max(jitter, num('jitter')); inV = r; } }
            else if (r.type === 'outbound-rtp' && r.kind === 'video') outV = r;
            else if (r.type === 'candidate-pair' && r.nominated === true && r.state === 'succeeded') { rtt = Math.max(rtt, num('currentRoundTripTime')); pair = r; }
          });
          // Prefer the transport's selected pair; multiple nominated pairs can coexist during handover.
          const stat = (id: unknown) => (report as Map<string, Record<string, unknown>>).get(String(id));
          const outgoing = outV as Record<string, unknown> | null;
          const transport = outgoing ? stat(outgoing.transportId) : undefined;
          const chosen = (transport ? stat(transport.selectedCandidatePairId) : undefined) || pair as Record<string, unknown> | null;
          if (chosen && typeof chosen.currentRoundTripTime === 'number') rtt = chosen.currentRoundTripTime;
          const lc = chosen ? stat(chosen.localCandidateId) : null;
          const rc = chosen ? stat(chosen.remoteCandidateId) : null;
          if (updateUploadQuality(p.upload, uploadSample(report as Map<string, Record<string, unknown>>, outgoing, chosen))) {
            await tune(p.sender, peers.current.size, screen.current?.kind ?? null, p.upload.cap, p.upload.available);
            if (peers.current.get(p.id) !== p) continue;
          }
          const via: 'relay' | 'direct' | undefined = lc ? (lc.candidateType === 'relay' || rc?.candidateType === 'relay' ? 'relay' : 'direct') : p.via;
          if (via && via !== p.via) { p.via = via; changed = true; }
          // A plain-language live readout so a bad call can be diagnosed from the real numbers, not guesses.
          if (p === list[0]) {
            const now = performance.now(); const prev = statsPrev.current.get(p.id);
            const iv = inV as Record<string, unknown> | null; const ov = outV as Record<string, unknown> | null;
            const n2 = (o: Record<string, unknown> | null, k: string) => (o && typeof o[k] === 'number' ? o[k] as number : 0);
            const inBytes = n2(iv, 'bytesReceived'), outBytes = n2(ov, 'bytesSent');
            const kbps = (b: number, was: number | undefined) => (was != null && prev ? Math.max(0, Math.round((b - was) * 8 / (now - prev.t))) : 0);
            const inK = kbps(inBytes, prev?.in), outK = kbps(outBytes, prev?.out);
            statsPrev.current.set(p.id, { in: inBytes, out: outBytes, t: now });
            const codec = iv && stat(iv.codecId) ? String(stat(iv.codecId)!.mimeType || '').replace('video/', '') : '';
            const dim = (o: Record<string, unknown> | null) => n2(o, 'frameWidth') ? `${n2(o, 'frameWidth')}×${n2(o, 'frameHeight')}` : '—';
            const kb = (k: number) => k >= 1000 ? `${(k / 1000).toFixed(1)}M` : `${k}k`;
            if (prev && SHOW_STATS) setDiagLine(`in ${dim(iv)} ${Math.round(n2(iv, 'framesPerSecond'))}fps ${kb(inK)} · out ${dim(ov)} ${Math.round(n2(ov, 'framesPerSecond'))}fps ${kb(outK)} · ${Math.round(rtt * 1000)}ms · ${p.via || '…'}${codec ? ' · ' + codec : ''}`);
          }
          const n = p.net; const first = n.got === 0;
          const dLost = Math.max(0, lost - n.lost), dGot = Math.max(0, got - n.got), dFreeze = Math.max(0, freezes - n.freezes);
          n.lost = lost; n.got = got; n.freezes = freezes;
          if (first) continue;
          const loss = dLost + dGot > 20 ? dLost / (dLost + dGot) : 0;
          const bad = loss > 0.05 || jitter > 0.06 || dFreeze > 0 || rtt > 0.6;
          const fine = loss < 0.02 && jitter < 0.03 && dFreeze === 0 && rtt < 0.4;
          n.score = bad ? Math.min(5, n.score + 1) : fine ? Math.max(0, n.score - 1) : n.score;
          n.calm = fine ? n.calm + 1 : 0;
          const target = n.score >= 4 ? 300 : n.score >= 2 ? 200 : n.calm >= 5 ? VIDEO_BUFFER : n.target;
          if (target !== n.target) { n.target = target; p.pc.getReceivers().forEach(r => { if (r.track?.kind === 'video') setBuffer(r, target); }); }
          const weak = n.score >= 2; if (weak !== p.weak) { p.weak = weak; changed = true; }
        }
        // Everyone looking bad at once (in a group) means the trouble is on this side.
        setSelfWeak(list.length >= 2 && list.every(p => p.weak));
        // Connection diagnosis, so drops aren't a mystery: is the TURN relay even available, and are we using it?
        const relayOffered = hasRelay();
        const anyDirect = list.some(p => p.via === 'direct');
        const d = !relayOffered ? 'no-relay' : anyDirect ? 'direct' : '';
        setDiag(prev => prev === d ? prev : d);
        if (changed) refresh();
      } finally { checking = false; }
    }, 2000);
    return () => clearInterval(t);
    // refresh only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const connected = phase === 'connected' || phase === 'reconnecting';
  const pip = usePip();
  const devices = useAudioDevices(!!call);
  // Keep the call's microphone working when devices come and go (headset plugged in or removed mid-call):
  // - Automatic: follow the computer's default (a new headset takes over; removing it falls back).
  // - A picked mic that disappears or stops: use the default until it is back.
  const lastDefault = useRef('');
  const micIds = devices.mics.map(m => m.deviceId).join(',');
  useEffect(() => {
    const media = stream.current; if (!media) return;
    const track = media.getAudioTracks()[0];
    const usingId = track?.getSettings().deviceId || '';
    const chosen = audioRef.current.mic;
    const chosenHere = !!chosen && devices.mics.some(m => m.deviceId === chosen);
    const defaultChanged = !!lastDefault.current && !!devices.defaultMic && lastDefault.current !== devices.defaultMic;
    if (devices.defaultMic) lastDefault.current = devices.defaultMic;
    const dead = !track || track.readyState === 'ended' || track.muted && !devices.mics.some(m => m.deviceId === usingId) || (!!usingId && usingId !== 'default' && devices.mics.length > 0 && !devices.mics.some(m => m.deviceId === usingId));
    if (chosenHere && usingId !== chosen) { void switchMic(chosen); return; }
    if (dead || (!chosenHere && defaultChanged)) {
      void switchMic(chosenHere ? chosen : '');
      if (dead && chosen && !chosenHere) setError('That microphone was disconnected. Using the computer’s default for now.');
    }
    // switchMic only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devices.defaultMic, micIds, micCheck]);
  useEffect(() => { const t = local?.getAudioTracks()[0]; if (t) setMicLabel(t.label); }, [local]);
  // A picked speaker that is unplugged: play through the default until it is back.
  const speakerId = audioChoice.speaker && devices.speakers.some(d => d.deviceId === audioChoice.speaker) ? audioChoice.speaker : '';
  useWantPip('call', !!call);
  const inPip = !!pip.slots && !!call;
  const others = peerList.filter(p => p.state !== 'connecting' || p.stream);
  // Floating call (picture-in-picture, full-screen video): small = one big face (pinned, else whoever speaks),
  // expanded = everyone including you.
  const [floatBig, setFloatBig] = useState(false);
  const [docked, setDocked] = useState<string | null>(null);
  const [inGame, setInGame] = useState(false);
  // Full call view, 1:1 video: tap the small picture to make it the big one (yours or theirs).
  const [selfBig, setSelfBig] = useState(false);
  useEffect(() => { if (!call) setSelfBig(false); }, [call]);
  const [pinned, setPinned] = useState<string | null>(null);
  // Group calls: Auto picks a grid for up to 6 others and speaker view above that (or when someone is pinned).
  const [layout, setLayout] = useState<Layout>(() => { try { const v = localStorage.getItem('ourspace.callLayout'); return v === 'grid' || v === 'speaker' ? v : 'auto'; } catch { return 'auto'; } });
  const pickLayout = (v: Layout) => { setLayout(v); try { localStorage.setItem('ourspace.callLayout', v); } catch { /* fine */ } };
  useEffect(() => { if (!call) setPinned(null); }, [call]);
  const speaker = voices.speaker;
  /** Someone showing their screen (the first, if several). */
  const presenter = others.find(p => p.screen)?.id ?? null;
  useEffect(() => { if (pinned && pinned !== SELF && !others.some(p => p.id === pinned)) setPinned(null); }, [pinned, others]);
  const [fsHost, setFsHost] = useState<Element | null>(null);
  useEffect(() => {
    const on = () => {
      const el = document.fullscreenElement;
      // YouTube's own full-screen button makes its iframe full screen, and nothing can be drawn over an iframe.
      // During a call, move full screen to the box around it instead, so the faces can float on top.
      if (el instanceof HTMLIFrameElement && callRef.current) {
        const box = el.closest('.screen') || el.parentElement;
        if (box) { void document.exitFullscreen().then(() => (box as HTMLElement).requestFullscreen()).catch(() => {}); return; }
      }
      setFsHost(el);
    };
    document.addEventListener('fullscreenchange', on); return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  // Browsers without the floating-window API (Safari, older Firefox) can still float a single video: we keep a
  // tiny copy of the other person's video ready, and float it on a click (Safari doesn't allow it any other way).
  const floatSrc = useRef<HTMLVideoElement>(null);
  const floatPeer = others.find(p => p.stream && !p.cameraOff && p.stream.getVideoTracks().length) || null;
  useEffect(() => { const v = floatSrc.current; if (v && floatPeer?.stream && v.srcObject !== floatPeer.stream) { v.srcObject = floatPeer.stream; void v.play().catch(() => {}); } }, [floatPeer?.stream]);
  const videoPip = typeof document !== 'undefined' && !!document.pictureInPictureEnabled;
  const canFloat = !!call && (pip.supported || (videoPip && !!floatPeer));
  const floatCall = async () => {
    if (!call) return false;
    if (pip.supported) { setExpanded(false); return pip.open(); }
    const v = floatSrc.current;
    if (!v || !floatPeer || !videoPip) return false;
    try { if (document.pictureInPictureElement !== v) await v.requestPictureInPicture(); return true; } catch { setError('Your browser didn’t open the floating video.'); return false; }
  };
  // Leaving the call closes the floating video too.
  useEffect(() => { if (!call && document.pictureInPictureElement === floatSrc.current) void document.exitPictureInPicture().catch(() => {}); }, [call]);
  const group = (call?.members.length || 0) > 1 || others.length > 1;
  // 1:30:05 after an hour (it used to say 90:05).
  const clock = `${elapsed >= 3600 ? `${Math.floor(elapsed / 3600)}:` : ''}${String(Math.floor(elapsed / 60) % (elapsed >= 3600 ? 60 : 1e9)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const status = phase === 'incoming' ? (group ? `${firstName(call?.starter.name || '')} is calling the den` : `Incoming ${call?.video ? 'video' : 'voice'} call`)
    : phase === 'outgoing' ? 'Ringing…' : phase === 'connecting' ? 'Connecting…' : phase === 'reconnecting' ? 'Reconnecting…' : group ? `${others.filter(p => p.state === 'connected').length + 1} in call · ${clock}` : clock;
  const controls = <>
    {connected && <IconButton size="lg" icon={muted ? 'micOff' : 'mic'} variant={muted ? 'on' : undefined} label={muted ? 'Unmute' : 'Mute'} onClick={toggleMute} />}
    {connected && call?.video && <IconButton size="lg" icon={cameraOff ? 'videoOff' : 'video'} variant={cameraOff ? 'on' : undefined} label={cameraOff ? 'Turn camera on' : 'Turn camera off'} disabled={busy} onClick={() => void toggleCamera()} />}
    {connected && canShare && <IconButton size="lg" icon="screen" variant={sharing ? 'end' : undefined} label={sharing ? 'Stop presenting' : 'Share your screen'} aria-haspopup={sharing ? undefined : 'dialog'} aria-expanded={sharing ? undefined : shareMenu} onClick={() => { if (sharing) stopShare(); else setShareMenu(true); }} />}
    {connected && <IconButton size="lg" icon="sliders" label="Audio: choose microphone and speaker" onClick={() => setAudioSheet(true)} />}
    {connected && call && chatRoom === call.code && <IconButton size="lg" icon="chat" variant={chatOpen ? 'on' : undefined} label={chatOpen ? 'Close the chat' : 'Open the chat'} onClick={() => setChatOpen(o => !o)} />}
    {connected && call && <IconButton size="lg" icon="game" label="Play a game, the call continues" onClick={() => { setExpanded(false); nav(`/room/${call.code}?tab=play`); }} />}
    <IconButton size="lg" icon="hangup" variant="end" label={connected ? 'End call' : 'Cancel call'} onClick={() => finish()} />
  </>;

  const sendParty = (msg: PartyMessage) => { const text = JSON.stringify(msg); let n = 0; for (const p of peers.current.values()) if (p.channel?.readyState === 'open') { try { p.channel.send(text); n++; } catch { /* closing */ } } return n; };
  const onParty = (fn: PartyListener) => { partyListeners.add(fn); return () => { partyListeners.delete(fn); }; };
  // The full call view. When it closes (minimised, floated or the call ends) the last picture of it stays for a
  // moment and fades out, instead of vanishing. Same place in the tree, so the videos are not restarted.
  const layerShown = !!call && phase !== 'incoming' && expanded && !inPip;
  useEffect(() => {
    setUiIdle(false);
    if (!layerShown || !connected) return;
    let t: ReturnType<typeof setTimeout>;
    const wake = () => { setUiIdle(false); clearTimeout(t); t = setTimeout(() => { if (!overUi.current && !document.querySelector('.scrim')) setUiIdle(true); else wake(); }, 3000); };
    wake();
    const evs = ['mousemove', 'pointerdown', 'touchstart', 'keydown', 'wheel'] as const;
    evs.forEach(e => window.addEventListener(e, wake, { passive: true }));
    return () => { clearTimeout(t); evs.forEach(e => window.removeEventListener(e, wake)); };
  }, [layerShown, connected]);
  const layerEl = layerShown && call ? <div className={`call-layer${uiIdle ? ' ui-idle' : ''}`} role="dialog" aria-label={`Call · ${call.title}`}>
      <div className="call-top">
        <IconButton icon="down" label="Back to the den, the call continues" onClick={() => setExpanded(false)} />
        {!pip.supported && canFloat && <IconButton icon="pip" label="Float the call over other apps" onClick={() => void floatCall()} />}
        <div className="grow"><p className="h3">{group ? call.title : others[0]?.name || call.title}</p><p className="small muted">{!group && others[0]?.muted && connected ? 'Muted · ' : ''}{status}</p></div>
        {error && <span className="small rose">{error}</span>}
        {!error && selfWeak && connected && <span className="small muted net-hint"><i />Your connection is weak</span>}
        {connected && peerList.some(p => p.held) && <span className="small net-hint held-hint"><i />{peerList.filter(p => p.held).map(p => firstName(p.name)).join(', ')} put the call on hold</span>}
        {sharing && <span className="presenting"><i /><span>You’re presenting{sharing.sound ? ' with sound' : ''}</span><button onClick={() => stopShare()}><Icon name="x" size={14} />Stop</button></span>}
        {fullscreenSupported && <IconButton icon={fullOn ? 'collapse' : 'expand'} label={fullOn ? 'Exit full screen' : 'Full screen'} onClick={() => void toggleFullscreen()} />}
        {connected && others.length >= 2 && <div className="layout-seg" role="group" aria-label="Layout">
          {(['auto', 'grid', 'speaker'] as Layout[]).map(v => <button key={v} className={layout === v ? 'on' : ''} aria-pressed={layout === v} onClick={() => pickLayout(v)}>{v === 'auto' ? 'Auto' : v === 'grid' ? 'Grid' : 'Speaker'}</button>)}
        </div>}
      </div>
      {(() => {
        const swap = selfBig && (!!sharing || (!!local && !cameraOff)) && connected && others.length === 1;
        const me = sharing ? <><VideoEl stream={sharing.preview} muted /><span className="name">Your screen{muted && <Icon name="micOff" size={13} />}</span></> : <><VideoEl stream={local!} muted /><span className="name">You{muted && <Icon name="micOff" size={13} />}</span></>;
        return <>
          {swap ? <div className={`call-stage${sharing ? ' my-screen' : ''}`} style={{ gridTemplateColumns: `minmax(0, min(1800px, 100%, ${FIT_W(1, 16 / 9)}))` }}><div className="tile self-big">{me}</div></div>
            : <Stage others={others} connected={connected} video={call.video} title={call.title} status={status} ringing={call.members} layout={layout} pinned={pinned === SELF ? null : pinned ?? presenter} onPin={setPinned} speaker={speaker} />}
          {swap ? <button className="tile self-tile swap" onClick={() => setSelfBig(false)} aria-label={`Make ${firstName(others[0].name)} big`} title="Make this the big picture"><PeerTile p={others[0]} video={call.video} /></button>
            : (sharing || (local && !cameraOff)) && <button className={`tile self-tile swap${sharing ? ' screen' : ''}`} onClick={() => { if (connected && others.length === 1) setSelfBig(true); }} aria-label="Make your picture big" title={others.length === 1 ? 'Make this the big picture' : undefined}>{me}</button>}
        </>;
      })()}
      <div className="call-controls" onPointerEnter={() => { overUi.current = true; }} onPointerLeave={() => { overUi.current = false; }}><div className="glass">{controls}</div></div>
    </div> : null;
  const lastLayer = useRef<React.ReactElement | null>(null);
  const [ghost, setGhost] = useState<React.ReactElement | null>(null);
  if (layerEl) lastLayer.current = layerEl;
  useLayoutEffect(() => {
    if (layerShown) { setGhost(null); return; }
    const last = lastLayer.current; lastLayer.current = null;
    if (!last) return;
    setGhost(React.cloneElement(last, { className: 'call-layer closing', 'aria-hidden': true }));
    const t = setTimeout(() => setGhost(null), 240);
    return () => clearTimeout(t);
  }, [layerShown]);
  // While the full call view covers the page, the room's animated backdrop rests (nobody can see it).
  useEffect(() => {
    if (!layerShown) return;
    document.documentElement.dataset.callOpen = '';
    return () => { delete document.documentElement.dataset.callOpen; };
  }, [layerShown]);
  return <VoiceContext.Provider value={voices}><CallContext.Provider value={{ faces: connected ? [{ id: SELF, name: space.user.name, stream: local, cameraOff, muted, self: true }, ...others.map(p => ({ id: p.id, name: p.name, stream: p.stream, cameraOff: p.cameraOff, muted: p.muted }))] : [], cameraOff, toggleCamera: () => { void toggleCamera(); }, video: !!call?.video, setInGame, activeCode: call?.code, activeId: call?.id, join: (c, l) => { void join(c, l); }, phase, liveWith: connected ? peerList.filter(p => p.state === 'connected').length : 0, start: (c, m, v, t) => { void start(c, m, v, t); }, open: () => setExpanded(true), sendParty, onParty, minimize: () => setExpanded(false), floatCall, canFloat, muted, toggleMute, hangup: () => finish(), status, setDocked, layerOpen: layerShown, chatOpen: chatOpen && !!call && chatRoom === call.code && layerShown, setChatOpen, setChatRoom }}>
    {call && <video ref={floatSrc} className="float-src" muted playsInline autoPlay aria-hidden="true" />}
    {children}
    {peerList.map(p => <RemoteAudio key={p.id} stream={p.stream} sinkId={speakerId} />)}
    {shareMenu && connected && call && !sharing && <ShareScreenSheet onShare={sound => void startShare(sound)} onClose={() => setShareMenu(false)} />}
    {audioSheet && call && <AudioDeviceSheet devices={devices} inUse={micLabel} choice={audioChoice} onClose={() => setAudioSheet(false)} onChange={next => {
      const micChanged = next.mic !== audioChoice.mic;
      setAudioChoice(next); saveAudioChoice(next);
      if (micChanged) void switchMic(next.mic);
    }} />}
    {!call && error && <div className="toasts" style={{ bottom: 96 }}><div className="toast">{error}<button onClick={() => setError('')}>OK</button></div></div>}
    {call && phase === 'incoming' && <div className="scrim" style={{ zIndex: 95 }}>
      <div className="sheet col gap-20" role="alertdialog" aria-label={status} style={{ padding: 32, alignItems: 'center', textAlign: 'center', width: 'min(380px, 100%)' }}>
        <div className="ring"><Avatar id={call.starter.id} name={call.starter.name} size={96} /></div>
        <div><h2 className="title">{call.title}</h2><p className="muted">{status}</p></div>
        <div className="row gap-24"><div className="col gap-8" style={{ alignItems: 'center' }}><IconButton size="lg" icon="hangup" variant="end" label="Decline" onClick={() => finish(true)} /><span className="small muted">Decline</span></div>
          <div className="col gap-8" style={{ alignItems: 'center' }}><IconButton size="lg" icon={call.video ? 'video' : 'phone'} variant="mint" label="Answer" onClick={() => void accept()} /><span className="small muted">Answer</span></div></div>
      </div>
    </div>}
    {layerShown ? layerEl : ghost}
    {call && phase !== 'incoming' && !expanded && !inPip && !inGame && (call.video || docked !== call.code) && <MiniCall others={others} spotId={pinned && pinned !== SELF ? pinned : presenter ?? speaker} onPin={setPinned} self={local && !cameraOff ? local : null} status={status} title={group ? call.title : others[0]?.name || call.title} onOpen={() => setExpanded(true)} controls={<>
      {connected && <IconButton size="sm" icon={muted ? 'micOff' : 'mic'} variant={muted ? 'on' : undefined} label={muted ? 'Unmute' : 'Mute'} onClick={toggleMute} />}
      {!pip.supported && canFloat && <IconButton size="sm" icon="pip" label="Float the call over other apps" onClick={() => void floatCall()} />}
      <IconButton size="sm" icon="hangup" variant="end" label="End call" onClick={() => finish()} />
    </>} />}
    {inPip && call && createPortal(phase === 'incoming' ? <div className="pip-callview"><div className="pip-ring">
        <Avatar id={call.starter.id} name={call.starter.name} size={56} />
        <div style={{ textAlign: 'center' }}><p className="h3 ellipsis">{call.title}</p><p className="tiny muted">{status}</p></div>
        <div className="row gap-16"><IconButton icon="hangup" variant="end" label="Decline" onClick={() => finish(true)} /><IconButton icon={call.video ? 'video' : 'phone'} variant="mint" label="Answer" onClick={() => void accept()} /></div>
      </div></div>
      : <CallFloat others={others.length ? others : call.members.map(m => ({ id: m.id, name: m.name, stream: null, cameraOff: true, muted: false, state: 'connecting' as const, weak: false }))} video={call.video} local={local} cameraOff={cameraOff} muted={muted} status={status} big={floatBig} onBig={setFloatBig}
          pinned={pinned} onPin={setPinned} speaker={presenter ?? speaker} connected={connected} busy={busy} onMute={toggleMute} onCamera={() => void toggleCamera()} onEnd={() => finish()} />, pip.slots!.call)}
    {/* Full-screen video in this tab (the room's YouTube player): the call floats inside it. */}
    {fsHost && call && connected && !inPip && createPortal(<div className={`fs-call ${floatBig ? 'big' : ''}`}>
      <CallFloat others={others} video={call.video} local={local} cameraOff={cameraOff} muted={muted} status={status} big={floatBig} onBig={setFloatBig}
        pinned={pinned} onPin={setPinned} speaker={presenter ?? speaker} connected={connected} busy={busy} onMute={toggleMute} onCamera={() => void toggleCamera()} onEnd={() => finish()} />
    </div>, fsHost)}
  </CallContext.Provider></VoiceContext.Provider>;
}

type Layout = 'auto' | 'grid' | 'speaker';
/** Pin value meaning "my own picture" (picture-in-picture lets you make yourself the big one). */
const SELF = '__self';
/** Live games on a call: everyone's face in a grid above the game, with mute / camera / hang up, so it feels like
 *  playing together in one room instead of the call hiding in a corner. */
export function GameFaces() {
  const c = useContext(CallContext);
  const { setInGame } = c; const on = c.faces.length > 1;
  useEffect(() => { if (!on) return; setInGame(true); return () => setInGame(false); }, [on, setInGame]);
  if (!on) return null;
  const n = c.faces.length;
  return <div className={`game-faces n${Math.min(n, 6)}`} role="group" aria-label="Everyone on the call">
    <div className="game-faces-grid">{c.faces.map(f => <GameFace key={f.id} f={f} />)}</div>
    <div className="game-faces-bar">
      <span className="tiny muted row gap-4"><span className="live-dot" />{c.status}</span>
      <span className="grow" />
      <IconButton size="sm" icon={c.muted ? 'micOff' : 'mic'} variant={c.muted ? 'on' : undefined} label={c.muted ? 'Unmute' : 'Mute'} onClick={c.toggleMute} />
      {c.video && <IconButton size="sm" icon={c.cameraOff ? 'videoOff' : 'video'} variant={c.cameraOff ? 'on' : undefined} label={c.cameraOff ? 'Turn camera on' : 'Turn camera off'} onClick={c.toggleCamera} />}
      <IconButton size="sm" icon="hangup" variant="end" label="End call" onClick={c.hangup} />
    </div>
  </div>;
}
function GameFace({ f }: { f: Face }) {
  const show = !!f.stream && !f.cameraOff && f.stream.getVideoTracks().length > 0;
  const speaking = useVoice(f.self ? '' : f.id);
  return <div className={`game-face ${speaking ? 'speaking' : ''} ${f.self ? 'self' : ''}`}>
    {show ? <VideoEl stream={f.stream!} muted /> : <span className="center" style={{ position: 'absolute', inset: 0 }}><Avatar id={f.id} name={f.name} size={44} /></span>}
    <span className="game-face-name">{f.self ? 'You' : firstName(f.name)}{f.muted && <Icon name="micOff" size={12} />}</span>
  </div>;
}
/** Widest a tile can be so `rows` rows of 16:10 tiles fit between the call's top bar and its buttons. */
const FIT_W = (rows: number, ratio = 1.6) => `calc((100dvh - 172px - ${(rows - 1) * 10}px) / ${rows} * ${ratio})`;
export function Stage({ others, connected, video, title, status, ringing, layout = 'auto', pinned = null, onPin, speaker = null }: { others: PeerView[]; connected: boolean; video: boolean; title: string; status: string; ringing: CallPeer[]; layout?: Layout; pinned?: string | null; onPin?: (id: string | null) => void; speaker?: string | null }) {
  if (!connected || !others.length) return <div className="call-stage"><div className="col gap-16" style={{ alignItems: 'center' }}>
    <div className="stack ring">{(others.length ? others : ringing).slice(0, 4).map(p => <Avatar key={p.id} id={p.id} name={p.name} size={104} />)}</div>
    <p className="title">{title}</p><p className="muted">{status}</p></div></div>;
  const n = others.length;
  // Two people: exactly as before. Groups: grid up to 6 others, speaker view above that or when someone is pinned.
  const pin = n >= 2 && onPin ? (id: string) => onPin(pinned === id ? null : id) : undefined;
  const speakerView = n >= 2 && (layout === 'speaker' || (layout === 'auto' && (n > 6 || !!pinned)));
  if (speakerView) {
    const spot = others.find(p => p.id === pinned) || others.find(p => p.id === speaker) || others[0];
    const rest = others.filter(p => p !== spot);
    return <div className="call-stage speaker-view">
      <div className="spot"><PeerTile p={spot} video={video} pinned={pinned === spot.id} onPin={pin ? () => pin(spot.id) : undefined} /></div>
      <div className="call-strip" aria-label="Everyone else · click to make big">
        {rest.map(p => <button key={p.id} className="strip-btn" onClick={() => onPin?.(p.id)} aria-label={`Make ${firstName(p.name)} big`} title="Make this the big picture"><PeerTile p={p} video={video} /></button>)}
      </div>
    </div>;
  }
  const cols = n === 1 ? 1 : n <= 4 ? 2 : 3;
  const ordered = pinned ? [...others.filter(p => p.id === pinned), ...others.filter(p => p.id !== pinned)] : others;
  return <div className={`call-stage${n === 1 ? ' solo' : ''}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, ${n === 1 ? `min(1800px, 100%, ${FIT_W(1, 16 / 9)})` : `min(900px, ${FIT_W(Math.ceil(n / cols))})`}))` }}>
    {ordered.map(p => <PeerTile key={p.id} p={p} video={video} pinned={pinned === p.id} onPin={pin ? () => pin(p.id) : undefined} />)}
  </div>;
}
function PeerTile({ p, video, pinned, onPin }: { p: PeerView; video: boolean; pinned?: boolean; onPin?: () => void }) {
  const speaking = useVoice(p.id);
  const showVideo = video && !!p.stream && !p.cameraOff && p.stream.getVideoTracks().length > 0;
  // Width / height of their picture once its first frame is here (0 before). Until then their photo covers the
  // tile (and then fades away), so it never flashes black; a tall picture (a phone held upright) gets a tall tile
  // instead of black bars.
  // (A picture that is already running, e.g. when the call view is minimised and this tile is drawn anew, shows at once.)
  const [ratio, setRatio] = useState(() => { const t = showVideo ? p.stream!.getVideoTracks()[0] : null; const q = t && !t.muted ? t.getSettings() : null; return q?.width && q.height ? q.width / q.height : 0; });
  useEffect(() => { if (!showVideo) setRatio(0); }, [showVideo]);
  const live = showVideo && ratio > 0;
  const tall = live && ratio < 0.9 && !p.screen;
  return <div className={`tile ${speaking ? 'speaking' : ''}${tall ? ' tall' : ''}${p.screen && live ? ' screen' : ''}`} style={tall ? { '--ar': ratio } as React.CSSProperties : undefined}>
    {showVideo && <VideoEl stream={p.stream!} muted remote onPicture={setRatio} veiled={!live} />}
    <div className={`tile-wait${live ? ' gone' : ''}`}><Avatar id={p.id} name={p.name} size={92} /><span className="small muted">{p.state === 'connected' ? (showVideo ? 'Starting video…' : video ? 'Camera off' : 'On the call') : p.state === 'reconnecting' ? 'Reconnecting…' : 'Connecting…'}</span></div>
    <span className="name">{p.muted && <Icon name="micOff" size={13} />}{firstName(p.name)}{p.screen ? '’s screen' : ''}</span>
    {p.weak && p.state === 'connected' && <span className="tile-net"><i />Weak connection</span>}
    {onPin && <button className={`float-pin tile-pin ${pinned ? 'on' : ''}`} onClick={onPin} aria-label={pinned ? `Unpin ${firstName(p.name)}` : `Pin ${firstName(p.name)} as the big picture`} title={pinned ? 'Unpin' : 'Pin as the big picture'}><Icon name="star" size={14} fill={pinned} /></button>}
  </div>;
}
/** Away from the call's room: a small pill you can drag anywhere (it remembers where you put it). */
function MiniCall({ others, spotId, onPin, self, status, title, onOpen, controls }: { others: PeerView[]; spotId?: string | null; onPin?: (id: string | null) => void; self: MediaStream | null; status: string; title: string; onOpen: () => void; controls: React.ReactNode }) {
  const hasVideo = (p: PeerView) => !!p.stream && !p.cameraOff && p.stream.getVideoTracks().length > 0;
  // The big picture follows whoever is talking (or the face you tapped); with 2 people it's simply the other person.
  const first = others.find(p => p.id === spotId && hasVideo(p)) || others.find(hasVideo);
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => { try { return JSON.parse(localStorage.getItem('ourspace.callPill') || 'null'); } catch { return null; } });
  // Drag from anywhere on the pill (its buttons too): it only counts as a drag after moving 6 px, so a plain tap
  // still mutes / opens / hangs up, and the click that ends a drag is swallowed.
  const drag = useRef<{ x0: number; y0: number; dx: number; dy: number; moved: boolean; id: number } | null>(null);
  const justDragged = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const clamp = (x: number, y: number) => { const el = box.current; const w = el?.offsetWidth || 260, h = el?.offsetHeight || 60; return { x: Math.max(8, Math.min(window.innerWidth - w - 8, x)), y: Math.max(8, Math.min(window.innerHeight - h - 8, y)) }; };
  useEffect(() => { const fit = () => setPos(p => (p ? clamp(p.x, p.y) : p)); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit); }, []);
  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const r = box.current!.getBoundingClientRect();
    drag.current = { x0: e.clientX, y0: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false, id: e.pointerId };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return;
    if (!d.moved) { if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return; d.moved = true; try { box.current?.setPointerCapture(e.pointerId); } catch { /* fine */ } }
    e.preventDefault();
    const next = clamp(e.clientX - d.dx, e.clientY - d.dy); last.current = next; setPos(next);
  };
  const onUp = () => {
    const d = drag.current; drag.current = null; if (!d?.moved) return;
    justDragged.current = true; setTimeout(() => { justDragged.current = false; }, 0);
    if (last.current) { try { localStorage.setItem('ourspace.callPill', JSON.stringify(last.current)); } catch { /* fine */ } }
  };
  const onClickCapture = (e: React.MouseEvent) => { if (justDragged.current) { e.stopPropagation(); e.preventDefault(); } };
  return <div ref={box} className={`call-pill glass ${pos ? 'moved' : ''}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onClickCapture={onClickCapture}
    style={{ ...(first ? { flexDirection: 'column', alignItems: 'stretch', borderRadius: 24, padding: 8, width: 240 } : {}), ...(pos ? { left: pos.x, top: pos.y, right: 'auto', bottom: 'auto' } : {}) }}>
    <span className="pill-grip" aria-hidden="true" title="Drag to move" />
    {first && <button className="tile" style={{ aspectRatio: '16 / 10', borderRadius: 18 }} onClick={onOpen} aria-label="Open the call"><VideoEl stream={first.stream!} muted remote />{self && <span className="pill-self"><VideoEl stream={self} muted /></span>}</button>}
    {others.length >= 2 && <div className="pill-faces" aria-label="Everyone on the call · tap a face to make it big">
      {others.slice(0, 6).map(p => <PillFace key={p.id} p={p} big={first?.id === p.id} onPick={() => onPin?.(p.id)} />)}
      {others.length > 6 && <span className="pill-more">+{others.length - 6}</span>}
    </div>}
    <div className="row gap-8" style={first ? { padding: '4px 4px 0 8px' } : undefined}>
      <button className="grow row gap-8" onClick={onOpen} style={{ textAlign: 'left', minWidth: 0 }}><span className="live-dot" /><span className="col gap-4" style={{ minWidth: 0 }}><span className="small ellipsis" style={{ fontWeight: 600 }}>{title}</span><span className="tiny muted">{status}</span></span></button>
      {controls}
    </div>
  </div>;
}
function PillFace({ p, big, onPick }: { p: PeerView; big: boolean; onPick: () => void }) {
  const speaking = useVoice(p.id);
  return <button className={`pill-face ${speaking ? 'speaking' : ''} ${big ? 'big' : ''}`} onClick={onPick} aria-label={`Make ${firstName(p.name)} big`} title={firstName(p.name)}><Avatar id={p.id} name={p.name} size={30} /></button>;
}
function VideoEl({ stream, muted, remote, onPicture, veiled }: { stream: MediaStream; muted?: boolean; remote?: boolean; /** Loaded and playing but not drawn yet. */ veiled?: boolean; /** Called with width / height when the first frame arrives and when the picture's shape changes. */ onPicture?: (ratio: number) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const tell = useRef(onPicture); tell.current = onPicture;
  useEffect(() => { if (ref.current && ref.current.srcObject !== stream) { ref.current.srcObject = stream; void ref.current.play().catch(() => {}); }
    // Safari: the picture can arrive after the voice; nudge playback again whenever a track is added.
    const v = ref.current; const again = () => { void v?.play().catch(() => {}); };
    stream.addEventListener('addtrack', again); v?.addEventListener('loadedmetadata', again);
    return () => { stream.removeEventListener('addtrack', again); v?.removeEventListener('loadedmetadata', again); };
  }, [stream]);
  // Say when the first frame is here, and its shape (the tile shows the person's photo until then).
  useEffect(() => {
    const v = ref.current; if (!v || !tell.current) return;
    const frame = () => { if (v.videoWidth && v.videoHeight) tell.current?.(v.videoWidth / v.videoHeight); };
    frame(); v.addEventListener('loadeddata', frame); v.addEventListener('resize', frame);
    return () => { v.removeEventListener('loadeddata', frame); v.removeEventListener('resize', frame); };
  }, [stream]);
  // Safari: the other person's video floats by itself when you leave the tab.
  return <video ref={ref} autoPlay playsInline muted={muted} style={veiled ? { visibility: 'hidden' } : undefined} data-remote={remote ? '' : undefined} {...(remote ? { autopictureinpicture: '' } : {})} />;
}
/** The floating call: one big face (pinned, or whoever is speaking) or everyone. Used in picture-in-picture and over full-screen video. */
export function CallFloat({ others, video, local, cameraOff, muted, status, big, onBig, pinned, onPin, speaker, connected, busy, onMute, onCamera, onEnd }: {
  others: PeerView[]; video: boolean; local: MediaStream | null; cameraOff: boolean; muted: boolean; status: string; big: boolean; onBig: (v: boolean) => void;
  pinned: string | null; onPin: (id: string | null) => void; speaker: string | null; connected: boolean; busy: boolean; onMute: () => void; onCamera: () => void; onEnd: () => void;
}) {
  const hasSelf = !!local && !cameraOff;
  const selfBig = pinned === SELF && hasSelf;
  const spot = selfBig ? null : others.find(p => p.id === pinned) || others.find(p => p.id === speaker) || others[0];
  const selfTile = (onClick?: () => void) => hasSelf ? <div className={`float-tile self ${onClick ? 'pick' : ''}`} onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} aria-label={onClick ? 'Make your picture big' : undefined} onKeyDown={onClick ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}><VideoEl stream={local!} muted /><span className="name">You{muted && <Icon name="micOff" size={11} />}</span></div> : null;
  // "Everyone": one big picture you choose (tap any small one to swap it in, yourself included) and the rest small.
  const smalls = big ? [...others.filter(p => p !== spot)] : [];
  return <div className={`call-float ${big ? 'big focus' : 'small'}`}>
    <div className="float-stage">
      {selfBig ? selfTile() : spot ? <FloatTile p={spot} video={video} pinned={pinned === spot.id} speaking={speaker === spot.id} /> : null}
    </div>
    {big && (smalls.length > 0 || hasSelf) && <div className="float-strip" aria-label="Tap a picture to make it big">
      {smalls.map(p => <FloatTile key={p.id} p={p} video={video} pinned={false} speaking={speaker === p.id} onPick={() => onPin(p.id)} />)}
      {!selfBig && selfTile(() => onPin(SELF))}
      {selfBig && others.map(p => <FloatTile key={p.id} p={p} video={video} pinned={false} speaking={speaker === p.id} onPick={() => onPin(p.id)} />)}
    </div>}
    <div className="float-bar">
      <span className="grow tiny ellipsis"><span className="live-dot" /> {status}</span>
      {connected && <IconButton size="sm" icon={muted ? 'micOff' : 'mic'} variant={muted ? 'on' : undefined} label={muted ? 'Unmute' : 'Mute'} onClick={onMute} />}
      {connected && video && <IconButton size="sm" icon={cameraOff ? 'videoOff' : 'video'} variant={cameraOff ? 'on' : undefined} label={cameraOff ? 'Turn camera on' : 'Turn camera off'} disabled={busy} onClick={onCamera} />}
      <IconButton size="sm" icon={big ? 'down' : 'users'} label={big ? 'Show only the big picture' : 'Show everyone and choose who is big'} onClick={() => onBig(!big)} />
      <IconButton size="sm" icon="hangup" variant="end" label="End call" onClick={onEnd} />
    </div>
  </div>;
}
function FloatTile({ p, video, pinned, speaking, onPin, onPick }: { p: PeerView; video: boolean; pinned: boolean; speaking: boolean; onPin?: () => void; onPick?: () => void }) {
  const showVideo = video && p.stream && !p.cameraOff && p.stream.getVideoTracks().length > 0;
  return <div className={`float-tile ${speaking ? 'speaking' : ''} ${onPick ? 'pick' : ''}`} onClick={onPick} role={onPick ? 'button' : undefined} tabIndex={onPick ? 0 : undefined} aria-label={onPick ? `Make ${firstName(p.name)} big` : undefined} onKeyDown={onPick ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(); } } : undefined}>
    {/* A soft, blurred copy fills the sides when a phone's tall picture sits in a wide window (nothing is cropped). */}
    {showVideo && <div className="float-fill" aria-hidden="true"><VideoEl stream={p.stream!} muted /></div>}
    {showVideo ? <VideoEl stream={p.stream!} muted /> : <Avatar id={p.id} name={p.name} size={52} />}
    <span className="name">{p.muted && <Icon name="micOff" size={11} />}{firstName(p.name)}{pinned && ' · pinned'}</span>
    {onPin && <button className={`float-pin ${pinned ? 'on' : ''}`} onClick={onPin} aria-label={pinned ? `Unpin ${firstName(p.name)}` : `Pin ${firstName(p.name)} as the big face`}><Icon name="star" size={13} fill={pinned} /></button>}
  </div>;
}
/** Remote voices play through hidden audio elements so they keep going when the call window is minimised. */
function RemoteAudio({ stream, sinkId }: { stream: MediaStream | null; sinkId: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => { if (ref.current && stream && ref.current.srcObject !== stream) { ref.current.srcObject = stream; void ref.current.play().catch(() => {}); }  }, [stream]);
  // The chosen speaker ('' = the computer's default). Only some browsers can choose (Chrome, Edge).
  useEffect(() => { const el = ref.current as (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | null; if (el?.setSinkId && canPickSpeaker) void el.setSinkId(sinkId).catch(() => {}); }, [sinkId]);
  return <audio ref={ref} autoPlay />;
}
/** Call sounds, made in the browser (no audio files): soft bell-like notes — a rising phrase when someone calls,
 *  a quiet two-note hum while you wait, a short "up" when the call connects and a "down" when it ends. */
let toneCtx: AudioContext | null = null;
function tones() {
  try { if (!toneCtx || toneCtx.state === 'closed') toneCtx = new AudioContext(); void toneCtx.resume().catch(() => {}); return toneCtx; } catch { return null; }
}
type Note = [hz: number, at: number, length: number];
function bells(ctx: AudioContext, notes: Note[], peak: number, out: AudioNode) {
  const t0 = ctx.currentTime + 0.03;
  for (const [hz, at, length] of notes) {
    const g = ctx.createGain(); g.connect(out);
    g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(peak, t0 + at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + length);
    // The note and two quiet overtones: rounder than a plain beep.
    for (const [times, share] of [[1, 1], [2, 0.26], [3, 0.07]]) { const o = ctx.createOscillator(); const og = ctx.createGain(); og.gain.value = share; o.frequency.value = hz * times; o.connect(og); og.connect(g); o.start(t0 + at); o.stop(t0 + at + length + 0.05); }
  }
}
function chime(notes: Note[], peak: number) { const ctx = tones(); if (ctx) bells(ctx, notes, peak, ctx.destination); }
function looping(notes: Note[], everyMs: number, peak: number) {
  const ctx = tones(); if (!ctx) return { stop() {} };
  const out = ctx.createGain(); out.connect(ctx.destination);
  let stopped = false; let timer: ReturnType<typeof setTimeout>;
  const again = () => { if (stopped) return; bells(ctx, notes, peak, out); timer = setTimeout(again, everyMs); };
  again();
  // Stopping fades what is still ringing (answering mid-phrase shouldn't leave it playing).
  return { stop() { if (stopped) return; stopped = true; clearTimeout(timer); try { out.gain.setTargetAtTime(0, ctx.currentTime, 0.03); } catch { /* closed */ } setTimeout(() => { try { out.disconnect(); } catch { /* gone */ } }, 300); } };
}
const ringtone = () => looping([[659.25, 0, 0.9], [830.61, 0.17, 0.9], [987.77, 0.34, 0.9], [1318.51, 0.51, 1.3], [987.77, 1.05, 0.7], [1318.51, 1.22, 1.4]], 3000, 0.09);
const ringback = () => looping([[440, 0, 1.2], [554.37, 0.03, 1.2]], 3200, 0.045);
const connectSound = () => chime([[587.33, 0, 0.5], [880, 0.11, 0.8]], 0.07);
const endSound = () => chime([[659.25, 0, 0.4], [440, 0.13, 0.7]], 0.06);
