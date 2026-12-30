"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/client";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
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
        const inviteCode = String(form.get("inviteCode") ?? "");

        const result =
          mode === "sign-up"
            ? await authClient.signUp.email({
                email,
                password,
                name,
                fetchOptions: {
                  headers: inviteCode
                    ? { "x-daily-league-invite": inviteCode }
                    : undefined,
                },
              })
            : await authClient.signIn.email({ email, password });

        setPending(false);
        if (result.error) {
          setError(result.error.message ?? "Could not continue");
          return;
        }

        if (mode === "sign-up" && inviteCode) {
          const join = await fetch("/api/join", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ inviteCode }),
          });
          if (!join.ok) {
            setError("Account created, but the invite code could not be used");
            router.push("/join");
            return;
          }
        }

        router.push("/leagues");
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
            className="h-10 rounded-lg border border-input bg-background px-3"
            placeholder="Leave blank only for the first owner"
          />
        </label>
      ) : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Working…" : mode === "sign-up" ? "Create account" : "Sign in"}
      </Button>
    </form>
  );
}
