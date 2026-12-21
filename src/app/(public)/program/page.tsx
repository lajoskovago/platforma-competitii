import { AutoFilterForm } from "@/components/auto-filter-form";
import { GameGrid } from "@/components/public/game-card";
import { LinkTabs } from "@/components/public/tabs";
import { inputClass } from "@/components/ui";
import { upcomingCutoff } from "@/lib/format";
import { getLiveScores, type PublicGame } from "@/lib/public-site";
import { createSupabasePublic } from "@/lib/supabase/public";
import { uniqueCities } from "@/lib/city";

export const metadata = {
  title: `Program și rezultate`,
  description: "Programul și rezultatele meciurilor de baschet.",
};

const FILTERS = ["tip", "cat", "club", "oras"] as const;

/** All games, filterable: the program (next games) or the results (played games). */
export default async function ProgramPage({ searchParams }: PageProps<"/program">) {
  const sp = (await searchParams) as Record<string, string | undefined>;
  const view = sp.vedere === "rezultate" ? "rezultate" : "program";
  const tip = sp.tip === "regional" || sp.tip === "national" || sp.tip === "international" || sp.tip === "custom" ? sp.tip : "";
  const cat = sp.cat ?? ""; // "regional:U12M" / "national:U16M"
  const club = sp.club ?? "";
  const oras = sp.oras ?? "";

  const supabase = createSupabasePublic();
  const live = await getLiveScores();
  const cutoff = new Date(upcomingCutoff()).toISOString();

  /** public_games with the visitor's filters applied */
  const base = () => {
    let q = supabase.from("public_games").select("*");
    if (tip) q = q.eq("competition", tip);
    if (cat.includes(":")) {
      const [scope, code] = cat.split(":");
      q = q
        .eq("category_scope", scope === "national" ? "national" : scope === "custom" ? "custom" : "regional")
        .eq("category_code", code);
    }
    if (club) q = q.or(`home_club_id.eq.${club},away_club_id.eq.${club}`);
    if (oras) q = q.eq("gym_city", oras);
    return q;
  };

  const [gamesRes, optionsRes, clubsRes] = await Promise.all([
    view === "program"
      ? base().gte("starts_at", cutoff).order("starts_at").limit(1000)
      : base().eq("is_done", true).order("starts_at", { ascending: false }).limit(1000),
    supabase.from("public_games").select("category_code, category_name, category_scope, category_sort, gym_city").limit(3000),
    supabase.from("public_clubs").select("id, name, city").order("name"),
  ]);

  const options = optionsRes.data ?? [];
  const categories = [...new Map(options.map((o) => [`${o.category_scope}:${o.category_code}`, o] as const)).values()].sort(
    (a, b) => (a.category_sort ?? 0) - (b.category_sort ?? 0),
  );
  const cities = uniqueCities(options.map((o) => o.gym_city));
  const anyFilter = !!(tip || cat || club || oras);

  const tabHref = (v: string) => {
    const p = new URLSearchParams();
    if (v === "rezultate") p.set("vedere", v);
    for (const k of FILTERS) if (sp[k]) p.set(k, sp[k]!);
    const q = p.toString();
    return q ? `/program?${q}` : "/program";
  };

  return (
    <>
      <h1 className="font-display text-4xl leading-none font-extrabold tracking-wide text-brand-900 uppercase sm:text-5xl">Program și rezultate</h1>
      <p className="mt-1 text-sm text-slate-500">Toate meciurile din campionatele regionale, din Campionatul Național, din ligile locale și meciurile internaționale.</p>

      <div className="mt-5">
        <LinkTabs
          active={view}
          items={[
            { key: "program", label: "Program", href: tabHref("program") },
            { key: "rezultate", label: "Rezultate", href: tabHref("rezultate") },
          ]}
        />
      </div>

      <AutoFilterForm className="mt-4 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm" showClear={anyFilter}>
        {view === "rezultate" && <input type="hidden" name="vedere" value="rezultate" />}
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <select name="tip" defaultValue={tip} aria-label="Competiția" className={inputClass}>
            <option value="">Toate competițiile</option>
            <option value="regional">Campionate regionale</option>
            <option value="national">Campionatul Național</option>
            <option value="international">Meciuri internaționale</option>
            <option value="custom">Ligi locale</option>
          </select>
          <select name="cat" defaultValue={cat} aria-label="Categoria" className={inputClass}>
            <option value="">Toate categoriile</option>
            {categories.map((c) => (
              <option key={`${c.category_scope}:${c.category_code}`} value={`${c.category_scope}:${c.category_code}`}>
                {c.category_scope === "national" ? "Național" : c.category_scope === "custom" ? "Ligă" : "Regional"} · {c.category_name}
              </option>
            ))}
          </select>
          <select name="club" defaultValue={club} aria-label="Club" className={inputClass}>
            <option value="">Toate cluburile</option>
            {(clubsRes.data ?? []).map((c) => (
              <option key={c.id!} value={c.id!}>
                {c.name}
              </option>
            ))}
          </select>
          <select name="oras" defaultValue={oras} aria-label="Oraș" className={inputClass}>
            <option value="">Toate orașele</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </AutoFilterForm>

      <div className="mt-6">
        <GameGrid
          games={(gamesRes.data ?? []) as PublicGame[]}
          byDay
          live={live}
          empty={
            view === "program"
              ? anyFilter
                ? "Niciun meci programat pentru filtrele alese."
                : "Nu sunt meciuri programate încă."
              : anyFilter
                ? "Niciun rezultat pentru filtrele alese."
                : "Nu s-a jucat încă niciun meci."
          }
        />
      </div>
    </>
  );
}
