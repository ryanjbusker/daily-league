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
  const { ext } = await searchParams;
  const next = ext
    ? `/extension/connect?ext=${encodeURIComponent(ext)}`
    : "/extension/connect";
  const user = await requireUser({ next });
  const tokens = await listApiTokens(user.id);
  const extensionId =
    ext ?? process.env.NEXT_PUBLIC_EXTENSION_ID ?? null;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <Card>
        <CardHeader>
          <CardTitle>Connect Chrome extension</CardTitle>
          <CardDescription>
            You’re signed in{user.email ? ` as ${user.email}` : ""}. If you opened
            this from the extension, we’ll link it automatically — no token
            paste.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ExtensionConnect
            tokens={tokens}
            extensionIdHint={extensionId}
            downloadHref="/downloads/daily-league-extension.zip"
            autoLink={Boolean(ext)}
          />
        </CardContent>
      </Card>
      <p className="text-sm text-muted-foreground">
        See docs/EXTENSION.md for install steps. Manual tokens remain under
        Advanced.
      </p>
    </main>
  );
}
