import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { NewsForm } from "../news-form";

export default async function NewNewsPage() {
  await requireAdmin();
  return (
    <>
      <PageTitle back="/admin/stiri">Știre nouă</PageTitle>
      <NewsForm />
    </>
  );
}
