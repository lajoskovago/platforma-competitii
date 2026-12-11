import { APP_NAME } from "@/lib/brand";

/** The ball mark (concept A): navy ball, yellow seams, red seam on top. */
export function BrandMark({ size = 32, ring = false, className }: { size?: number; ring?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={className}>
      <circle cx="50" cy="50" r="46" fill="#0a2a66" stroke={ring ? "#ffc21a" : "none"} strokeWidth={ring ? 5 : 0} />
      <path d="M50 4 C 30 30, 30 70, 50 96 M50 4 C 70 30, 70 70, 50 96 M4 50 H 96" fill="none" stroke="#ffc21a" strokeWidth="6" />
      <path d="M14 22 C 40 34, 60 34, 86 22" fill="none" stroke="#d21f2a" strokeWidth="6" />
    </svg>
  );
}

/** Mark + two-line condensed wordmark. `tone="light"` for dark backgrounds. */
export function BrandLogo({ size = 34, tone = "dark" }: { size?: number; tone?: "dark" | "light" }) {
  const [first, ...rest] = APP_NAME.split(" ");
  return (
    <span className="flex min-w-0 items-center gap-2">
      <BrandMark size={size} ring={tone === "light"} className="shrink-0" />
      <span
        className={`font-display text-lg leading-[0.95] font-extrabold tracking-wide uppercase ${
          tone === "light" ? "text-white" : "text-brand-900"
        }`}
      >
        {first}
        <br />
        {rest.join(" ")}
      </span>
    </span>
  );
}

/** Thin blue / yellow / red stripe under headers. */
export function TricolourStripe() {
  return (
    <div className="flex h-1" aria-hidden="true">
      <div className="flex-1 bg-brand-600" />
      <div className="flex-1 bg-accent-400" />
      <div className="flex-1 bg-live-600" />
    </div>
  );
}
