import { requireUser } from "@/lib/auth";
import { StandaloneList } from "../_standalone/views";
import { MyNationalTeams } from "./my-national-teams";

export default async function NationalPage({ searchParams }: PageProps<"/national">) {
  const user = await requireUser();
  return <StandaloneList competition="national" searchParams={searchParams} intro={<MyNationalTeams user={user} />} />;
}
