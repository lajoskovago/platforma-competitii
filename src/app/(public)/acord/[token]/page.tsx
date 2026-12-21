import type { Metadata } from "next";
import { ConsentForm } from "@/app/(app)/jucatori/[id]/acord/consent-form";
import { ConsentText } from "@/components/consent-text";
import { Card } from "@/components/ui";
import { fullName } from "@/lib/players";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { signConsentByLink } from "./actions";

export const metadata: Metadata = { title: "Acordul părintelui", robots: { index: false, follow: false } };

/** Opened by a parent from the link the coach sent: read the agreement and sign it on one's own phone. */
export default async function ConsentLinkPage({ params, searchParams }: PageProps<"/acord/[token]">) {
  const { token } = await params;
  const done = (await searchParams).semnat === "1";
  const admin = createSupabaseAdmin();
  const { data: link } = /^[0-9a-f]{64}$/.test(token)
    ? await admin
        .from("consent_links")
        .select("expires_at, used_at, player:players(first_name, last_name, birth_date, club:clubs(name))")
        .eq("token", token)
        .maybeSingle()
    : { data: null };

  const box = (title: string, text: string) => (
    <div className="mx-auto max-w-xl">
      <Card>
        <h1 className="text-xl font-bold text-brand-900">{title}</h1>
        <p className="mt-2 text-slate-600">{text}</p>
      </Card>
    </div>
  );
  if (done) return box("✓ Mulțumim!", "Acordul a fost semnat și trimis clubului. Puteți închide pagina.");
  if (!link?.player) return box("Link invalid", "Linkul nu există. Verificați că l-ați deschis întreg sau cereți antrenorului unul nou.");
  if (link.used_at) return box("Acord deja semnat", "Acest link a fost folosit. Dacă trebuie semnat din nou, cereți antrenorului un link nou.");
  if (new Date(link.expires_at) < new Date()) return box("Link expirat", "Linkul era valabil 14 zile. Cereți antrenorului un link nou.");

  const p = link.player;
  const adult = !!p.birth_date && new Date(p.birth_date) <= new Date(new Date().setFullYear(new Date().getFullYear() - 18));
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <h1 className="font-display text-2xl font-bold uppercase tracking-tight text-brand-900">Acordul părintelui</h1>
      <p className="text-sm text-slate-600">
        Pentru <strong>{fullName(p)}</strong>
        {p.club?.name ? ` · ${p.club.name}` : ""}. Citiți textul, completați și semnați cu degetul.
      </p>
      <Card>
        <ConsentText club={p.club?.name} player={fullName(p)} />
      </Card>
      <Card>
        <ConsentForm playerId="" adult={adult} action={signConsentByLink} hidden={{ token }} />
      </Card>
    </div>
  );
}
