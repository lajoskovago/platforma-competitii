import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicUrl } from "@/lib/origin";
import { supabaseUrl } from "@/lib/supabase/url";

// "/" is matched exactly (public home page); the others also match their sub-paths
const PUBLIC_PATHS = [
  "/",
  "/campionat",
  "/c",
  "/regional",
  "/campionatul-national",
  "/program",
  "/joc",
  "/echipa",
  "/cluburi",
  "/urmaresc",
  "/start", // home-screen app: public home or the app, depending on login
  "/stiri",
  "/confidentialitate",
  "/contact",
  "/termeni",
  "/acord-parinti",
  "/acord",
  "/jocuri",
  "/imagine", // default link preview image
  "/cauta",
  "/mini-jocuri", // the mini-game files themselves (public/mini-jocuri)
  "/login",
  "/auth/confirm",
  "/am-uitat-parola",
  "/inregistrare-oficiali",
  "/inregistrare-antrenori",
  "/api/cron", // protected by CRON_SECRET instead of a login
  "/arena", // fans join the quiz without an account (the screen and the remote check the login themselves)
  "/api/arena", // the fans' phones; the host part checks the login itself
  "/sw.js",
  "/manifest.webmanifest",
  "/pwa-icon",
  "/mentenanta.html",
  "/robots.txt",
  "/sitemap.xml",
];

const BYPASS_COOKIE = "fc_ocolire";

/**
 * Maintenance mode (env MAINTENANCE_MODE=1, e.g. while moving servers): every page shows
 * public/mentenanta.html with status 503. The owner can still look around: open any page
 * with ?ocolire=<MAINTENANCE_BYPASS> once, which sets a cookie for the browser.
 */
async function maintenance(request: NextRequest): Promise<NextResponse | null> {
  if (process.env.MAINTENANCE_MODE !== "1") return null;
  const secret = process.env.MAINTENANCE_BYPASS;
  if (secret && secret.length >= 12) {
    if (request.nextUrl.searchParams.get("ocolire") === secret) {
      const url = request.nextUrl.clone();
      url.searchParams.delete("ocolire");
      const res = NextResponse.redirect(url);
      res.cookies.set(BYPASS_COOKIE, secret, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 12 });
      return res;
    }
    if (request.cookies.get(BYPASS_COOKIE)?.value === secret) return null;
  }
  if (request.nextUrl.pathname === "/mentenanta.html") return null;
  // the static page with status 503 (a rewrite would keep 200), so search engines know it is temporary
  const page = await fetch(new URL("/mentenanta.html", request.url), { cache: "no-store" }).catch(() => null);
  return new NextResponse(page?.ok ? await page.text() : "FiveCourt: revenim în câteva minute.", {
    status: 503,
    headers: {
      "Content-Type": page?.ok ? "text/html; charset=utf-8" : "text/plain; charset=utf-8",
      "Retry-After": "600",
      "Cache-Control": "no-store",
    },
  });
}

/**
 * Refreshes the Supabase session cookie on every request and sends
 * logged-out visitors to /login. Real authorization happens in the pages,
 * server actions and database (RLS).
 */
export async function proxy(request: NextRequest) {
  const paused = await maintenance(request);
  if (paused) return paused;

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    supabaseUrl(),
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || (p !== "/" && path.startsWith(p + "/")));

  if (!data?.claims && !isPublic) {
    return NextResponse.redirect(publicUrl(request, "/login"));
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
