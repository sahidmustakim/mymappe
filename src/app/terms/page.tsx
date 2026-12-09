import type { Metadata } from "next";
import DocPage from "@/components/DocPage";

export const metadata: Metadata = { title: "Terms" };

export default function Terms() {
  return (
    <DocPage title="Terms of use" updated="8 December 2026">
      <p>
        Mappe is free, open-source software released under the MIT licence. This copy is a personal installation, and only
        the addresses its owner has allowed can sign in. To use Mappe yourself, set up your own copy.
      </p>

      <h2>Your documents stay yours</h2>
      <p>
        Everything you upload is stored in your own Google Drive. Mappe claims no rights over your files. You can open, move or
        download them in Google Drive at any time, with or without Mappe. Smart scan reads photos on your own device; the text it
        finds is stored encrypted and you can forget it at any time.
      </p>

      <h2>No warranty</h2>
      <p>
        Mappe is provided as is, without warranty of any kind. Keep important originals, such as passports and residence
        permits, in a safe place as well. Mappe is a convenient copy, not a replacement for official documents.
      </p>

      <h2>Use it fairly</h2>
      <p>
        Only upload documents you are allowed to keep, and only share them with people who should see them. Shared links expire
        on the date you choose and can be turned off at any time.
      </p>

      <h2>Run your own copy</h2>
      <p>
        Anyone can host their own Mappe. The code, the setup guide and the full licence are on{" "}
        <a href="https://github.com/sahidmustakim/mymappe">GitHub</a>.
      </p>

      <p>
        See also the <a href="/privacy">privacy policy</a>.
      </p>
    </DocPage>
  );
}
