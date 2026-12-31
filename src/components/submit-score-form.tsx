"use client";

import { useMemo, useState } from "react";
import { submitResultAction } from "@/app/actions";
import {
  ChooseLeagues,
  type ChooseLeagueOption,
} from "@/components/choose-leagues";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { parseTimeToSeconds } from "@/lib/scoring/time";
import type { InputKind } from "@/lib/scoring/types";

export interface SubmitGameOption {
  gameId: string;
  name: string;
  inputKind: InputKind;
  scoringKind: string;
}

export function SubmitScoreForm({
  leagueId,
  leagues,
  games,
  today,
  error,
}: {
  leagueId: string;
  leagues: ChooseLeagueOption[];
  games: SubmitGameOption[];
  today: string;
  error?: string;
}) {
  const [gameId, setGameId] = useState(games[0]?.gameId ?? "");
  const [rawText, setRawText] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [selectedLeagueIds, setSelectedLeagueIds] = useState<string[]>(() =>
    leagues.map((league) => league.id),
  );

  const selected = useMemo(
    () => games.find((game) => game.gameId === gameId) ?? games[0],
    [gameId, games],
  );

  const inputKind = selected?.inputKind ?? "number";

  return (
    <form
      action={async (formData) => {
        setLocalError(null);
        if (leagues.length > 1 && selectedLeagueIds.length === 0) {
          setLocalError("Select at least one league");
          return;
        }
        if (inputKind === "time") {
          try {
            const seconds = parseTimeToSeconds(rawText);
            formData.set("rawScore", String(seconds));
          } catch (parseError) {
            setLocalError(
              parseError instanceof Error ? parseError.message : "Invalid time",
            );
            return;
          }
        }
        for (const id of selectedLeagueIds) {
          formData.append("leagueIds", id);
        }
        await submitResultAction(formData);
      }}
      className="flex max-w-md flex-col gap-4"
    >
      <input type="hidden" name="leagueId" value={leagueId} />
      <ChooseLeagues
        leagues={leagues}
        selectedIds={selectedLeagueIds}
        onChange={setSelectedLeagueIds}
        idPrefix="manual-league"
      />
      <label className="flex flex-col gap-1 text-sm">
        Game
        <select
          name="gameId"
          required
          value={gameId}
          onChange={(event) => {
            setGameId(event.target.value);
            setRawText("");
            setLocalError(null);
          }}
          className="h-10 rounded-lg border border-input bg-background px-3"
        >
          {games.map((game) => (
            <option key={game.gameId} value={game.gameId}>
              {game.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Game date
        <input
          name="gameDate"
          type="date"
          required
          defaultValue={today}
          max={today}
          className="h-10 rounded-lg border border-input bg-background px-3"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {inputKind === "time"
          ? "Time (mm:ss)"
          : inputKind === "percent"
            ? "Accuracy (%)"
            : inputKind === "decimal"
              ? "Multiplier"
              : "Raw score"}
        {inputKind === "time" ? (
          <input
            value={rawText}
            onChange={(event) => setRawText(event.target.value)}
            placeholder="1:23"
            required
            className="h-10 rounded-lg border border-input bg-background px-3"
          />
        ) : (
          <input
            name="rawScore"
            type="number"
            step={
              inputKind === "decimal"
                ? "0.01"
                : inputKind === "percent"
                  ? "0.1"
                  : "any"
            }
            min={inputKind === "percent" ? 0 : undefined}
            max={inputKind === "percent" ? 100 : undefined}
            required
            className="h-10 rounded-lg border border-input bg-background px-3"
          />
        )}
      </label>
      <FormError message={localError ?? error} />
      <Button type="submit">Submit score</Button>
    </form>
  );
}
