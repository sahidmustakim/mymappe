import { redirect } from "next/navigation";

// The animated landing page arrives in build step 5. Until then, go straight to the app.
export default function Home() {
  redirect("/app");
}
