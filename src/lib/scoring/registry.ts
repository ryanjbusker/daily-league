import { scoreWithConfig } from "./engine";
import { closenessExampleScoring } from "./games/closeness";
import { fermiScoring, validateFermiRaw } from "./games/fermi";
import { krillionScoring, validateKrillionRaw } from "./games/krillion";
import { maptapScoring, validateMapTapRaw } from "./games/maptap";
import { noillirkScoring, validateNoillirkRaw } from "./games/noillirk";
import {
  ScoringError,
  type ScoreResult,
  type ScoringConfig,
} from "./types";

export interface GameScoringDefinition {
  slug: string;
  name: string;
  config: ScoringConfig;
  validateRaw: (raw: number) => void;
}

const definitions: GameScoringDefinition[] = [
  {
    slug: "krillion",
    name: "Krillion",
    config: krillionScoring,
    validateRaw: validateKrillionRaw,
  },
  {
    slug: "noillirk",
    name: "Noillirk",
    config: noillirkScoring,
    validateRaw: validateNoillirkRaw,
  },
  {
    slug: "fermi",
    name: "Fermi",
    config: fermiScoring,
    validateRaw: validateFermiRaw,
  },
  {
    slug: "maptap",
    name: "MapTap",
    config: maptapScoring,
    validateRaw: validateMapTapRaw,
  },
];

const bySlug = new Map(definitions.map((definition) => [definition.slug, definition]));

export function listGameScoring(): GameScoringDefinition[] {
  return definitions.map((definition) => ({ ...definition }));
}

export function getGameScoring(slug: string): GameScoringDefinition {
  const definition = bySlug.get(slug);
  if (!definition) {
    throw new ScoringError(`No scoring definition for game "${slug}"`);
  }
  return definition;
}

/** Score a known game with its current proposed config. */
export function scoreGame(slug: string, rawScore: number): ScoreResult {
  const definition = getGameScoring(slug);
  definition.validateRaw(rawScore);
  return scoreWithConfig(rawScore, definition.config);
}

/**
 * Score any config, including a game that is not in the built-in registry.
 * Leaderboard code should consume the normalized result, not the game slug.
 */
export function scoreConfiguredGame(
  rawScore: number,
  config: ScoringConfig,
): ScoreResult {
  return scoreWithConfig(rawScore, config);
}

export { closenessExampleScoring };
