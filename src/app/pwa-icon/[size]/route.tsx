import { publicUrl } from "@/lib/origin";
import { NextResponse, type NextRequest } from "next/server";

/** Old icon address (phones that installed the app before the FiveCourt icons): the static icons now. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  return NextResponse.redirect(publicUrl(request, size === "512" ? "/brand/icons/icon-512.png" : "/brand/icons/icon-192.png"), 308);
}
