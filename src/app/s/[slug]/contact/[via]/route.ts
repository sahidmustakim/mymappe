import { NextResponse, type NextRequest } from "next/server";
import { isConfigured } from "@/lib/server/config";
import { findPublic, isUnlocked, ownerProfile, unlockCookie } from "@/lib/server/shares";
import { whatsappNumber } from "@/lib/server/profile";

/**
 * The WhatsApp and Email buttons on a profile card. The number and address are never in the page:
 * they are looked up here, only after a tap, only while the card is live and switched on.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/s/[slug]/contact/[via]">) {
  const { slug, via } = await ctx.params;
  const none = () => NextResponse.json({ error: "Not available" }, { status: 404, headers: { "cache-control": "no-store" } });
  if (!isConfigured() || (via !== "whatsapp" && via !== "email")) return none();
  const found = await findPublic(slug);
  if (!found || found.state !== "active" || found.share.kind !== "profile") return none();
  if (!(await isUnlocked(found.row, req.cookies.get(unlockCookie(found.row))?.value))) return none();
  const profile = await ownerProfile(found.row);
  let to: string | null = null;
  if (via === "whatsapp" && profile.show.whatsapp) {
    const n = await whatsappNumber(found.row.user_id);
    if (n) to = `https://wa.me/${n}`;
  }
  // The address was checked when saved (no spaces, quotes or angle brackets); URL encodes the rest.
  if (via === "email" && profile.show.email && profile.email) to = new URL(`mailto:${profile.email}`).toString();
  if (!to) return none();
  return NextResponse.redirect(to, { status: 303, headers: { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow", "referrer-policy": "no-referrer" } });
}
