import { useEffect, useState } from 'react';
import { useSpace } from '../lib/space';
import { useAvatarUrl } from '../lib/avatars';
import { backendUrl } from '../lib/account';
import { unblockUser, useBlocked } from '../lib/safety';
import { Avatar, Button, Notice, Sheet, useConfirm, useToast } from '../components/ui';
import { Icon, IconName } from '../components/Icon';
import { FeedbackSheet } from '../components/Feedback';
import { LinkSheet } from '../components/LinkSheet';
import { enableNotifications } from '../lib/webNotify';
import { Billing, dayText, getBilling, partnerLink, planLine, removePartner } from '../lib/billing';

export default function You() {
  const space = useSpace();
  const toast = useToast();
  const confirm = useConfirm();
  const blocked = useBlocked(space.api);
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(space.user.name);
  const [error, setError] = useState('');
  const [perm, setPerm] = useState(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
  const [del, setDel] = useState(false); const [typed, setTyped] = useState('');
  const [linking, setLinking] = useState(false);
  const [feedback, setFeedback] = useState(false);
  const [blockedOpen, setBlockedOpen] = useState(false);
  useEffect(() => setName(space.user.name), [space.user.name]);
  const [billing, setBilling] = useState<Billing | null>(null);
  useEffect(() => { getBilling(space.api).then(setBilling).catch(() => {}); }, [space.api]);
  const row = (icon: IconName, title: string, sub: string, action?: React.ReactNode, href?: string) => {
    const body = <><span className="center" style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(255,255,255,.06)', flex: 'none' }}><Icon name={icon} /></span><span className="grow"><span className="h3" style={{ display: 'block' }}>{title}</span><span className="small muted">{sub}</span></span>{action}</>;
    return href ? <a className="list-row" href={href} target="_blank" rel="noreferrer" style={{ color: 'var(--text)' }}>{body}<Icon name="fwd" size={16} /></a> : <div className="list-row">{body}</div>;
  };
  // Profile picture: centre square, 320 px JPEG. Removing it brings your initials back.
  const myPhoto = useAvatarUrl(space.user.id);
  const [photoBusy, setPhotoBusy] = useState(false);
  const savePhoto = async (file: File | null) => {
    setPhotoBusy(true);
    try {
      if (!file) { await space.setPhoto(null); toast('Picture removed'); return; }
      const bmp = await createImageBitmap(file);
      const side = Math.min(bmp.width, bmp.height), c = document.createElement('canvas'); c.width = 320; c.height = 320;
      c.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 320, 320); bmp.close?.();
      await space.setPhoto(c.toDataURL('image/jpeg', 0.82).split(',')[1]);
      toast('Picture updated');
    } catch (e) { toast((e as Error).message || 'That picture couldn’t be used. Try another one.', { tone: 'error' }); }
    finally { setPhotoBusy(false); }
  };
  const limits = space.plan.limits;
  return <div className="page narrow">
    <div className="glass window row gap-20" style={{ padding: 28 }}>
      <label className="you-photo" title={myPhoto ? 'Change your picture' : 'Add a picture'} style={{ position: 'relative', cursor: 'pointer', flex: 'none' }}>
        <Avatar id={space.user.id} name={space.user.name} size={72} />
        <span style={{ position: 'absolute', right: -2, bottom: -2, width: 26, height: 26, borderRadius: 13, background: 'var(--lav)', color: 'var(--void)', display: 'grid', placeItems: 'center', border: '2px solid var(--void)' }}><Icon name="camera" size={13} /></span>
        <input type="file" accept="image/*" hidden disabled={photoBusy} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void savePhoto(f); }} />
      </label>
      <div className="grow"><h1 className="title">{space.user.name}</h1><p className="small muted">{space.plan.plan === 'plus' ? 'Denzyy Plus' : 'Free plan'}</p></div>
      <div className="col gap-8">
        <Button variant="secondary" icon="edit" onClick={() => setEdit(true)}>Edit name</Button>
        {myPhoto && <Button variant="ghost" size="sm" disabled={photoBusy} onClick={() => void savePhoto(null)}>Remove picture</Button>}
      </div>
    </div>

    <div className="section-head"><h2 className="h2">Your plan</h2></div>
    <div className="glass panel col gap-16" style={{ padding: 20 }}>
      {billing && billing.status !== 'off' ? <PlusPanel billing={billing} setBilling={setBilling} /> : limits ? <>
        <Usage label="Dens you host" used={space.plan.usage.rooms} max={limits.rooms} />
        <Usage label="Personal playlists" used={space.plan.usage.personalPlaylists} max={limits.personalPlaylists} />
        <p className="small muted">Watching, calls, private chat, games and goals are free. Plus — with unlimited dens and playlists — is coming soon.</p>
      </> : <p className="muted">Plus: unlimited dens and playlists. Thank you for supporting Denzyy.</p>}
    </div>

    <div className="section-head"><h2 className="h2">This browser</h2></div>
    <div className="glass panel list" style={{ padding: 8 }}>
      {row('bell', 'Notifications on this computer', perm === 'granted' ? 'On — calls, messages and join requests show up on this computer, even when Denzyy isn’t open. To turn them off, click the icon left of the address bar → Notifications.' : perm === 'denied' ? 'Off. To turn them on, click the icon left of the address bar → Notifications → Allow, then reload.' : 'Get calls, messages and join requests on this computer, even when Denzyy isn’t open.',
        perm === 'default' ? <Button size="sm" variant="secondary" onClick={async () => { const r = await enableNotifications(space.api, true); setPerm(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission); if (r === 'error') toast('Couldn’t connect notifications. Try again in a moment.', { tone: 'error' }); }}>Turn on</Button> : undefined)}
      {row('phone', 'Bring chats from your phone', 'Scan a QR code with Denzyy on your phone to copy your older private messages here.', <Button size="sm" variant="secondary" onClick={() => setLinking(true)}>Show QR code</Button>)}
      {row('lock', 'Private chat on this browser', 'Messages are end-to-end encrypted. New messages arrive here and on your phone automatically.')}
    </div>

    <div className="section-head"><h2 className="h2">Safety and help</h2></div>
    <div className="glass panel list" style={{ padding: 8 }}>
      <button className="list-row" style={{ color: 'var(--text)', width: '100%', textAlign: 'left' }} onClick={() => setBlockedOpen(true)}>
        <span className="center" style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(255,255,255,.06)', flex: 'none' }}><Icon name="shield" /></span>
        <span className="grow"><span className="h3" style={{ display: 'block' }}>Blocked members</span><span className="small muted">{blocked.length ? `${blocked.length} ${blocked.length === 1 ? 'person' : 'people'} · no messages or calls either way` : 'No one is blocked'}</span></span>
        <Icon name="fwd" size={16} />
      </button>
      {row('bulb', 'Tell us what should be better', 'An idea, a problem, or something you love', <Button size="sm" variant="secondary" onClick={() => setFeedback(true)}>Write a note</Button>)}
      {row('shield', 'Privacy policy', 'What we keep and why', undefined, `${backendUrl}/privacy`)}
      {row('book', 'Terms', 'The rules for using Denzyy', undefined, `${backendUrl}/terms`)}
      {row('chat', 'Help and support', 'Questions, problems or ideas', undefined, `${backendUrl}/support`)}
    </div>

    <div className="col gap-8" style={{ marginTop: 32, alignItems: 'flex-start' }}>
      <Button variant="secondary" icon="logout" onClick={async () => { if (await confirm({ title: 'Sign out of this browser?', body: 'Chat history saved in this browser stays here encrypted. Your phone isn’t affected.', confirmLabel: 'Sign out' })) await space.signOut(); }}>Sign out</Button>
      <Button variant="quiet-danger" icon="trash" onClick={() => setDel(true)}>Delete account</Button>
    </div>

    {linking && <LinkSheet onClose={() => setLinking(false)} />}
    {feedback && <FeedbackSheet onClose={() => setFeedback(false)} />}
    {blockedOpen && <Sheet title="Blocked members" sub="Everyone you blocked, in any den. They aren’t told when you block or unblock them." onClose={() => setBlockedOpen(false)}>
      {blocked.length ? <div className="list">{blocked.map(b => {
        // The rooms you share with them, so you know who this is.
        const shared = space.rooms.filter(r => r.members.some(m => m.id === b.id)).map(r => r.name);
        return <div key={b.id} className="list-row">
          <Avatar id={b.id} name={b.name} size={40} />
          <span className="grow" style={{ minWidth: 0 }}><span className="h3 ellipsis" style={{ display: 'block' }}>{b.name}</span><span className="small muted">{shared.length ? `In ${shared.slice(0, 2).join(', ')}${shared.length > 2 ? ` and ${shared.length - 2} more` : ''}` : 'Not in any of your dens now'}</span></span>
          <Button size="sm" variant="secondary" onClick={async () => {
            if (!(await confirm({ title: `Unblock ${b.name}?`, body: 'You’ll see their messages again, and you can call each other.', confirmLabel: 'Unblock' }))) return;
            try { await unblockUser(space.api, b.id); toast(`${b.name} is unblocked.`); } catch (e) { toast((e as Error).message || 'Couldn’t unblock. Try again.', { tone: 'error' }); }
          }}>Unblock</Button>
        </div>;
      })}</div> : <p className="muted">No one is blocked. You can block someone from a den’s People tab.</p>}
    </Sheet>}
    {edit && <Sheet title="Your name" sub="The name your people see in dens, chat and calls." onClose={() => setEdit(false)} footer={<Button block onClick={async () => { setError(''); try { await space.setDisplayName(name); setEdit(false); toast('Name saved.'); } catch (e) { setError((e as Error).message); } }}>Save name</Button>}>
      <input aria-label="Your name" className="input" maxLength={30} value={name} onChange={e => setName(e.target.value)} />{error && <Notice tone="error">{error}</Notice>}
    </Sheet>}
    {del && <Sheet title="Delete your account?" sub="This removes your account, the dens you host and your playlists, on every device. It can’t be undone." onClose={() => setDel(false)}
      footer={<Button block variant="danger" disabled={typed !== 'DELETE'} onClick={async () => { try { await space.deleteAccount(); } catch (e) { toast((e as Error).message, { tone: 'error' }); } }}>Delete my account</Button>}>
      <div className="field"><label htmlFor="del">Type DELETE to confirm</label><input id="del" className="input" value={typed} onChange={e => setTyped(e.target.value)} /></div>
    </Sheet>}
  </div>;
}
function Usage({ label, used, max }: { label: string; used: number; max: number }) {
  return <div className="col gap-8"><div className="row between small"><span>{label}</span><span className="muted">{used} of {max}</span></div><div className="bar"><i style={{ width: `${Math.min(100, used / max * 100)}%`, background: used >= max ? 'var(--gold)' : 'var(--lav)' }} /></div></div>;
}

/** Denzyy Plus status once billing is on: trial/plan line, gift codes, and the partner seat. */
function PlusPanel({ billing, setBilling }: { billing: Billing; setBilling: (b: Billing) => void }) {
  const space = useSpace();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function invite() {
    setBusy(true);
    try { const l = await partnerLink(space.api); await navigator.clipboard?.writeText(l.url).catch(() => {}); toast('Invite link copied. Send it to your person; it works for 7 days.'); }
    catch (e) { toast((e as Error).message, { tone: 'error' }); } finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    try { setBilling(await removePartner(space.api)); toast('Removed. You can add someone again from here.'); } catch (e) { toast((e as Error).message, { tone: 'error' }); } finally { setBusy(false); }
  }
  return <>
    <p style={{ fontWeight: 600 }}>{planLine(billing)}</p>
    {billing.status === 'expired' && <p className="small muted">Your dens, chats and moments are still here. Get Denzyy Plus in the app to keep watching, calling and playing together.</p>}
    {billing.canAddPartner && (billing.partner
      ? <div className="row gap-12"><p className="grow small">Your person: <b>{billing.partner.name}</b>{billing.partnerChangeAfter ? <span className="muted"> · can change after {dayText(billing.partnerChangeAfter)}</span> : null}</p><Button size="sm" variant="secondary" busy={busy} onClick={() => void remove()}>Remove</Button></div>
      : <div className="row gap-12"><p className="grow small">Your plan covers one more person.</p><Button size="sm" busy={busy} onClick={() => void invite()}>Add your person</Button></div>)}
    <a className="small" href={`${import.meta.env.BASE_URL.replace(/\/$/, '')}/redeem`}>Have a gift code? Redeem it →</a>
  </>;
}
