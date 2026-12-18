import { PageTransition } from "@/components/page-transition";

/** Re-created on every navigation: animates the page change (header and menus stay put). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
