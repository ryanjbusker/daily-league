"use client";

import { Button } from "@/components/ui/button";
import type { RescorePreview } from "@/lib/games/rescore-types";

export function RescorePreviewPanel({
  preview,
  pending,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  preview: RescorePreview;
  pending: boolean;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card/60 p-4">
      <div>
        <h3 className="font-heading text-base font-medium">Confirm re-score</h3>
        <p className="text-sm text-muted-foreground">
          {preview.resultCount === 0
            ? "There are no past results for this game yet."
            : `${preview.changedCount} of ${preview.resultCount} result${
                preview.resultCount === 1 ? "" : "s"
              } will update. Raw scores stay the same.`}
        </p>
      </div>

      {preview.samples.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 pr-3 font-medium">Player</th>
                <th className="py-1 pr-3 font-medium">Date</th>
                <th className="py-1 pr-3 font-medium">Raw</th>
                <th className="py-1 pr-3 font-medium">Before</th>
                <th className="py-1 font-medium">After</th>
              </tr>
            </thead>
            <tbody>
              {preview.samples.map((sample) => (
                <tr key={sample.resultId} className="border-t border-border/60">
                  <td className="py-1.5 pr-3">{sample.playerName}</td>
                  <td className="py-1.5 pr-3 font-mono text-xs">{sample.gameDate}</td>
                  <td className="py-1.5 pr-3 font-mono">{sample.rawScore}</td>
                  <td className="py-1.5 pr-3 font-mono">
                    {sample.previousNormalized.toFixed(2)}
                    <span className="ml-1 text-xs text-muted-foreground">
                      v{sample.previousFormulaVersion}
                    </span>
                  </td>
                  <td className="py-1.5 font-mono">
                    {sample.newNormalized.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={pending} onClick={onConfirm}>
          {pending ? "Working…" : confirmLabel}
        </Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
