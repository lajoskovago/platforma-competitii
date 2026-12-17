import Image from "next/image";
import { APP_NAME } from "@/lib/brand";
import logo from "../../public/brand/fivecourt-logo-full.png";
import logoLight from "../../public/brand/fivecourt-logo-full-light.png";
import logoWhite from "../../public/brand/fivecourt-logo-full-white.png";
import mark from "../../public/brand/fivecourt-icon.png";
import markLight from "../../public/brand/fivecourt-icon-light.png";

/** The FiveCourt ball. `tone="light"` for dark backgrounds (navy parts in white). */
export function BrandMark({ size = 32, tone = "dark", className }: { size?: number; tone?: "dark" | "light"; className?: string }) {
  return (
    <Image
      src={tone === "light" ? markLight : mark}
      alt=""
      aria-hidden
      width={size}
      height={size}
      className={className}
      priority
    />
  );
}

/**
 * The horizontal FiveCourt lockup (ball + wordmark, "Five" navy, "Court" orange); `size` = height in px.
 * `tone="light"`: navy parts in white (dark backgrounds); `tone="white"`: all white (footer).
 */
export function BrandLogo({ size = 32, tone = "dark" }: { size?: number; tone?: "dark" | "light" | "white" }) {
  const src = tone === "white" ? logoWhite : tone === "light" ? logoLight : logo;
  return (
    <Image
      src={src}
      alt={APP_NAME}
      height={size}
      width={Math.round((size * src.width) / src.height)}
      className="block max-w-full"
      priority
    />
  );
}
