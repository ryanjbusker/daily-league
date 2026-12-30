import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const instant = false;

export default function IosShortcutDocsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <Card>
        <CardHeader>
          <CardTitle>iPhone Shortcut setup</CardTitle>
          <CardDescription>
            Share Sheet → POST share text to Daily League with your personal token.
          </CardDescription>
        </CardHeader>
        <CardContent className="prose prose-invert max-w-none text-sm">
          <ol className="list-decimal space-y-3 pl-5">
            <li>
              On <Link href="/leagues">Your leagues</Link>, create a personal
              token and copy the <code>dl_…</code> value.
            </li>
            <li>
              In Shortcuts, create <strong>Submit to Daily League</strong>, enable
              Show in Share Sheet for Text.
            </li>
            <li>
              Add <strong>Get Contents of URL</strong>: POST to{" "}
              <code className="break-all">
                https://daily-league.onrender.com/api/ingest/shortcut
              </code>
              , header <code>Authorization: Bearer dl_…</code>, JSON body{" "}
              <code>{`{ "text": Share Text }`}</code>.
            </li>
            <li>From any game Share sheet, pick the shortcut.</li>
          </ol>
          <p className="mt-4 text-muted-foreground">
            Full detail lives in the repo at <code>docs/IOS_SHORTCUT.md</code>.
          </p>
          <Link href="/leagues" className={buttonVariants({ className: "mt-4" })}>
            Back to profile
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
