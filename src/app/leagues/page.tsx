import Link from "next/link";
import {
  linkIdentityAction,
  unlinkIdentityAction,
  updateAvatarAction,
} from "@/app/actions";
import { ExtensionConnect } from "@/components/extension-connect";
import { IphoneConnect } from "@/components/iphone-connect";
import { FormError } from "@/components/form-error";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listApiTokens } from "@/lib/api-tokens/tokens";
import { listIdentitiesForUser } from "@/lib/ingest/identities";
import { listLeagues } from "@/lib/leagues/service";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function LeaguesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const { error } = await searchParams;
  const leagues = await listLeagues(user.id);
  const identities = await listIdentitiesForUser(user.id);
  const tokens = await listApiTokens(user.id);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Your leagues</h1>
          <p className="text-sm text-muted-foreground">Signed in as {user.email}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/join" className={buttonVariants({ variant: "outline" })}>
            Join with a code
          </Link>
          <Link href="/leagues/new" className={buttonVariants()}>
            Create league
          </Link>
        </div>
      </div>

      <FormError message={error} />

      {leagues.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No leagues yet</CardTitle>
            <CardDescription>Create a league or join one with an invite code.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {leagues.map((league) => (
            <Card key={league.id}>
              <CardHeader>
                <CardTitle>{league.name}</CardTitle>
                <CardDescription>Your role: {league.role}</CardDescription>
              </CardHeader>
              <CardContent>
                <Link href={`/leagues/${league.id}`} className={buttonVariants({ variant: "outline" })}>
                  Open leaderboard
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Avatar</CardTitle>
          <CardDescription>Optional. Paste an https image URL.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={updateAvatarAction} className="flex flex-col gap-3 sm:flex-row">
            <input
              name="avatarUrl"
              type="url"
              placeholder="https://"
              className="h-10 flex-1 rounded-lg border border-input bg-background px-3"
            />
            <Button type="submit" variant="outline">
              Save avatar
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Linked identities</CardTitle>
          <CardDescription>
            Connect a phone or email so iMessage, Teams, and other channels can
            map inbound shares to your account. Verification by a league owner is
            enough for now; email OTP can come later.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {identities.length === 0 ? (
            <p className="text-sm text-muted-foreground">No identities linked yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {identities.map((identity) => (
                <li
                  key={identity.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2 text-sm"
                >
                  <span>
                    <span className="font-medium">{identity.kind}</span>{" "}
                    <span className="font-mono">{identity.value}</span>
                    {identity.verifiedAt ? (
                      <span className="ml-2 text-xs text-muted-foreground">verified</span>
                    ) : (
                      <span className="ml-2 text-xs text-muted-foreground">
                        pending verification
                      </span>
                    )}
                  </span>
                  <form action={unlinkIdentityAction}>
                    <input type="hidden" name="identityId" value={identity.id} />
                    <Button type="submit" variant="ghost" size="sm">
                      Remove
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <form action={linkIdentityAction} className="flex flex-col gap-2 sm:flex-row">
            <select
              name="kind"
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
              defaultValue="phone"
            >
              <option value="phone">Phone</option>
              <option value="email">Email</option>
              <option value="teams">Teams id</option>
              <option value="other">Other</option>
            </select>
            <input
              name="value"
              required
              placeholder="+15551234567 or you@example.com"
              className="h-10 flex-1 rounded-lg border border-input bg-background px-3 text-sm"
            />
            <Button type="submit" variant="outline">
              Link
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Connect iPhone app</CardTitle>
          <CardDescription>
            Full Daily League on your phone — leaderboard, your scores, and Share
            Extension submit. Install from TestFlight, then Sign in with Google
            in the app (same account as this site).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <IphoneConnect />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Connect Chrome extension</CardTitle>
          <CardDescription>
            Optional — only if you play in desktop Chrome. One-tap capture from
            Krillion, Noillirk, Fermi, and MapTap. Sign in here with Google, then
            tap Connect in the extension (no copy/paste).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ExtensionConnect
            tokens={tokens}
            downloadHref="/downloads/daily-league-extension.zip"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>iPhone Shortcut</CardTitle>
          <CardDescription>
            Share Sheet → Submit to Daily League using the same personal token.
            Exact steps in docs/IOS_SHORTCUT.md.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <ol className="list-decimal space-y-1 pl-5">
            <li>Create a token above (or reuse the extension token).</li>
            <li>
              In Shortcuts, add a shortcut that accepts Text, then Get Contents
              of URL → POST to{" "}
              <code className="font-mono text-xs">/api/ingest/shortcut</code>{" "}
              with Authorization Bearer and JSON body {"{"}&quot;text&quot;: …{"}"}.
            </li>
            <li>Add the shortcut to the Share Sheet.</li>
          </ol>
          <p className="mt-3">
            Full walkthrough:{" "}
            <a className="underline" href="/docs/ios-shortcut">
              iOS Shortcut setup
            </a>
            .
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
