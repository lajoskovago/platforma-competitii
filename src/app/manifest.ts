import type { MetadataRoute } from "next";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/brand";

/** Makes the site installable ("Add to Home Screen"), required for push on iPhone. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: "Competiții",
    description: APP_DESCRIPTION,
    // public home for visitors, the app for logged-in users (see /start)
    start_url: "/start",
    scope: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#0a2a66",
    lang: "ro",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
