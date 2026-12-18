import { CoachChecklist } from "@/components/coach-checklist";
import { requireUser } from "@/lib/auth";
import { StandaloneList } from "../_standalone/views";
import { MyNationalTeams } from "./my-national-teams";

export default async function NationalPage({ searchParams }: PageProps<"/national">) {
  const user = await requireUser();
  return <StandaloneList competition="national" searchParams={searchParams} intro={
        <>
          <CoachChecklist user={user} />
          <MyNationalTeams user={user} />
        </>
      } />;
}
