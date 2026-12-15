import { NextResponse, type NextRequest } from "next/server";
import { APP_HOME } from "@/lib/brand";
import { createSupabaseServer } from "@/lib/supabase/server";

/** Start page of the home-screen app: the app for logged-in users, the public site for everyone else. */
export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return NextResponse.redirect(new URL(user ? APP_HOME : "/", request.url));
}
