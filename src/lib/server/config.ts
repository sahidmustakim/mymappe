import "server-only";

const REQUIRED = ["AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET", "AUTH_SECRET", "ENCRYPTION_KEY", "DATABASE_URL"] as const;

/** True when every secret needed for Google sign-in and Drive is present. Without them the app runs in demo mode. */
export function isConfigured(): boolean {
  return REQUIRED.every((k) => !!process.env[k]);
}

export function env(name: (typeof REQUIRED)[number]): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

/** Lower-cased addresses that may sign in. An empty list lets nobody in. */
export function allowedEmails(): Set<string> {
  return new Set(
    (process.env.ALLOWED_EMAILS ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

export const isProd = process.env.NODE_ENV === "production";
