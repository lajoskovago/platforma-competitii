import { CoachChecklist } from "@/components/coach-checklist";
import { TodayGames } from "@/components/today-games";
import { requireUser } from "@/lib/auth";
import { StandaloneList } from "../_standalone/views";
import { MyNationalTeams } from "./my-national-teams";

export default async function NationalPage({ searchParams }: PageProps<"/national">) {
  const user = await requireUser();
  return <StandaloneList competition="national" searchParams={searchParams} intro={
        <>
          <TodayGames user={user} />
          <CoachChecklist user={user} />
          <MyNationalTeams user={user} />
        </>
      } />;
}
