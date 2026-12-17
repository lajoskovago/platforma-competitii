/** A full basketball court drawn with thin lines (#E2E8F0 by default), as a quiet background accent. */
export function CourtLines({ className = "", color = "#E2E8F0" }: { className?: string; color?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 940 500" fill="none" stroke={color} strokeWidth="4" className={className} preserveAspectRatio="xMidYMid slice">
      <rect x="10" y="10" width="920" height="480" rx="6" />
      <line x1="470" y1="10" x2="470" y2="490" />
      <circle cx="470" cy="250" r="60" />
      <circle cx="470" cy="250" r="20" />
      {/* left half */}
      <rect x="10" y="170" width="190" height="160" />
      <circle cx="200" cy="250" r="60" />
      <path d="M10 30 H 150 A 237 237 0 0 1 150 470 H 10" />
      <circle cx="62" cy="250" r="9" />
      {/* right half */}
      <rect x="740" y="170" width="190" height="160" />
      <circle cx="740" cy="250" r="60" />
      <path d="M930 30 H 790 A 237 237 0 0 0 790 470 H 930" />
      <circle cx="878" cy="250" r="9" />
    </svg>
  );
}
