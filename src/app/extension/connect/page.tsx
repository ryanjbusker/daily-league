import { ExtensionConnect } from "@/components/extension-connect";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listApiTokens } from "@/lib/api-tokens/tokens";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function ExtensionConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ ext?: string }>;
}) {
  const user = await requireUser();
  const { ext } = await searchParams;
  const tokens = await listApiTokens(user.id);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <Card>
        <CardHeader>
          <CardTitle>Connect Chrome extension</CardTitle>
          <CardDescription>
            Create a revocable personal token, then paste it in the extension
            popup or send it with one click when this page was opened from the
            extension.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ExtensionConnect
            tokens={tokens}
            extensionIdHint={ext ?? process.env.NEXT_PUBLIC_EXTENSION_ID ?? null}
            downloadHref="/downloads/daily-league-extension.zip"
          />
        </CardContent>
      </Card>
      <p className="text-sm text-muted-foreground">
        Signed in as {user.email}. See docs/EXTENSION.md for install steps.
      </p>
    </main>
  );
}
