"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { setSelectedLeagueAction } from "@/app/actions";

export type LeagueSwitcherItem = {
  id: string;
  name: string;
};

export function LeagueSwitcher({
  leagues,
  selectedId,
}: {
  leagues: LeagueSwitcherItem[];
  selectedId: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname() || "/leagues";
  const [pending, startTransition] = useTransition();
  const selected =
    leagues.find((league) => league.id === selectedId) ?? leagues[0] ?? null;

  if (leagues.length === 0) {
    return (
      <button
        type="button"
        className="rounded-lg border border-border px-2.5 py-1.5 text-sm text-muted-foreground hover:text-foreground"
        onClick={() => router.push("/leagues")}
      >
        Join or create a league
      </button>
    );
  }

  return (
    <label className="flex min-w-0 items-center gap-2 text-sm">
      <span className="hidden text-muted-foreground sm:inline">League</span>
      <select
        aria-label="Switch league"
        className="max-w-[11rem] truncate rounded-lg border border-border bg-background px-2 py-1.5 text-foreground sm:max-w-[14rem]"
        disabled={pending}
        value={selected?.id ?? ""}
        onChange={(event) => {
          const leagueId = event.target.value;
          if (leagueId === "__join__") {
            router.push("/leagues");
            return;
          }
          const formData = new FormData();
          formData.set("leagueId", leagueId);
          formData.set("next", pathname);
          startTransition(() => {
            void setSelectedLeagueAction(formData);
          });
        }}
      >
        {leagues.map((league) => (
          <option key={league.id} value={league.id}>
            {league.name}
          </option>
        ))}
        <option value="__join__">Join or create a league…</option>
      </select>
    </label>
  );
}
