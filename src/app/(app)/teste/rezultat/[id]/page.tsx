import { notFound } from "next/navigation";
import { PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import type { Attempt } from "@/lib/quiz";
import { createSupabaseServer } from "@/lib/supabase/server";
import { AttemptReview } from "../../attempt-review";

export const metadata = { title: "Rezultat examen" };

/** One person's finished attempt, for the exam's managers (the database checks who may see it). */
export default async function AttemptResultPage({ params }: PageProps<"/teste/rezultat/[id]">) {
  await requireUser();
  const { id } = await params;
  const supabase = await createSupabaseServer();
  const { data } = await supabase.rpc("quiz_attempt", { p_attempt: id });
  const attempt = data as unknown as Attempt | null;
  if (!attempt || !attempt.finished) notFound();
  return (
    <>
      <PageTitle back={`/teste/examene/${attempt.exam.id}`}>{attempt.exam.title}</PageTitle>
      <AttemptReview attempt={attempt} />
    </>
  );
}
