import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, Empty, PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { myClubPages } from "@/lib/club-access";
import { clubLogoUrl } from "@/lib/public-site";

/** The club pages this user can edit (club managers, Marketing) or post on (coaches). */
export default async function ClubPagesIndex() {
  const user = await requireUser();
  const clubs = await myClubPages(user);
  if (clubs.length === 1) redirect(`/pagina-club/${clubs[0].id}`);
  return (
    <>
      <PageTitle sub="Pagina publică a clubului: noutăți, poze, sponsori, înscrieri">Pagina clubului</PageTitle>
      {clubs.length === 0 ? (
        <Empty>Nu sunteți manager, antrenor sau la Marketing la niciun club.</Empty>
      ) : (
        <Card className="divide-y divide-slate-100 p-0!">
          {clubs.map((c) => {
            const logo = clubLogoUrl(c.logo_path);
            return (
              <Link key={c.id} href={`/pagina-club/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white">
                  {logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logo} alt="" className="h-full w-full object-contain p-0.5" />
                  ) : (
                    <span className="text-xs font-bold text-slate-400">{c.name.slice(0, 2).toUpperCase()}</span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{c.name}</span>
                  <span className="block text-xs text-slate-500">{c.canEdit ? "Editați pagina" : "Scrieți despre echipele dvs."}</span>
                </span>
                <span className="text-brand-700">›</span>
              </Link>
            );
          })}
        </Card>
      )}
    </>
  );
}
