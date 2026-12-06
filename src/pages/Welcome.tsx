// Sign-in page: one calm screen. A plain headline, one sentence, Google and Apple buttons, and three facts.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wordmark } from '../components/Brand';
import { Notice } from '../components/ui';
import { ANDROID_LIVE, ANDROID_URL } from '../components/GetApp';
import { appleSignIn, backendUrl, renderGoogleButton } from '../lib/account';
import { useSpace } from '../lib/space';

export default function Welcome() {
  const space = useSpace();
  const slot = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(space.error);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!slot.current) return;
    const width = Math.min(320, slot.current.clientWidth || 300);
    renderGoogleButton(slot.current, async credential => {
      setBusy(true); setError('');
      try { await space.signInWithGoogle(credential); }
      catch (e) { setError((e as Error).message || 'Google sign-in could not be completed. Please try again.'); }
      finally { setBusy(false); }
    }, width).catch(e => setError((e as Error).message));
    // Render Google's button once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const apple = async () => {
    setError('');
    try {
      const r = await appleSignIn();
      if (!r) return;
      setBusy(true);
      await space.signInWithApple(r.identityToken, r.fullName);
    } catch (e) { setError((e as Error).message || 'Apple sign-in could not be completed. Please try again.'); }
    finally { setBusy(false); }
  };

  return <div className="w-page">
    <div className="w-glow" aria-hidden="true" />
    <header className="w-top">
      <Link to="/" aria-label="Denzyy home" style={{ textDecoration: 'none' }}><Wordmark size={20} /></Link>
      {ANDROID_LIVE ? <a className="w-link" href={ANDROID_URL} target="_blank" rel="noreferrer">Get the Android app</a>
        : <span className="w-link w-soon">Android app <em>coming soon</em></span>}
    </header>

    <div className="w-body">
    <main className="w-main">
      <h1 className="w-title">Watch together,<br />from anywhere.</h1>
      <p className="w-lead">A private den for you and your person. Press play and it plays for both of you, with a call right on top.</p>

      <div className="w-signin">
        <div ref={slot} className="w-google" style={{ opacity: busy ? .4 : 1 }} aria-busy={busy} />
        <button type="button" className="w-apple" onClick={() => void apple()} disabled={busy} style={{ opacity: busy ? .4 : 1 }}>
          <svg width="16" height="19" viewBox="0 0 814 1000" aria-hidden="true"><path fill="currentColor" d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z"/></svg>
          Continue with Apple
        </button>
        {busy ? <p className="w-note"><span className="spinner" /> Signing you in. The first time can take up to 30 seconds.</p>
          : <p className="w-note">Use the same Google or Apple account as the phone app.</p>}
        {error && <Notice tone="error">{error}</Notice>}
      </div>

      <ul className="w-facts">
        <li><b>In sync</b><span>YouTube anywhere; Netflix, Prime, Hotstar and more on a computer</span></li>
        <li><b>Face to face</b><span>Voice or video while you watch</span></li>
        <li><b>Just you two</b><span>End-to-end encrypted chat, only people you let in</span></li>
      </ul>
    </main>

    {/* One quiet picture of the product: a shared screen with the two of you in the corner. */}
    <figure className="w-shot" aria-hidden="true">
      <div className="w-frame"><span className="w-sun" /><span className="w-hill" /></div>
      <div className="w-faces"><span className="w-face a">A</span><span className="w-face r">R</span></div>
      <figcaption className="w-cap"><span>Playing for both of you</span><span>1:12:40</span></figcaption>
      <div className="w-bar"><i /></div>
    </figure>
    </div>

    <footer className="w-foot">
      <span>For ages 13 and up. Signing in means you agree to the <a href={`${backendUrl}/terms`} target="_blank" rel="noreferrer">Terms</a> and <a href={`${backendUrl}/privacy`} target="_blank" rel="noreferrer">Privacy policy</a>.</span>
      <a href={`${backendUrl}/support`} target="_blank" rel="noreferrer">Help</a>
    </footer>
  </div>;
}
