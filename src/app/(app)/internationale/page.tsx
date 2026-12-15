import { StandaloneList } from "../_standalone/views";

export default function InternationalGamesPage({ searchParams }: PageProps<"/internationale">) {
  return <StandaloneList competition="international" searchParams={searchParams} />;
}
