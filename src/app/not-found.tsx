import Link from "next/link";
import { StatusPage, primaryButton, secondaryButton } from "@/components/status-page";

export const metadata = { title: "Pagina nu există" };

export default function NotFound() {
  return (
    <StatusPage
      code="404"
      title="Mingea a ieșit din teren"
      actions={
        <>
          <Link href="/" className={primaryButton}>
            Pagina principală
          </Link>
          <Link href="/cauta" className={secondaryButton}>
            Caută o echipă
          </Link>
        </>
      }
    >
      Pagina căutată nu există sau a fost mutată. Poate meciul a fost reprogramat ori linkul e greșit.
    </StatusPage>
  );
}
