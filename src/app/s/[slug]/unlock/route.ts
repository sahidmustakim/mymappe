import { NextResponse, type NextRequest } from "next/server";
import { isConfigured } from "@/lib/server/config";
import { UNLOCK_MAX_AGE, findPublic, tryPin, unlockCookie, unlockValue } from "@/lib/server/shares";
import { isPin } from "@/lib/shares";

/** The PIN form posts here. Right PIN: a cookie for this one link. Wrong: back with a note. */
export async function POST(req: NextRequest, ctx: RouteContext<"/s/[slug]/unlock">) {
  const { slug } = await ctx.params;
  const back = (q = "") => NextResponse.redirect(new URL(`/s/${slug}${q}`, req.url), 303);
  if (!isConfigured()) return back();
  if (req.headers.get("origin") !== req.nextUrl.origin) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const pin = (await req.formData().catch(() => null))?.get("pin");
  const found = await findPublic(slug);
  if (!found || found.state !== "active") return back();
  if (!isPin(pin)) return back("?pin=wrong");
  const r = await tryPin(found.row, pin);
  if (r !== "ok") return back(`?pin=${r}`);
  const res = back();
  res.cookies.set(unlockCookie(found.row), await unlockValue(found.row), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: `/s/${slug}`,
    maxAge: UNLOCK_MAX_AGE,
  });
  return res;
}
