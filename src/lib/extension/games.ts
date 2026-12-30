import "server-only";

import { getPool } from "@/lib/db/client";
import { listLeagues } from "@/lib/leagues/service";

export interface ExtensionGamePattern {
  slug: string;
  name: string;
  patterns: string[];
  url: string | null;
}

/** Catalog + custom games the user can capture, with host match patterns. */
export async function listExtensionGamePatterns(
  userId: string,
): Promise<ExtensionGamePattern[]> {
  const leagues = await listLeagues(userId);
  if (leagues.length === 0) {
    return catalogPatterns();
  }
  const leagueIds = leagues.map((league) => league.id);
  const result = await getPool().query<{
    slug: string;
    name: string;
    url: string | null;
    sitePatterns: string[] | null;
  }>(
    `SELECT DISTINCT ON (games.slug)
       games.slug,
       games.name,
       games.url,
       games.site_patterns AS "sitePatterns"
     FROM league_games
     JOIN games ON games.id = league_games.game_id
     WHERE league_games.league_id = ANY($1::uuid[])
       AND league_games.active = true
       AND games.active = true
     ORDER BY games.slug, games.league_id NULLS FIRST`,
    [leagueIds],
  );

  const rows = result.rows
    .map((row) => ({
      slug: row.slug,
      name: row.name,
      url: row.url,
      patterns: (row.sitePatterns ?? []).filter(Boolean),
    }))
    .filter((row) => row.patterns.length > 0);

  return rows.length > 0 ? rows : catalogPatterns();
}

function catalogPatterns(): ExtensionGamePattern[] {
  return [
    {
      slug: "krillion",
      name: "Krillion",
      url: "https://krillion.io/",
      patterns: ["https://krillion.io/*"],
    },
    {
      slug: "noillirk",
      name: "Noillirk",
      url: "https://noillirk.com/",
      patterns: [
        "https://noillirk.com/*",
        "https://*.noillirk.com/*",
        "https://playdaily.org/noillirk*",
      ],
    },
    {
      slug: "fermi",
      name: "Fermi",
      url: "https://fermi.gg/",
      patterns: ["https://fermi.gg/*"],
    },
    {
      slug: "maptap",
      name: "MapTap",
      url: "https://maptap.gg/",
      patterns: ["https://maptap.gg/*", "https://www.maptap.gg/*"],
    },
  ];
}
