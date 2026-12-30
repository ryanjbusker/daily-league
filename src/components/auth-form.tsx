"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/client";

function GoogleMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#4285F4"
        d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3l3.1 2.4c1.8-1.7 2.9-4.1 2.9-7.2z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 5-.9 6.6-2.4l-3.1-2.4c-.9.6-2 1-3.5 1-2.7 0-5-1.8-5.8-4.3l-3.1 2.4C4.7 19.5 8.1 22 12 22z"
      />
      <path
        fill="#FBBC05"
        d="M6.2 13.9A5.9 5.9 0 0 1 5.9 12c0-.7.1-1.3.3-1.9L3.1 7.7A9.9 9.9 0 0 0 2 12c0 1.6.4 3.1 1.1 4.3l3.1-2.4z"
      />
      <path
        fill="#EA4335"
        d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.8-2.8C17 2.7 14.7 1.8 12 1.8 8.1 1.8 4.7 4.1 3.1 7.7l3.1 2.4C7 7.7 9.3 5.9 12 5.9z"
      />
    </svg>
  );
}

export function AuthForm({
  mode,
  googleEnabled = false,
  callbackURL = "/leagues",
}: {
  mode: "sign-in" | "sign-up";
  googleEnabled?: boolean;
  /** Where to land after a successful sign-in (internal path only). */
  callbackURL?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const successPath =
    callbackURL.startsWith("/") && !callbackURL.startsWith("//")
      ? callbackURL
      : "/leagues";

  async function continueWithGoogle() {
    setPending(true);
    setError(null);
    const trimmedInvite = inviteCode.trim();
    const result = await authClient.signIn.social({
      provider: "google",
      callbackURL: successPath,
      errorCallbackURL: mode === "sign-up" ? "/sign-up" : "/sign-in",
      // New accounts only from sign-up (Google has disableImplicitSignUp).
      requestSignUp: mode === "sign-up",
      ...(trimmedInvite ? { additionalData: { inviteCode: trimmedInvite } } : {}),
      fetchOptions: {
        headers: trimmedInvite
          ? { "x-daily-league-invite": trimmedInvite }
          : undefined,
      },
    });
    setPending(false);
    if (result.error) {
      setError(result.error.message ?? "Could not continue with Google");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-col gap-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          setError(null);
          const form = new FormData(event.currentTarget);
          const email = String(form.get("email") ?? "");
          const password = String(form.get("password") ?? "");
          const name = String(form.get("name") ?? "");
          const formInvite = String(form.get("inviteCode") ?? "");

          const result =
            mode === "sign-up"
              ? await authClient.signUp.email({
                  email,
                  password,
                  name,
                  fetchOptions: {
                    headers: formInvite
                      ? { "x-daily-league-invite": formInvite }
                      : undefined,
                  },
                })
              : await authClient.signIn.email({ email, password });

          setPending(false);
          if (result.error) {
            setError(result.error.message ?? "Could not continue");
            return;
          }

          if (mode === "sign-up" && formInvite) {
            const join = await fetch("/api/join", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ inviteCode: formInvite }),
            });
            if (!join.ok) {
              setError("Account created, but the invite code could not be used");
              router.push("/join");
              return;
            }
          }

          router.push(successPath);
          router.refresh();
        }}
      >
        {mode === "sign-up" ? (
          <label className="flex flex-col gap-1 text-sm">
            Name
            <input
              name="name"
              required
              className="h-10 rounded-lg border border-input bg-background px-3"
            />
          </label>
        ) : null}
        <label className="flex flex-col gap-1 text-sm">
          Email
          <input
            name="email"
            type="email"
            required
            className="h-10 rounded-lg border border-input bg-background px-3"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Password
          <input
            name="password"
            type="password"
            required
            minLength={8}
            className="h-10 rounded-lg border border-input bg-background px-3"
          />
        </label>
        {mode === "sign-up" ? (
          <label className="flex flex-col gap-1 text-sm">
            Invite code
            <input
              name="inviteCode"
              value={inviteCode}
              onChange={(event) => setInviteCode(event.target.value)}
              className="h-10 rounded-lg border border-input bg-background px-3"
              placeholder="Leave blank only for the first owner"
            />
          </label>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Working…" : mode === "sign-up" ? "Create account" : "Sign in"}
        </Button>
      </form>

      {googleEnabled ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or
            <span className="h-px flex-1 bg-border" />
          </div>
          {mode === "sign-up" ? (
            <p className="text-xs text-muted-foreground">
              Enter your invite code above before continuing with Google. The first
              owner can leave it blank.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Existing accounts sign in with Google. New players need an invite on
              the sign-up page.
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            className="w-full border-border bg-card text-foreground hover:bg-muted"
            onClick={() => {
              void continueWithGoogle();
            }}
          >
            <GoogleMark className="size-4" />
            Continue with Google
          </Button>
        </div>
      ) : null}
    </div>
  );
}
