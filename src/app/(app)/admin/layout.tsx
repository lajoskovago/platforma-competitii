import { redirect } from "next/navigation";
import { canEditNews, requireUser } from "@/lib/auth";
import { APP_HOME } from "@/lib/brand";

// Each admin page checks its own right (requireAdmin / requireUserManager / requireNewsEditor).
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser();
  if (!user.isAdmin && !user.canManageUsers && !canEditNews(user)) redirect(APP_HOME);
  return <>{children}</>;
}
