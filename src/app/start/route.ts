import { NextResponse, type NextRequest } from "next/server";
import { APP_HOME } from "@/lib/brand";
import { publicUrl } from "@/lib/origin";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Start page of the home-screen app: the app for logged-in users, the public site for everyone else. */
export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // request.url is the internal address behind Render's proxy (http://localhost:10000): use the public one
  return NextResponse.redirect(publicUrl(request, user ? APP_HOME : "/"));
}
