import Script from "next/script";

/** Umami Cloud website (not secret: it is in every page anyway). Override with NEXT_PUBLIC_UMAMI_ID. */
const WEBSITE_ID = process.env.NEXT_PUBLIC_UMAMI_ID ?? "87c116bf-a954-459e-80c9-1647ca7cc97b";

/**
 * Before anything leaves the browser: ids in addresses become ":id" (a game, team, player or
 * user is never sent), query strings and #hashes are dropped (by the script options), and
 * page titles are not sent (app pages can carry a player's or user's name).
 */
const BEFORE_SEND = `window.fcUmamiBeforeSend = function (type, p) {
  var id = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
  if (p && p.url) p.url = String(p.url).replace(id, ":id");
  if (p && p.referrer) p.referrer = String(p.referrer).replace(id, ":id");
  if (p) delete p.title;
  return p;
};`;

/** Cookieless page views and a few named actions (data-umami-event on buttons / links). Production only. */
export function Analytics() {
  if (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_UMAMI_ID === "off") return null;
  return (
    <>
      <Script id="fc-umami-before-send" strategy="afterInteractive">
        {BEFORE_SEND}
      </Script>
      <Script
        src="https://cloud.umami.is/script.js"
        data-website-id={WEBSITE_ID}
        data-before-send="fcUmamiBeforeSend"
        data-exclude-search="true"
        data-exclude-hash="true"
        strategy="afterInteractive"
      />
    </>
  );
}

/** Named action from client code (no-op until the script has loaded, or when blocked). */
export function track(event: string, data?: Record<string, string | number>) {
  if (typeof window === "undefined") return;
  (window as unknown as { umami?: { track: (e: string, d?: object) => void } }).umami?.track(event, data);
}
