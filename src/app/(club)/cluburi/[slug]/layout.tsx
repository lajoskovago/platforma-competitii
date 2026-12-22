import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { PrizeReminder } from "@/components/prize-reminder";
import { clubIconUrl, clubShortName } from "@/lib/club-app";
import { clubSections, clubTheme } from "@/lib/club-media";
import { clubLogoUrl } from "@/lib/public-site";
import { sportFonts } from "@/lib/sport-fonts";
import { createSupabasePublic } from "@/lib/supabase/public";
import { getClub } from "../club-data";
import { ClubFooter, ClubHeader, type ClubNavItem } from "./chrome";

export async function generateMetadata({ params }: LayoutProps<"/cluburi/[slug]">): Promise<Metadata> {
  const club = await getClub((await params).slug);
  if (!club) return {};
  const name = club.name ?? "Club";
  return {
    // the club's pages are the club's own site: "Articol · CSM Oradea", not "… — FiveCourt"
    title: { default: name, template: `%s · ${name}` },
    // the club's own installable app (name, colour, logo; opens on the club page)
    manifest: `/cluburi/${club.slug}/app.webmanifest`,
    appleWebApp: { capable: true, title: clubShortName(name), statusBarStyle: "default" },
    icons: {
      icon: [{ url: clubIconUrl(club, 192), type: "image/png", sizes: "192x192" }],
      apple: { url: clubIconUrl(club, 180), sizes: "180x180" },
    },
  };
}

export async function generateViewport({ params }: LayoutProps<"/cluburi/[slug]">): Promise<Viewport> {
  const club = await getClub((await params).slug);
  return { themeColor: clubTheme(club ?? {}).primary };
}

/** A club's pages look like the club's own site/app: its header and footer, no FiveCourt menu. */
export default async function ClubLayout({ children, params }: LayoutProps<"/cluburi/[slug]">) {
  const club = await getClub((await params).slug);
  if (!club) notFound();
  const theme = clubTheme(club);
  const sport = club.page_style === "sport";
  const order = clubSections(club.page_sections);
  const supabase = createSupabasePublic();
  const [{ count: teams }, { count: albums }] = await Promise.all([
    supabase.from("public_teams").select("team_id", { count: "exact", head: true }).eq("club_id", club.id),
    supabase.from("club_albums").select("id", { count: "exact", head: true }).eq("club_id", club.id),
  ]);
  const labels = { news: "Știri", games: "Meciuri", results: "Rezultate", gallery: "Galerie" } as const;
  const ids = { news: "stiri", games: "meciuri", results: "rezultate", gallery: "galerie" } as const;
  const nav: ClubNavItem[] = [
    ...order.filter((k) => k !== "gallery" || (albums ?? 0) > 0).map((k) => ({ id: ids[k], label: labels[k] })),
    ...((teams ?? 0) > 0 ? [{ id: "echipe", label: "Echipe" }] : []),
    { id: "contact", label: "Contact" },
  ];

  return (
    <div
      className={`${sportFonts} ${sport ? "font-sport-body" : ""} flex min-h-dvh flex-col bg-page`}
      style={{ "--club-p": theme.primary, "--club-a": theme.accent } as CSSProperties}
    >
      <PrizeReminder />
      <ClubHeader club={club} logo={clubLogoUrl(club.logo_path)} theme={theme} nav={nav} sport={sport} />
      <main className={`mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8`}>{children}</main>
      <ClubFooter club={club} theme={theme} sport={sport} />
    </div>
  );
}
