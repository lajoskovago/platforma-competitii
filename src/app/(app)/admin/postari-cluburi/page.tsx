import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, Empty, PageTitle, SectionTitle, inputClass } from "@/components/ui";
import { canEditNews, requireUser } from "@/lib/auth";
import { APP_HOME } from "@/lib/brand";
import { clubMediaUrl } from "@/lib/club-media";
import { formatDateTime } from "@/lib/format";
import { getNames } from "@/lib/queries";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { hideClubPost, promoteClubPost, unhideClubPost } from "./actions";

/** Club posts across the platform: reported ones first; hide, show again, or copy into the main news. */
export default async function ClubPostsModeration({ searchParams }: PageProps<"/admin/postari-cluburi">) {
  const user = await requireUser();
  if (!user.isMaster && !user.adminRegions.length) redirect(APP_HOME);
  const { arata } = await searchParams;
  const view = arata === "ascunse" ? "hidden" : arata === "toate" ? "all" : "reported";
  const admin = createSupabaseAdmin();

  let q = admin
    .from("club_posts")
    .select("id, title, body, image_path, created_at, created_by, hidden_at, hidden_reason, report_count, club:clubs!inner(id, name, slug, region)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (!user.isMaster) q = q.in("club.region", user.adminRegions);
  if (view === "reported") q = q.gt("report_count", 0).is("hidden_at", null);
  if (view === "hidden") q = q.not("hidden_at", "is", null);
  const { data: posts } = await q;
  const ids = (posts ?? []).map((p) => p.id);
  const { data: reports } = ids.length
    ? await admin.from("club_post_reports").select("post_id, reason, created_at").in("post_id", ids).order("created_at", { ascending: false })
    : { data: [] };
  const names = await getNames([...new Set((posts ?? []).flatMap((p) => (p.created_by ? [p.created_by] : [])))]);
  const news = canEditNews(user);

  const tab = (key: string, label: string) => (
    <Link
      href={key === "reported" ? "/admin/postari-cluburi" : `/admin/postari-cluburi?arata=${key === "hidden" ? "ascunse" : "toate"}`}
      className={`rounded-full px-3 py-1.5 text-sm font-semibold ${view === key ? "bg-navy text-white" : "bg-subtle-fill text-navy"}`}
    >
      {label}
    </Link>
  );

  return (
    <>
      <PageTitle sub="Postările de pe paginile cluburilor apar imediat; aici le puteți ascunde.">Postări cluburi</PageTitle>
      <div className="flex flex-wrap gap-2">
        {tab("reported", "Semnalate")}
        {tab("all", "Toate")}
        {tab("hidden", "Ascunse")}
      </div>
      <SectionTitle>{(posts ?? []).length} postări</SectionTitle>
      {(posts ?? []).length === 0 ? (
        <Empty>{view === "reported" ? "Nicio postare semnalată. 👍" : "Nicio postare."}</Empty>
      ) : (
        <div className="space-y-3">
          {(posts ?? []).map((p) => {
            const img = clubMediaUrl(p.image_path);
            const why = (reports ?? []).filter((r) => r.post_id === p.id);
            return (
              <Card key={p.id} className="space-y-2">
                <div className="flex items-start gap-3">
                  {img && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-500">
                      {p.club.name} · {formatDateTime(p.created_at)}
                      {p.created_by ? ` · ${names.get(p.created_by) ?? ""}` : ""}
                    </p>
                    <Link href={`/cluburi/${p.club.slug}/postari/${p.id}`} target="_blank" className="font-semibold text-navy hover:underline">
                      {p.title}
                    </Link>{" "}
                    {p.hidden_at && <Badge tone="red">ascunsă</Badge>}
                    {p.report_count > 0 && <Badge tone="amber">🚩 {p.report_count}</Badge>}
                    {p.body && <p className="mt-1 line-clamp-3 text-sm text-slate-600">{p.body}</p>}
                  </div>
                </div>
                {why.length > 0 && (
                  <ul className="space-y-1 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                    {why.slice(0, 5).map((r, i) => (
                      <li key={i}>
                        🚩 {r.reason} <span className="text-amber-700">({formatDateTime(r.created_at)})</span>
                      </li>
                    ))}
                  </ul>
                )}
                {p.hidden_reason && <p className="text-xs text-red-700">Motiv: {p.hidden_reason}</p>}
                <div className="flex flex-wrap items-end gap-2">
                  {p.hidden_at ? (
                    <ActionForm action={unhideClubPost} className="">
                      <input type="hidden" name="post_id" value={p.id} />
                      <SubmitButton variant="secondary" full={false}>
                        Arată din nou
                      </SubmitButton>
                    </ActionForm>
                  ) : (
                    <ActionForm action={hideClubPost} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="post_id" value={p.id} />
                      <input name="reason" maxLength={300} placeholder="Motiv (îl vede clubul)" className={`${inputClass} w-64`} />
                      <SubmitButton variant="danger" full={false}>
                        Ascunde
                      </SubmitButton>
                    </ActionForm>
                  )}
                  {news && !p.hidden_at && (
                    <ActionForm action={promoteClubPost} className="">
                      <input type="hidden" name="post_id" value={p.id} />
                      <SubmitButton variant="subtle" full={false}>
                        Copiază în Știri
                      </SubmitButton>
                    </ActionForm>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
