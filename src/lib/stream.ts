/** Live stream links of games (almost always YouTube). */

/** The YouTube video id of a watch / live / shorts / youtu.be / embed link, or null. */
export function youtubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www\.|m\.)/, "");
  const ok = (id: string | null | undefined) => (id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null);
  if (host === "youtu.be") return ok(u.pathname.split("/")[1]);
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") return ok(u.searchParams.get("v"));
    const m = u.pathname.match(/^\/(live|shorts|embed)\/([^/?#]+)/);
    return ok(m?.[2]);
  }
  return null;
}

/** Privacy-friendly embed URL of a YouTube link, or null when it can't be embedded (e.g. a channel link). */
export function youtubeEmbedUrl(url: string | null | undefined): string | null {
  const id = youtubeId(url);
  return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1` : null;
}

/** "YouTube", "Facebook", … or the host name, for the link's label. */
export function streamSite(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^(www\.|m\.)/, "");
    if (host === "youtu.be" || host.endsWith("youtube.com")) return "YouTube";
    if (host.endsWith("facebook.com") || host === "fb.watch") return "Facebook";
    if (host.endsWith("twitch.tv")) return "Twitch";
    return host;
  } catch {
    return "link";
  }
}

/** Validates a link typed by a user: empty is allowed (= remove), otherwise a https:// URL. */
export function cleanStreamUrl(raw: string): { url: string | null } | { error: string } {
  const v = raw.trim();
  if (!v) return { url: null };
  const withScheme = /^[a-z]+:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "https:") return { error: "Linkul trebuie să înceapă cu https://" };
    if (withScheme.length > 500) return { error: "Linkul este prea lung." };
    return { url: u.toString() };
  } catch {
    return { error: "Linkul nu este valid." };
  }
}
