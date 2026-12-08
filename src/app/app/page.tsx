import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import Dashboard from "@/components/dashboard/Dashboard";
import { isConfigured } from "@/lib/server/config";
import { getCurrentUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "Home" };

export default function AppHome() {
  // Without Google and database settings the app runs as a browser-only demo.
  if (!isConfigured()) return <Dashboard mode="demo" />;
  return (
    <Suspense fallback={<main className="signin"><p className="mono">Opening your folders…</p></main>}>
      <SignedIn />
    </Suspense>
  );
}

async function SignedIn() {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  return <Dashboard mode="drive" user={{ name: user.name, email: user.email, picture: user.picture }} />;
}
