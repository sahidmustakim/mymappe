import { NextResponse, type NextRequest } from "next/server";
import { clearSession } from "@/lib/server/session";

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && origin !== req.nextUrl.origin) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  await clearSession();
  return NextResponse.redirect(new URL("/signin?signed_out=1", req.url), 303);
}
