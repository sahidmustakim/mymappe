import type { Metadata } from "next";
import FolderIcon from "@/components/folders/FolderIcon";
import { isConfigured } from "@/lib/server/config";
import SetupSteps, { type SetupState } from "./SetupSteps";

export const metadata: Metadata = { title: "Set up your Mappe", robots: { index: false } };

/** Whether ENCRYPTION_KEY has the one format Mappe accepts: 32 random bytes, base64. */
function keyOk(v: string | undefined): boolean {
  if (!v) return false;
  try {
    return Buffer.from(v, "base64").length === 32;
  } catch {
    return false;
  }
}

/**
 * A checklist for a fresh copy. It says only whether each setting is present, never its value,
 * and once everything is set it says nothing at all beyond "ready".
 */
export default function Setup() {
  const ready = isConfigured() && !!process.env.ALLOWED_EMAILS?.trim();
  if (ready)
    return (
      <main className="signin">
        <div className="card glass">
          <FolderIcon color="#3D7BFA" />
          <h1>This Mappe is set up</h1>
          <p>Everything it needs is in place.</p>
          <a className="g" href="/signin">Sign in</a>
        </div>
      </main>
    );
  const e = process.env;
  const state: SetupState = {
    database: !!e.DATABASE_URL,
    google: !!e.AUTH_GOOGLE_ID && !!e.AUTH_GOOGLE_SECRET,
    authSecret: !!e.AUTH_SECRET && e.AUTH_SECRET.length >= 32,
    encryptionKey: keyOk(e.ENCRYPTION_KEY),
    encryptionKeySet: !!e.ENCRYPTION_KEY,
    allowed: (e.ALLOWED_EMAILS ?? "").split(",").filter((s) => s.trim()).length,
  };
  return <SetupSteps state={state} />;
}
