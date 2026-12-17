import { NextResponse } from "next/server";

/** Old icon address (phones that installed the app before the FiveCourt icons): the static icons now. */
export async function GET(request: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  return NextResponse.redirect(new URL(size === "512" ? "/brand/icons/icon-512.png" : "/brand/icons/icon-192.png", request.url), 308);
}
