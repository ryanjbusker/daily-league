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
import {
  gameFormSchema,
  gameFormToScoringConfig,
  type GameFormValues,
} from "@/lib/games/game-form-schema";
import { SCORING_KIND_OPTIONS } from "@/lib/games/scoring-kind";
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
}: {
  mode: "create" | "edit";
  defaults: GameFormValues;
  catalogLocked?: boolean;
  versions?: Array<{
    version: number;
    formulaType: string;
    effectiveFrom: string;
  }>;
  action: (values: GameFormValues) => Promise<{ error?: string } | void>;
}) {
  const [values, setValues] = useState<GameFormValues>(defaults);
  const [errors, setErrors] = useState<Record<string, string>>(emptyErrors);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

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
          startTransition(async () => {
            const result = await action(parsed.data);
            if (result?.error) setFormError(result.error);
          });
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

        {formError ? <p className="text-sm text-destructive">{formError}</p> : null}

        <Button type="submit" disabled={pending} className="w-full sm:w-auto">
          {pending
            ? "Saving…"
            : mode === "create"
              ? "Add game"
              : "Save game"}
        </Button>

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
