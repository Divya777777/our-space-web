// The Denzyy mark: the original Our Space star in gold, breaking out of a coral-pink "D" (the den), on the night.
// Full colour wherever it appears. Below ~26 px the twinkles and glow are dropped and the D gets a thicker line so it
// stays crisp. Source artwork: design/brand/denzyy-c6/.
import { useId } from 'react';

const STAR = 'M 512 72 C 542.8 424, 600 481.2, 952 512 C 600 542.8, 542.8 600, 512 952 C 481.2 600, 424 542.8, 72 512 C 424 481.2, 481.2 424, 512 72 Z';
const SHINE = 'M 485.6 300.8 C 499.8 444.9, 526.3 471.4, 670.4 485.6 C 526.3 499.8, 499.8 526.3, 485.6 670.4 C 471.4 526.3, 444.9 499.8, 300.8 485.6 C 444.9 471.4, 471.4 444.9, 485.6 300.8 Z';
const TW1 = 'M 784.8 199.6 C 788.5 237.4, 795.4 244.3, 833.2 248 C 795.4 251.7, 788.5 258.6, 784.8 296.4 C 781.1 258.6, 774.2 251.7, 736.4 248 C 774.2 244.3, 781.1 237.4, 784.8 199.6 Z';
const TW2 = 'M 221.6 734.2 C 224.1 759.9, 228.9 764.7, 254.6 767.2 C 228.9 769.7, 224.1 774.5, 221.6 800.2 C 219.1 774.5, 214.3 769.7, 188.6 767.2 C 214.3 764.7, 219.1 759.9, 221.6 734.2 Z';
const D = 'M150 120 H246 A136 136 0 0 1 246 392 H150 Z';

/** `color` is kept for older call sites; the mark is always in its own colours now. */
export function Star({ size = 28, glow = false }: { size?: number; glow?: boolean; color?: string }) {
  const id = useId().replace(/:/g, '');
  const small = size <= 26;
  const style = glow ? { filter: 'drop-shadow(0 0 18px rgba(255,210,77,.35))' } : undefined;
  return <svg width={size} height={size} viewBox="44 44 424 424" aria-hidden="true" style={style}>
    <defs>
      <linearGradient id={`s${id}`} x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="0.3" stopColor="#FFF1B8" /><stop offset="0.7" stopColor="#FFD24D" /><stop offset="1" stopColor="#F5A623" /></linearGradient>
      <radialGradient id={`g${id}`} cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#FFF1B8" stopOpacity="0.6" /><stop offset="0.45" stopColor="#FFD24D" stopOpacity="0.18" /><stop offset="1" stopColor="#FFD24D" stopOpacity="0" /></radialGradient>
      <linearGradient id={`h${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" stopOpacity="0.9" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></linearGradient>
      <linearGradient id={`d${id}`} gradientUnits="userSpaceOnUse" x1="150" y1="120" x2="380" y2="392"><stop offset="0" stopColor="#FF8FB8" /><stop offset="1" stopColor="#FF6F91" /></linearGradient>
      <radialGradient id={`f${id}`} gradientUnits="userSpaceOnUse" cx="250" cy="220" r="300"><stop offset="0" stopColor="#3B2A7A" /><stop offset="1" stopColor="#1A1440" /></radialGradient>
    </defs>
    <path d={D} fill={`url(#f${id})`} stroke={`url(#d${id})`} strokeWidth={small ? 22 : 12} strokeLinejoin="round" />
    <g transform="translate(25.27 23.27) scale(0.45455)">
      {!small && <circle cx="512" cy="512" r="343" fill={`url(#g${id})`} />}
      <path d={STAR} fill={`url(#s${id})`} />
      {!small && <><path d={SHINE} fill={`url(#h${id})`} opacity="0.5" /><path d={TW1} fill="#FFE58A" /><path d={TW2} fill="#FFC94A" /></>}
    </g>
  </svg>;
}
export function Wordmark({ size = 22 }: { size?: number }) {
  return <span className="row" style={{ gap: size * 0.4 }} aria-label="Denzyy">
    <Star size={size * 1.25} />
    <span style={{ fontSize: size, fontWeight: 700, letterSpacing: '-0.04em', color: 'var(--text)', lineHeight: 1 }}>denzyy</span>
  </span>;
}
