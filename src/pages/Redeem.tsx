// /redeem — gift codes (e.g. 3 free months) and partner invites (/redeem?partner=TOKEN).
// Codes are redeemed here on the website because Apple doesn't allow codes typed into the iPhone app to unlock
// features; Plus then works in the apps too, since it belongs to the account.
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSpace } from '../lib/space';
import { Button, Notice } from '../components/ui';
import { Star } from '../components/Brand';
import { Billing, acceptPartner, getBilling, planLine, redeemCode } from '../lib/billing';

export default function Redeem() {
  const space = useSpace();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('partner') || '';
  const [billing, setBilling] = useState<Billing | null>(null);
  const [code, setCode] = useState(params.get('code') || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  useEffect(() => { getBilling(space.api).then(setBilling).catch(() => setBilling({ status: 'off' })); }, [space.api]);
  async function run(action: () => Promise<Billing>, ok: (b: Billing) => string) {
    setBusy(true); setError('');
    try { const b = await action(); setBilling(b); setDone(ok(b)); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  const off = billing?.status === 'off';
  return <div className="page narrow">
    <div className="glass window col gap-20" style={{ padding: 40, marginTop: '8vh', alignItems: 'center', textAlign: 'center' }}>
      <Star size={56} glow />
      {!billing ? <p className="lead">Loading…</p>
        : off ? <><h1 className="title">Denzyy Plus is coming soon</h1><p className="lead">Keep your code. It will work here as soon as Plus opens.</p></>
        : done ? <><h1 className="title">{done}</h1><p className="lead">{planLine(billing)}. It works in the Denzyy apps too.</p><Button onClick={() => nav('/')}>Open Denzyy</Button></>
        : token ? <>
          <h1 className="title">Join their Denzyy Plus</h1>
          <p className="lead">Someone added you as their person. Accept to get everything in Denzyy through their plan, at no cost to you.</p>
          {error && <Notice tone="error">{error}</Notice>}
          <Button busy={busy} onClick={() => void run(() => acceptPartner(space.api, token), b => `You’re on ${b.from?.name ? `${b.from.name}’s` : 'their'} Plus`)}>Accept</Button>
        </> : <>
          <h1 className="title">Redeem a code</h1>
          {planLine(billing) && <p className="muted small">{planLine(billing)}</p>}
          <input aria-label="Gift code" className="input code-input" value={code} maxLength={40} autoComplete="off" spellCheck={false} placeholder="DENZ-XXXX-XXXX"
            onChange={e => setCode(e.target.value.toUpperCase())} onKeyDown={e => { if (e.key === 'Enter' && code.trim()) void run(() => redeemCode(space.api, code), () => 'Your code worked'); }} />
          {error && <Notice tone="error">{error}</Notice>}
          <Button busy={busy} disabled={!code.trim()} onClick={() => void run(() => redeemCode(space.api, code), () => 'Your code worked')}>Redeem</Button>
        </>}
      <Button variant="ghost" onClick={() => nav('/')}>Back home</Button>
    </div>
  </div>;
}
