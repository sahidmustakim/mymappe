"use client";

import { useSearchParams } from "next/navigation";

const ERRORS: Record<string, string> = {
  not_allowed: "This Google account is not allowed to use this copy of Mappe.",
  cancelled: "Sign-in was cancelled.",
  expired: "The sign-in took too long. Please try again.",
  drive: "Mappe needs permission to save files in your Drive. Please try again and allow it.",
  google: "Google did not accept the sign-in. Please try again.",
  session: "Your session ended. Please sign in again.",
  server: "Something went wrong on our side. Please try again.",
};

export default function SignInMessage() {
  const q = useSearchParams();
  const error = q.get("error");
  if (error) return <div className="err" role="alert">{ERRORS[error] ?? ERRORS.server}</div>;
  if (q.get("signed_out")) return <div className="ok" role="status">You are signed out.</div>;
  return null;
}
