import { StandaloneEdit } from "../../../_standalone/views";

export default async function EditInternationalGamePage({ params }: PageProps<"/internationale/[id]/editeaza">) {
  const { id } = await params;
  return <StandaloneEdit competition="international" id={id} />;
}
