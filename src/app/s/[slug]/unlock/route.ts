import { NextResponse, type NextRequest } from "next/server";
import { isConfigured } from "@/lib/server/config";
import { UNLOCK_MAX_AGE, findPublic, tryPin, unlockCookie, unlockValue } from "@/lib/server/shares";
import { isPinAttempt } from "@/lib/shares";

/** The lock screen posts here. Right PIN: a cookie for this one link. Wrong: a note, and five wrong tries lock it. */
export async function POST(req: NextRequest, ctx: RouteContext<"/s/[slug]/unlock">) {
  const { slug } = await ctx.params;
  // The lock screen asks for JSON so it can animate; a plain form post gets a redirect.
  const json = (req.headers.get("accept") ?? "").includes("application/json");
  const back = (q = "") => {
    if (!json) return NextResponse.redirect(new URL(`/s/${slug}${q}`, req.url), 303);
    const result = q.startsWith("?pin=") ? q.slice(5) : q ? "error" : "ok";
    return NextResponse.json({ result }, { headers: { "cache-control": "no-store" } });
  };
  if (!isConfigured()) return back();
  if (req.headers.get("origin") !== req.nextUrl.origin) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const pin = (await req.formData().catch(() => null))?.get("pin");
  const found = await findPublic(slug);
  if (!found || found.state !== "active") return back(json ? "?pin=gone" : "");
  if (!isPinAttempt(pin)) return back("?pin=wrong");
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
