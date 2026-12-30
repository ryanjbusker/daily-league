"use client";

import { useMemo, useState, useTransition } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { RescorePreviewPanel } from "@/components/rescore-preview-panel";
import {
  gameFormSchema,
  gameFormToScoringConfig,
  type GameFormValues,
} from "@/lib/games/game-form-schema";
import { SCORING_KIND_OPTIONS } from "@/lib/games/scoring-kind";
import {
  scoringFormChanged,
  type ScoringApplyMode,
} from "@/lib/games/scoring-changed";
import type { RescorePreview } from "@/lib/games/rescore-types";
import { previewCurveSeries, previewNormalizedScores } from "@/lib/scoring/preview";
import { formatSecondsAsTime } from "@/lib/scoring/time";
import type { ScoringKind } from "@/lib/scoring/types";

const fieldClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm";
const labelClass = "flex flex-col gap-1 text-sm";

function emptyErrors(): Record<string, string> {
  return {};
}

export function GameForm({
  mode,
  defaults,
  catalogLocked = false,
  versions,
  action,
  previewRescore,
}: {
  mode: "create" | "edit";
  defaults: GameFormValues;
  catalogLocked?: boolean;
  versions?: Array<{
    version: number;
    formulaType: string;
    effectiveFrom: string;
  }>;
  action: (
    values: GameFormValues,
    options?: { applyMode?: ScoringApplyMode },
  ) => Promise<{ error?: string; rescored?: number } | void>;
  previewRescore?: (
    values: GameFormValues,
  ) => Promise<{ error?: string; preview?: RescorePreview }>;
}) {
  const [values, setValues] = useState<GameFormValues>(defaults);
  const [errors, setErrors] = useState<Record<string, string>>(emptyErrors);
  const [formError, setFormError] = useState<string | null>(null);
  const [applyMode, setApplyMode] = useState<ScoringApplyMode>("rescore_all");
  const [pendingPreview, setPendingPreview] = useState<RescorePreview | null>(null);
  const [pendingValues, setPendingValues] = useState<GameFormValues | null>(null);
  const [pending, startTransition] = useTransition();

  const scoringChanged =
    mode === "edit" ? scoringFormChanged(values, defaults) : false;

  const previewConfig = useMemo(() => {
    const parsed = gameFormSchema.safeParse(values);
    if (!parsed.success) return null;
    try {
      return gameFormToScoringConfig(parsed.data, 1).config;
    } catch {
      return null;
    }
  }, [values]);

  const sampleRows = previewConfig ? previewNormalizedScores(previewConfig, 5) : [];
  const chartRows = previewConfig ? previewCurveSeries(previewConfig, 25) : [];

  function setField<K extends keyof GameFormValues>(key: K, value: GameFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function onScoringKindChange(next: ScoringKind) {
    setValues((current) => {
      const updated = { ...current, scoringKind: next };
      if (next === "percent") {
        updated.minRaw = 0;
        updated.maxRaw = 100;
      }
      if (next === "log_multiplier") {
        updated.perfect = current.perfect ?? 1;
        updated.worst = current.worst ?? 1000;
      }
      if (next === "time") {
        updated.bestTime = current.bestTime || "0:30";
        updated.worstTime = current.worstTime || "5:00";
      }
      return updated;
    });
  }

  function save(parsed: GameFormValues, modeToUse: ScoringApplyMode) {
    startTransition(async () => {
      const result = await action(parsed, { applyMode: modeToUse });
      if (result?.error) setFormError(result.error);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.9fr)]">
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          setFormError(null);
          const parsed = gameFormSchema.safeParse(values);
          if (!parsed.success) {
            const next = emptyErrors();
            for (const issue of parsed.error.issues) {
              const key = String(issue.path[0] ?? "form");
              if (!next[key]) next[key] = issue.message;
            }
            setErrors(next);
            return;
          }
          setErrors(emptyErrors());

          if (
            mode === "edit" &&
            scoringFormChanged(parsed.data, defaults) &&
            applyMode === "rescore_all" &&
            previewRescore
          ) {
            startTransition(async () => {
              const result = await previewRescore(parsed.data);
              if (result.error) {
                setFormError(result.error);
                return;
              }
              if (!result.preview || result.preview.resultCount === 0) {
                save(parsed.data, "rescore_all");
                return;
              }
              setPendingValues(parsed.data);
              setPendingPreview(result.preview);
            });
            return;
          }

          save(
            parsed.data,
            mode === "edit" && scoringFormChanged(parsed.data, defaults)
              ? applyMode
              : "new_only",
          );
        }}
      >
        <label className={labelClass}>
          Name
          <input
            className={fieldClass}
            value={values.name}
            disabled={catalogLocked}
            onChange={(event) => setField("name", event.target.value)}
            required
          />
          {errors.name ? <span className="text-destructive">{errors.name}</span> : null}
        </label>

        <label className={labelClass}>
          URL (optional)
          <input
            className={fieldClass}
            value={values.url ?? ""}
            disabled={catalogLocked}
            placeholder="https://"
            onChange={(event) => setField("url", event.target.value)}
          />
          {errors.url ? <span className="text-destructive">{errors.url}</span> : null}
        </label>

        <label className={labelClass}>
          Description
          <textarea
            className="min-h-24 rounded-lg border border-input bg-background px-3 py-2 text-sm"
            value={values.description}
            disabled={catalogLocked}
            onChange={(event) => setField("description", event.target.value)}
          />
        </label>

        <label className={labelClass}>
          Scoring type
          <select
            className={fieldClass}
            value={values.scoringKind}
            onChange={(event) => onScoringKindChange(event.target.value as ScoringKind)}
          >
            {SCORING_KIND_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <span className="text-xs text-muted-foreground">
            {SCORING_KIND_OPTIONS.find((option) => option.value === values.scoringKind)?.help}
          </span>
        </label>

        {values.scoringKind === "points_max" || values.scoringKind === "lower_is_better" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelClass}>
              {values.scoringKind === "lower_is_better" ? "Best (lowest)" : "Minimum"}
              <input
                className={fieldClass}
                type="number"
                step="any"
                value={values.minRaw ?? ""}
                onChange={(event) => setField("minRaw", Number(event.target.value))}
              />
              {errors.minRaw ? (
                <span className="text-destructive">{errors.minRaw}</span>
              ) : null}
            </label>
            <label className={labelClass}>
              {values.scoringKind === "lower_is_better" ? "Worst cap" : "Maximum"}
              <input
                className={fieldClass}
                type="number"
                step="any"
                value={values.maxRaw ?? ""}
                onChange={(event) => setField("maxRaw", Number(event.target.value))}
              />
              {errors.maxRaw ? (
                <span className="text-destructive">{errors.maxRaw}</span>
              ) : null}
            </label>
          </div>
        ) : null}

        {values.scoringKind === "log_multiplier" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelClass}>
              Perfect (usually 1)
              <input
                className={fieldClass}
                type="number"
                step="any"
                value={values.perfect ?? ""}
                onChange={(event) => setField("perfect", Number(event.target.value))}
              />
              {errors.perfect ? (
                <span className="text-destructive">{errors.perfect}</span>
              ) : null}
            </label>
            <label className={labelClass}>
              Worst cap
              <input
                className={fieldClass}
                type="number"
                step="any"
                value={values.worst ?? ""}
                onChange={(event) => setField("worst", Number(event.target.value))}
              />
              {errors.worst ? (
                <span className="text-destructive">{errors.worst}</span>
              ) : null}
            </label>
          </div>
        ) : null}

        {values.scoringKind === "time" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelClass}>
              Best time (mm:ss)
              <input
                className={fieldClass}
                value={values.bestTime ?? ""}
                placeholder="0:45"
                onChange={(event) => setField("bestTime", event.target.value)}
              />
              {errors.bestTime ? (
                <span className="text-destructive">{errors.bestTime}</span>
              ) : null}
            </label>
            <label className={labelClass}>
              Worst cap (mm:ss)
              <input
                className={fieldClass}
                value={values.worstTime ?? ""}
                placeholder="5:00"
                onChange={(event) => setField("worstTime", event.target.value)}
              />
              {errors.worstTime ? (
                <span className="text-destructive">{errors.worstTime}</span>
              ) : null}
            </label>
          </div>
        ) : null}

        {values.scoringKind === "percent" ? (
          <p className="text-sm text-muted-foreground">
            Accuracy maps 0% → 0 and 100% → 100 on the league scale.
          </p>
        ) : null}

        {!catalogLocked ? (
          <fieldset className="flex flex-col gap-2 rounded-xl border border-border/80 p-3">
            <legend className="px-1 text-sm font-medium">Share parser</legend>
            <label className={labelClass}>
              Mode
              <select
                className={fieldClass}
                value={values.parserMode ?? "none"}
                onChange={(event) =>
                  setField(
                    "parserMode",
                    event.target.value as GameFormValues["parserMode"],
                  )
                }
              >
                <option value="none">No parser (manual only)</option>
                <option value="regex">Regex with named groups</option>
              </select>
            </label>
            {values.parserMode === "regex" ? (
              <>
                <label className={labelClass}>
                  Pattern
                  <input
                    className={fieldClass}
                    value={values.parserPattern ?? ""}
                    placeholder={"GameName\\s+#(?<puzzle>\\d+)\\s+(?<score>\\d+)"}
                    onChange={(event) => setField("parserPattern", event.target.value)}
                  />
                  <span className="text-xs text-muted-foreground">
                    Named groups: score (required), puzzle, date (YYYY-MM-DD).
                  </span>
                </label>
                <label className={labelClass}>
                  Header hint (optional)
                  <input
                    className={fieldClass}
                    value={values.parserHeader ?? ""}
                    placeholder="GameName"
                    onChange={(event) => setField("parserHeader", event.target.value)}
                  />
                </label>
                <label className={labelClass}>
                  Puzzle epoch YYYY-MM-DD (optional)
                  <input
                    className={fieldClass}
                    value={values.parserPuzzleEpoch ?? ""}
                    placeholder="2026-01-01"
                    onChange={(event) =>
                      setField("parserPuzzleEpoch", event.target.value)
                    }
                  />
                </label>
              </>
            ) : null}
            <label className={labelClass}>
              Extension site patterns (optional)
              <textarea
                className="min-h-20 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                value={values.sitePatterns ?? ""}
                placeholder={"https://example.com/*\nhttps://www.example.com/*"}
                onChange={(event) => setField("sitePatterns", event.target.value)}
              />
              <span className="text-xs text-muted-foreground">
                Chrome match patterns so the extension can capture this game
                without a rebuild. One per line.
              </span>
            </label>
          </fieldset>
        ) : null}

        <label className={labelClass}>
          Weight
          <input
            className={fieldClass}
            type="number"
            step="any"
            min="0.01"
            value={values.weight}
            onChange={(event) => setField("weight", Number(event.target.value))}
          />
          <span className="text-xs text-muted-foreground">
            Live on the overall leaderboard only. Does not change stored
            per-game normalized scores.
          </span>
          {errors.weight ? (
            <span className="text-destructive">{errors.weight}</span>
          ) : null}
        </label>

        <label className={labelClass}>
          Curve · reward the top end more
          <input
            type="range"
            min={0.25}
            max={4}
            step={0.05}
            value={values.curveExponent}
            onChange={(event) => setField("curveExponent", Number(event.target.value))}
          />
          <span className="text-xs text-muted-foreground">
            Exponent {Number(values.curveExponent).toFixed(2)} · 1.00 is linear
          </span>
        </label>

        {scoringChanged ? (
          <fieldset className="flex flex-col gap-2 rounded-xl border border-border/80 p-3">
            <legend className="px-1 text-sm font-medium">Apply scoring change</legend>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                name="applyMode"
                className="mt-1"
                checked={applyMode === "rescore_all"}
                onChange={() => setApplyMode("rescore_all")}
              />
              <span>
                <span className="font-medium">Re-score all past results</span>
                <span className="block text-xs text-muted-foreground">
                  Recalculate every stored normalized score from its raw value
                  under the new formula. Recommended default.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                name="applyMode"
                className="mt-1"
                checked={applyMode === "new_only"}
                onChange={() => setApplyMode("new_only")}
              />
              <span>
                <span className="font-medium">Apply to new scores only</span>
                <span className="block text-xs text-muted-foreground">
                  Keep existing normalized scores on the old formula version.
                </span>
              </span>
            </label>
          </fieldset>
        ) : null}

        {pendingPreview && pendingValues ? (
          <RescorePreviewPanel
            preview={pendingPreview}
            pending={pending}
            confirmLabel={`Save and re-score ${pendingPreview.changedCount} result${
              pendingPreview.changedCount === 1 ? "" : "s"
            }`}
            onCancel={() => {
              setPendingPreview(null);
              setPendingValues(null);
            }}
            onConfirm={() => {
              const toSave = pendingValues;
              setPendingPreview(null);
              setPendingValues(null);
              save(toSave, "rescore_all");
            }}
          />
        ) : null}

        {formError ? <p className="text-sm text-destructive">{formError}</p> : null}

        {!pendingPreview ? (
          <Button type="submit" disabled={pending} className="w-full sm:w-auto">
            {pending
              ? "Saving…"
              : mode === "create"
                ? "Add game"
                : "Save game"}
          </Button>
        ) : null}

        {catalogLocked ? (
          <p className="text-xs text-muted-foreground">
            This is a seeded catalog game. Name and URL stay shared; changing
            scoring creates a new formula version for this league only.
          </p>
        ) : null}
      </form>

      <aside className="flex flex-col gap-4 rounded-xl border border-border/80 bg-card/40 p-4">
        <div>
          <h2 className="font-heading text-base font-medium">Live preview</h2>
          <p className="text-sm text-muted-foreground">
            Sample raw values scored by the same engine the server uses.
          </p>
        </div>

        {previewConfig ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="py-1 pr-3 font-medium">Raw</th>
                    <th className="py-1 font-medium">Normalized</th>
                  </tr>
                </thead>
                <tbody>
                  {sampleRows.map((row) => (
                    <tr key={row.raw} className="border-t border-border/60">
                      <td className="py-1.5 pr-3 font-mono">
                        {values.scoringKind === "time"
                          ? formatSecondsAsTime(row.raw)
                          : Number(row.raw.toPrecision(6))}
                      </td>
                      <td className="py-1.5 font-mono">
                        {row.normalized.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="h-48 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartRows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="raw"
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    tickFormatter={(value: number) =>
                      values.scoringKind === "time"
                        ? formatSecondsAsTime(value)
                        : String(Math.round(value * 100) / 100)
                    }
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    width={36}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                    }}
                    formatter={(value) => [
                      typeof value === "number" ? value.toFixed(2) : String(value ?? ""),
                      "Normalized",
                    ]}
                    labelFormatter={(label) =>
                      `Raw ${
                        values.scoringKind === "time"
                          ? formatSecondsAsTime(Number(label))
                          : label
                      }`
                    }
                  />
                  <Line
                    type="monotone"
                    dataKey="normalized"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Fix the form values to see a preview.
          </p>
        )}

        {versions && versions.length > 0 ? (
          <div className="border-t border-border/70 pt-3">
            <h3 className="mb-2 text-sm font-medium">Version history</h3>
            <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
              {versions.map((version) => (
                <li key={version.version}>
                  v{version.version} · {version.formulaType} ·{" "}
                  {new Date(version.effectiveFrom).toLocaleString()}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
