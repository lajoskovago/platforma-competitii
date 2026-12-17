import type { MetadataRoute } from "next";
import { APP_DESCRIPTION, APP_NAME, THEME_COLOR } from "@/lib/brand";

/** Makes the site installable ("Add to Home Screen"), required for push on iPhone. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: APP_DESCRIPTION,
    // public home for visitors, the app for logged-in users (see /start)
    start_url: "/start",
    scope: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: THEME_COLOR,
    lang: "ro",
    icons: [
      { src: "/brand/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
