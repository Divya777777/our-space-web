// The Denzyy Fort mark (a roof over three z's) and the lowercase "denzyy" wordmark. Ink, one colour: it follows the
// text colour (white on the dark app). Below ~26 px the simpler mark (roof over one z) is used so it stays crisp.
export function Star({ size = 28, glow = false, color = 'var(--text)' }: { size?: number; glow?: boolean; color?: string }) {
  const style = glow ? { filter: 'drop-shadow(0 0 18px rgba(200,182,255,.45))' } : undefined;
  if (size <= 26) return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={style}>
    <polyline points="8,30 32,9 56,30" fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M21 38 H43 L21 56 H43" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={style}>
    <polyline points="8,32 32,11 56,32" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M12 42 H23 L12 54 H23" fill="none" stroke={color} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" transform="rotate(-8 17.5 48)" />
    <path d="M26.5 40 H37.5 L26.5 52 H37.5" fill="none" stroke={color} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M41 42 H52 L41 54 H52" fill="none" stroke={color} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" transform="rotate(8 46.5 48)" />
  </svg>;
}
export function Wordmark({ size = 22 }: { size?: number }) {
  return <span className="row" style={{ gap: size * 0.4 }} aria-label="Denzyy">
    <Star size={size * 1.25} />
    <span style={{ fontSize: size, fontWeight: 700, letterSpacing: '-0.04em', color: 'var(--text)', lineHeight: 1 }}>denzyy</span>
  </span>;
}
