-- Club page style and TikTok link.
-- * clubs.page_style: 'classic' (FiveCourt layout in the club's colours) or 'sport' (sports-magazine
--   look: colour bar header, condensed uppercase headings, tinted photo tiles, partners strip, club footer).
-- * clubs.tiktok: the club's TikTok link, next to Facebook / Instagram / YouTube.

alter table public.clubs
  add column page_style text not null default 'classic' check (page_style in ('classic', 'sport')),
  add column tiktok text;

create or replace view public.public_clubs as
  select cl.id, cl.name, cl.city, cl.slug, cl.region, cl.logo_path, cl.cover_path, cl.about, cl.founded,
         cl.website, cl.facebook, cl.instagram, cl.youtube, cl.contact_email, cl.contact_phone,
         cl.recruit_on, cl.recruit_text, cl.recruit_contact, cl.page_updated_at,
         cl.color_primary, cl.color_accent, cl.page_sections, cl.page_style, cl.tiktok
    from public.clubs cl;
