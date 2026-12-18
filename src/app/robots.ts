import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site-url";

/** Search engines: the public site yes; the logged-in app, scoresheets and APIs no. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const origin = await siteOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/admin",
        "/foaie",
        "/foaie-test",
        "/meci/",
        "/meciuri",
        "/echipe",
        "/jucatori",
        "/cont",
        "/club",
        "/nominalizari",
        "/decont",
        "/raport",
        "/teste",
        "/impersonare",
        "/login",
        "/am-uitat-parola",
        "/auth/",
        "/mentenanta.html",
        "/echipa/*/calendar",
      ],
    },
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
