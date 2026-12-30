"use client";

import { useState, useTransition } from "react";
import {
  previewCurrentRescoreAction,
  rescoreCurrentGameAction,
} from "@/app/actions";
import { Button } from "@/components/ui/button";
import { RescorePreviewPanel } from "@/components/rescore-preview-panel";
import type { RescorePreview } from "@/lib/games/rescore-types";

export function RescorePastButton({
  leagueId,
  gameId,
}: {
  leagueId: string;
  gameId: string;
}) {
  const [pending, startTransition] = useTransition();
  const [preview, setPreview] = useState<RescorePreview | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-3">
      {!preview ? (
        <>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => {
              setError(null);
              startTransition(async () => {
                const result = await previewCurrentRescoreAction(leagueId, gameId);
                if (result.error) {
                  setError(result.error);
                  return;
                }
                setPreview(result.preview ?? null);
              });
            }}
          >
            {pending ? "Checking…" : "Re-score past results"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Recompute every stored normalized score for this league game from its
            raw value using the current formula version. Raw scores never change.
          </p>
        </>
      ) : (
        <RescorePreviewPanel
          preview={preview}
          pending={pending}
          confirmLabel={
            preview.resultCount === 0
              ? "Done"
              : `Re-score ${preview.changedCount} result${
                  preview.changedCount === 1 ? "" : "s"
                }`
          }
          onCancel={() => setPreview(null)}
          onConfirm={() => {
            if (preview.resultCount === 0) {
              setPreview(null);
              return;
            }
            startTransition(async () => {
              const result = await rescoreCurrentGameAction(leagueId, gameId);
              if (result?.error) setError(result.error);
            });
          }}
        />
      )}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
