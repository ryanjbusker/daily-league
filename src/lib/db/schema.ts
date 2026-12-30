import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

/** Better Auth core tables. Property names match Better Auth field names. */
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull(),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    idToken: text("id_token"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

export const profiles = pgTable("profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  avatarUrl: text("avatar_url"),
  ...timestamps,
});

export const games = pgTable(
  "games",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Null = seeded catalog game shared across leagues. Set = league-owned custom game.
    leagueId: uuid("league_id"),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    url: text("url"),
    inputKind: text("input_kind").notNull().default("number"),
    parserConfig: jsonb("parser_config").notNull().default({}),
    sitePatterns: text("site_patterns").array().notNull().default([]),
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (table) => [index("games_league_id_idx").on(table.leagueId)],
);

export const apiTokens = pgTable(
  "api_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    tokenPrefix: text("token_prefix").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    scopes: text("scopes").array().notNull().default(["ingest"]),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [index("api_tokens_user_id_idx").on(table.userId)],
);

export const scoringConfigs = pgTable(
  "scoring_configs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "restrict" }),
    version: integer("version").notNull(),
    formulaType: text("formula_type").notNull(),
    direction: text("direction").notNull(),
    minRaw: numeric("min_raw", { precision: 12, scale: 4 }).notNull(),
    maxRaw: numeric("max_raw", { precision: 12, scale: 4 }).notNull(),
    params: jsonb("params").notNull().default({}),
    effectiveFrom: timestamp("effective_from", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("scoring_configs_game_version_idx").on(table.gameId, table.version),
  ],
);

export const leagues = pgTable("leagues", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  ownerUserId: text("owner_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "restrict" }),
  inviteCode: text("invite_code").notNull().unique(),
  settings: jsonb("settings").notNull().default({}),
  ...timestamps,
});

export const leagueMembers = pgTable(
  "league_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leagueId: uuid("league_id")
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    status: text("status").notNull().default("active"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("league_members_league_user_idx").on(table.leagueId, table.userId),
    index("league_members_user_id_idx").on(table.userId),
  ],
);

export const leagueGames = pgTable(
  "league_games",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leagueId: uuid("league_id")
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "restrict" }),
    scoringConfigId: uuid("scoring_config_id").references(() => scoringConfigs.id, {
      onDelete: "restrict",
    }),
    weight: numeric("weight", { precision: 8, scale: 4 }).notNull().default("1"),
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("league_games_league_game_idx").on(table.leagueId, table.gameId),
  ],
);

export const gameResults = pgTable(
  "game_results",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    leagueId: uuid("league_id")
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "restrict" }),
    gameDate: date("game_date").notNull(),
    rawScore: numeric("raw_score", { precision: 12, scale: 4 }).notNull(),
    normalizedScore: numeric("normalized_score", { precision: 6, scale: 2 }).notNull(),
    scoringConfigId: uuid("scoring_config_id")
      .notNull()
      .references(() => scoringConfigs.id, { onDelete: "restrict" }),
    formulaVersion: integer("formula_version").notNull(),
    rawMetadata: jsonb("raw_metadata").notNull().default({}),
    status: text("status").notNull().default("active"),
    submittedAt: timestamp("submitted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    ...timestamps,
  },
  (table) => [
    index("game_results_league_date_idx").on(table.leagueId, table.gameDate),
    index("game_results_user_id_idx").on(table.userId),
  ],
);

export const scoreCorrections = pgTable(
  "score_corrections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    resultId: uuid("result_id")
      .notNull()
      .references(() => gameResults.id, { onDelete: "cascade" }),
    leagueId: uuid("league_id")
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    requestedBy: text("requested_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    proposedRaw: numeric("proposed_raw", { precision: 12, scale: 4 }).notNull(),
    proposedNormalized: numeric("proposed_normalized", {
      precision: 6,
      scale: 2,
    }).notNull(),
    scoringConfigId: uuid("scoring_config_id")
      .notNull()
      .references(() => scoringConfigs.id, { onDelete: "restrict" }),
    formulaVersion: integer("formula_version").notNull(),
    status: text("status").notNull().default("pending"),
    reviewedBy: text("reviewed_by").references(() => user.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("score_corrections_league_status_idx").on(table.leagueId, table.status),
  ],
);

/** Audit rows written when a manager re-scores past results under a formula. */
export const resultScoreHistory = pgTable(
  "result_score_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    resultId: uuid("result_id")
      .notNull()
      .references(() => gameResults.id, { onDelete: "cascade" }),
    leagueId: uuid("league_id")
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "restrict" }),
    rawScore: numeric("raw_score", { precision: 12, scale: 4 }).notNull(),
    previousNormalizedScore: numeric("previous_normalized_score", {
      precision: 6,
      scale: 2,
    }).notNull(),
    previousScoringConfigId: uuid("previous_scoring_config_id")
      .notNull()
      .references(() => scoringConfigs.id, { onDelete: "restrict" }),
    previousFormulaVersion: integer("previous_formula_version").notNull(),
    newNormalizedScore: numeric("new_normalized_score", {
      precision: 6,
      scale: 2,
    }).notNull(),
    newScoringConfigId: uuid("new_scoring_config_id")
      .notNull()
      .references(() => scoringConfigs.id, { onDelete: "restrict" }),
    newFormulaVersion: integer("new_formula_version").notNull(),
    triggeredBy: text("triggered_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("result_score_history_result_id_idx").on(table.resultId),
    index("result_score_history_league_game_idx").on(table.leagueId, table.gameId),
  ],
);

export const linkedIdentities = pgTable(
  "linked_identities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    value: text("value").notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verifiedBy: text("verified_by").references(() => user.id, {
      onDelete: "set null",
    }),
    ...timestamps,
  },
  (table) => [index("linked_identities_user_id_idx").on(table.userId)],
);

export const ingestMessages = pgTable(
  "ingest_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    channel: text("channel").notNull(),
    senderKind: text("sender_kind"),
    senderValue: text("sender_value"),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    leagueId: uuid("league_id").references(() => leagues.id, {
      onDelete: "set null",
    }),
    rawText: text("raw_text"),
    imageRefs: jsonb("image_refs").notNull().default([]),
    receivedAt: timestamp("received_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    externalId: text("external_id"),
    status: text("status").notNull().default("received"),
    parseOutcome: jsonb("parse_outcome").notNull().default({}),
    createdResultIds: uuid("created_result_ids").array().notNull().default([]),
    errorMessage: text("error_message"),
    ...timestamps,
  },
  (table) => [
    index("ingest_messages_league_received_idx").on(table.leagueId, table.receivedAt),
    index("ingest_messages_status_idx").on(table.status, table.receivedAt),
  ],
);

export const authSchema = {
  user,
  session,
  account,
  verification,
};
