import { scoreWithConfig } from "./engine";
import type { ScoringConfig } from "./types";

export interface PreviewPoint {
  raw: number;
  normalized: number;
}

/** Build evenly spaced raw samples across the config range for live previews. */
export function previewSampleRaws(config: ScoringConfig, count = 5): number[] {
  const samples = Math.max(2, Math.floor(count));
  if (config.maxRaw === config.minRaw) {
    return [config.minRaw];
  }
  const out: number[] = [];
  for (let index = 0; index < samples; index += 1) {
    const t = index / (samples - 1);
    out.push(config.minRaw + t * (config.maxRaw - config.minRaw));
  }
  return out;
}

/** Score sample raws with the same engine the server uses. */
export function previewNormalizedScores(
  config: ScoringConfig,
  count = 5,
): PreviewPoint[] {
  return previewSampleRaws(config, count).map((raw) => ({
    raw,
    normalized: scoreWithConfig(raw, config).normalizedScore,
  }));
}

/** Dense series for a raw → normalized chart. */
export function previewCurveSeries(
  config: ScoringConfig,
  points = 25,
): PreviewPoint[] {
  return previewNormalizedScores(config, points);
}
