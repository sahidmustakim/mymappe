import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { isConfigured } from "@/lib/server/config";
import { countView, findPublic, isUnlocked, ownerProfile, publicFile, publicFolder, fileInShare, unlockCookie } from "@/lib/server/shares";
import { FileShare, FolderShare, ProfileShare, PublicShell, Unavailable, plainTitle } from "@/components/share/PublicViews";
import PinPad from "@/components/share/PinPad";
import DemoShare from "@/components/share/DemoShare";
import { whatsappNumber } from "@/lib/server/profile";
import type { Share } from "@/lib/shares";

export const metadata: Metadata = { title: "Shared with you", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function SharePage({ params, searchParams }: PageProps<"/s/[slug]">) {
  return (
    <Suspense fallback={<main className="pub"><p className="mono pwait">Opening…</p></main>}>
      <Shared params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Shared({ params, searchParams }: Pick<PageProps<"/s/[slug]">, "params" | "searchParams">) {
  const { slug } = await params;
  const q = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  // Without keys there is no server side: demo shares live in the browser that made them.
  if (!isConfigured()) return <DemoShare slug={slug} />;

  const found = await findPublic(slug);
  if (!found || found.state === "revoked" || found.state === "missing")
    return (
      <PublicShell color="#6b7280">
        <Unavailable kind="missing" />
      </PublicShell>
    );
  const { row, share, state } = found;
  if (state === "frozen" || state === "expired")
    return (
      <PublicShell color={share.color} design={share.design}>
        <Unavailable kind={state} share={share} />
      </PublicShell>
    );

  if (!(await isUnlocked(row, (await cookies()).get(unlockCookie(row))?.value))) {
    const err = one(q.pin);
    return (
      <PublicShell color={share.color} design={share.design}>
        <PinPad title={share.kind === "file" ? plainTitle(share.title) : share.title} owner={share.ownerName} action={`/s/${slug}/unlock`} initial={err === "wrong" || err === "locked" ? err : undefined} />
      </PublicShell>
    );
  }

  await countView(row.id);
  const base = `/s/${slug}`;
  const fileHref = (id: string, dl = false) => `${base}/f/${id}${dl ? "?download=1" : ""}`;
  // The cover is shown only after the PIN, and only while it is still a picture inside this share.
  const coverId = share.details.cover?.fileId;
  const coverSrc = coverId && (await fileInShare(row, coverId))?.mime.startsWith("image/") ? fileHref(coverId) : null;

  if (share.kind === "profile")
    return (
      <PublicShell color={share.color} design={share.design}>
        <ProfileCard share={share} row={row} base={base} />
      </PublicShell>
    );

  if (share.kind === "file") {
    const f = await publicFile(row);
    if (!f) return <PublicShell color="#6b7280"><Unavailable kind="missing" /></PublicShell>;
    return (
      <PublicShell color={share.color} design={share.design}>
        <FileShare share={share} file={f} src={fileHref(f.id)} download={share.allowDownload ? fileHref(f.id, true) : null} coverSrc={coverSrc} />
      </PublicShell>
    );
  }

  // A folder: one file (?v=), a subfolder (?d=), or the shared folder itself.
  const v = one(q.v);
  if (v && UUID.test(v)) {
    const f = await fileInShare(row, v);
    if (f)
      return (
        <PublicShell color={share.color} design={share.design}>
          <a className="pback" href={base}>
            ← {share.title}
          </a>
          <FileShare share={share} file={f} src={fileHref(f.id)} download={share.allowDownload ? fileHref(f.id, true) : null} coverSrc={coverSrc} />
        </PublicShell>
      );
  }
  const d = one(q.d);
  const data = await publicFolder(row, d && UUID.test(d) ? d : row.target_id!);
  if (!data) return <PublicShell color="#6b7280"><Unavailable kind="missing" /></PublicShell>;
  return (
    <PublicShell color={share.color} design={share.design}>
      <FolderShare share={share} data={data} base={base} rootName={share.title} coverSrc={coverSrc} />
    </PublicShell>
  );
}

/** The profile card, with WhatsApp and Email buttons that go through the server, never printing the number. */
async function ProfileCard({ share, row, base }: { share: Share; row: Parameters<typeof ownerProfile>[0]; base: string }) {
  const profile = await ownerProfile(row);
  const wa = profile.show.whatsapp && (await whatsappNumber(row.user_id));
  return (
    <ProfileShare
      share={share}
      profile={profile}
      contact={{ whatsapp: wa ? `${base}/contact/whatsapp` : null, email: profile.show.email && profile.email ? `${base}/contact/email` : null }}
    />
  );
}
