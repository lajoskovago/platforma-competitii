/** App icon (concept A ball on navy), drawn with SVG shapes so it renders in ImageResponse. */
export function AppIconArt({ size }: { size: number }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0a2a66",
      }}
    >
      <svg width={size * 0.7} height={size * 0.7} viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="46" fill="#0a2a66" stroke="#ffc21a" strokeWidth="5" />
        <path d="M50 4 C 30 30, 30 70, 50 96 M50 4 C 70 30, 70 70, 50 96 M4 50 H 96" fill="none" stroke="#ffc21a" strokeWidth="6" />
        <path d="M14 22 C 40 34, 60 34, 86 22" fill="none" stroke="#d21f2a" strokeWidth="6" />
      </svg>
    </div>
  );
}
