import { PageTitle } from "@/components/ui";
import { requireNewsEditor } from "@/lib/auth";
import { NewsForm } from "../news-form";

export default async function NewNewsPage() {
  await requireNewsEditor();
  return (
    <>
      <PageTitle back="/admin/stiri">Știre nouă</PageTitle>
      <NewsForm />
    </>
  );
}
