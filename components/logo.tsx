/** Wicketline logo — ChatGPT Logo A (Siam's pick), recreated as crisp SVG
 *  so the same mark serves website header, favicon, PWA icons and the
 *  Android app icon without binary assets in the repo.
 *  Cream stumps + segmented bails, brass ball, maroon ground. */
export function LogoMark({ size = 36, rounded = true }: { size?: number; rounded?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Wicketline logo"
      style={rounded ? { borderRadius: size * 0.22 } : undefined}>
      <rect width="100" height="100" fill="#5b1220" />
      {/* bails */}
      <g fill="#fae5c4">
        <rect x="27.5" y="21.5" width="3.6" height="2.7" rx="1.2" transform="rotate(-14 29 23)" />
        <rect x="31.8" y="20.4" width="3.6" height="2.7" rx="1.2" transform="rotate(-14 34 22)" />
        <rect x="36.1" y="19.3" width="3.6" height="2.7" rx="1.2" transform="rotate(-14 38 21)" />
        <rect x="40.4" y="18.2" width="3.6" height="2.7" rx="1.2" transform="rotate(-14 42 20)" />
        <rect x="56" y="18.2" width="3.6" height="2.7" rx="1.2" transform="rotate(14 58 20)" />
        <rect x="60.3" y="19.3" width="3.6" height="2.7" rx="1.2" transform="rotate(14 62 21)" />
        <rect x="64.6" y="20.4" width="3.6" height="2.7" rx="1.2" transform="rotate(14 66 22)" />
        <rect x="68.9" y="21.5" width="3.6" height="2.7" rx="1.2" transform="rotate(14 71 23)" />
      </g>
      {/* stumps */}
      <g fill="#fae5c4">
        <rect x="30.5" y="28" width="8" height="45" rx="3.6" transform="rotate(-3 34.5 73)" />
        <rect x="46" y="25" width="9" height="48" rx="4" />
        <rect x="61.5" y="28" width="8" height="31" rx="3.6" transform="rotate(4 65.5 59)" />
      </g>
      {/* brass ball with seam */}
      <circle cx="67" cy="60" r="15.5" fill="#c89444" />
      <g fill="none" stroke="#fae5c4" strokeWidth="1.15" strokeDasharray="2.1 1.7" strokeLinecap="round">
        <path d="M55.5 68.5 Q67 60 78 49.5" />
        <path d="M58 72.5 Q69.5 64.5 80.5 54" />
      </g>
      {/* ground line */}
      <path d="M13 78.5 Q50 69.5 87 78.5 Q50 74.5 13 78.5 Z" fill="#fae5c4" />
    </svg>
  );
}
