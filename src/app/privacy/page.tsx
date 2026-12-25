import type { Metadata } from "next";
import DocPage from "@/components/DocPage";

export const metadata: Metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <DocPage title="Privacy policy" updated="8 December 2026">
      <p>
        Mappe is a personal document vault. It is open source, and each copy is run by one person for their own documents.
        This page explains what this copy does with your data.
      </p>

      <h2>What Mappe can see in your Google account</h2>
      <ul>
        <li><b>Your name, email address and profile picture</b>, to show who is signed in and to check that your address is allowed.</li>
        <li>
          <b>Only the Drive files Mappe creates</b> (the Google permission called <code>drive.file</code>). Mappe makes a folder named
          Mappe in your Drive and works inside it. It cannot open, list or change any other file in your Drive.
        </li>
      </ul>

      <h2>Where your data is kept</h2>
      <ul>
        <li><b>Your documents</b> are stored only in your own Google Drive.</li>
        <li>
          <b>Folder names, colours and file names</b> are kept in a database (Neon Postgres, Frankfurt, Germany) so the app stays fast.
        </li>
        <li>
          <b>Your Google access key</b> is encrypted with AES-256-GCM before it is saved, so it is unreadable without the app&apos;s secret key.
        </li>
        <li>
          <b>Your profile</b> (phone numbers, IDs, insurance, bank, education and work) is encrypted with AES-256-GCM before it is saved. Hidden numbers are only sent to your browser when you tap to show them.
        </li>
        <li>The app runs on Vercel in Frankfurt, Germany.</li>
      </ul>

      <h2>Sorting a letter with AI</h2>
      <p>
        When you choose <b>Sort a letter for me</b>, the letter is read on your device. If AI is set up and Ask Mappe is on, the start of
        its text and your home folder names go to Groq, a US company, to suggest a folder. ID, account, tax and insurance numbers are
        hidden first, but names and addresses can remain. Mappe does not save this text. Groq may keep requests for up to 30 days unless
        the owner of this copy has turned on Zero Data Retention at Groq. With Ask Mappe off, letters are sorted on your device only.
      </p>

      <h2>What Mappe never does</h2>
      <ul>
        <li>No ads, no tracking, no analytics cookies.</li>
        <li>Your data is never sold or shared with anyone.</li>
        <li>Your documents are never used to train AI models.</li>
      </ul>

      <h2>Cookies</h2>
      <p>
        Mappe sets one cookie to keep you signed in, and a short-lived one during sign-in to protect it against forgery. Both are
        strictly necessary, so no cookie banner is needed.
      </p>

      <h2>Removing your data</h2>
      <p>
        Sign out and remove Mappe&apos;s access at{" "}
        <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>. Your files stay in your Drive, in the
        Mappe folder, and remain yours. To have the database entries deleted, contact the owner of this copy through the{" "}
        <a href="https://github.com/sahidmustakim/mymappe">GitHub repository</a>.
      </p>

      <h2>Google API Services</h2>
      <p>
        Mappe&apos;s use of information received from Google APIs follows the{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including
        the Limited Use requirements.
      </p>
    </DocPage>
  );
}
