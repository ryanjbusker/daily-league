import Link from "next/link";
import { SignOutButton } from "@/components/sign-out-button";
import { getOptionalUser } from "@/lib/session";

export async function AppHeader() {
  const user = await getOptionalUser();
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href={user ? "/leagues" : "/"} className="font-heading text-lg font-semibold">
          Daily League
        </Link>
        <nav className="flex items-center gap-3 text-sm">
          {user ? (
            <>
              <Link href="/leagues" className="text-muted-foreground hover:text-foreground">
                Leagues
              </Link>
              <Link href="/join" className="text-muted-foreground hover:text-foreground">
                Join
              </Link>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link href="/sign-in" className="text-muted-foreground hover:text-foreground">
                Sign in
              </Link>
              <Link href="/sign-up" className="text-muted-foreground hover:text-foreground">
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
