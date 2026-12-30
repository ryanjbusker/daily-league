"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  gameFormSchema,
  gameFormToScoringConfig,
  type GameFormValues,
} from "@/lib/games/game-form-schema";
import { createLeagueGame, updateLeagueGame } from "@/lib/games/manage";
import {
  previewRescoreCurrentConfig,
  previewRescoreWithConfig,
  rescoreWithCurrentConfig,
} from "@/lib/games/rescore";
import type { ScoringApplyMode } from "@/lib/games/scoring-changed";
import type { RescorePreview } from "@/lib/games/rescore-types";
import {
  createApiToken,
  INGEST_SCOPE,
  READ_SCOPE,
  revokeApiToken,
  type ApiTokenScope,
} from "@/lib/api-tokens/tokens";
import {
  linkIdentity,
  unlinkIdentity,
  verifyIdentityAsManager,
} from "@/lib/ingest/identities";
import { ingestMessage } from "@/lib/ingest/service";
import type {
  IdentityKind,
  IngestParsedItem,
  ParseFailure,
} from "@/lib/ingest/types";
import {
  createLeagueForOwner,
  joinLeagueByInvite,
  LeagueError,
  setLeagueGameActive,
  setMemberRole,
  updateAvatarUrl,
} from "@/lib/leagues/service";
import {
  requestCorrection,
  reviewCorrection,
  submitResult,
} from "@/lib/results/service";
import { requireUser } from "@/lib/session";
import { ZodError } from "zod";

function revalidateLeagueScorePaths(leagueId: string, gameId?: string) {
  revalidatePath(`/leagues/${leagueId}`, "layout");
  revalidatePath(`/leagues/${leagueId}`);
  revalidatePath(`/leagues/${leagueId}/mine`);
  revalidatePath(`/leagues/${leagueId}/submit`);
  revalidatePath(`/leagues/${leagueId}/manage`);
  if (gameId) {
    revalidatePath(`/leagues/${leagueId}/manage/games/${gameId}`);
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong";
}

function redirectWithError(path: string, error: unknown): never {
  const separator = path.includes("?") ? "&" : "?";
  redirect(`${path}${separator}error=${encodeURIComponent(messageOf(error))}`);
}

export async function createLeagueAction(formData: FormData) {
  const user = await requireUser();
  try {
    const leagueId = await createLeagueForOwner(
      user.id,
      String(formData.get("name") ?? ""),
    );
    redirect(`/leagues/${leagueId}`);
  } catch (error) {
    if (error instanceof LeagueError) redirectWithError("/leagues/new", error);
    throw error;
  }
}

export async function joinLeagueAction(formData: FormData) {
  const user = await requireUser();
  try {
    const leagueId = await joinLeagueByInvite(
      user.id,
      String(formData.get("inviteCode") ?? ""),
    );
    redirect(`/leagues/${leagueId}`);
  } catch (error) {
    if (error instanceof LeagueError) redirectWithError("/join", error);
    throw error;
  }
}

export async function submitResultAction(formData: FormData) {
  const user = await requireUser();
  const leagueId = String(formData.get("leagueId") ?? "");
  try {
    await submitResult({
      userId: user.id,
      leagueId,
      gameId: String(formData.get("gameId") ?? ""),
      gameDate: String(formData.get("gameDate") ?? ""),
      rawScore: Number(formData.get("rawScore")),
    });
  } catch (error) {
    redirectWithError(`/leagues/${leagueId}/submit`, error);
  }
  revalidatePath(`/leagues/${leagueId}`);
  redirect(`/leagues/${leagueId}/mine`);
}

export async function requestCorrectionAction(formData: FormData) {
  const user = await requireUser();
  const leagueId = String(formData.get("leagueId") ?? "");
  try {
    await requestCorrection({
      userId: user.id,
      leagueId,
      resultId: String(formData.get("resultId") ?? ""),
      rawScore: Number(formData.get("rawScore")),
    });
  } catch (error) {
    redirectWithError(`/leagues/${leagueId}/mine`, error);
  }
  revalidatePath(`/leagues/${leagueId}/mine`);
  redirect(`/leagues/${leagueId}/mine`);
}

export async function reviewCorrectionAction(formData: FormData) {
  const user = await requireUser();
  const leagueId = String(formData.get("leagueId") ?? "");
  try {
    await reviewCorrection({
      userId: user.id,
      leagueId,
      correctionId: String(formData.get("correctionId") ?? ""),
      approve: String(formData.get("decision") ?? "") === "approve",
    });
  } catch (error) {
    redirectWithError(`/leagues/${leagueId}/manage`, error);
  }
  revalidatePath(`/leagues/${leagueId}`);
  revalidatePath(`/leagues/${leagueId}/manage`);
  redirect(`/leagues/${leagueId}/manage`);
}

export async function setGameActiveAction(formData: FormData) {
  const user = await requireUser();
  const leagueId = String(formData.get("leagueId") ?? "");
  try {
    await setLeagueGameActive(
      user.id,
      leagueId,
      String(formData.get("gameId") ?? ""),
      String(formData.get("active") ?? "") === "true",
    );
  } catch (error) {
    redirectWithError(`/leagues/${leagueId}/manage`, error);
  }
  revalidateLeagueScorePaths(leagueId);
  redirect(`/leagues/${leagueId}/manage`);
}

export async function setMemberRoleAction(formData: FormData) {
  const user = await requireUser();
  const leagueId = String(formData.get("leagueId") ?? "");
  const role = String(formData.get("role") ?? "");
  if (role !== "admin" && role !== "member") {
    redirectWithError(`/leagues/${leagueId}/members`, new Error("Invalid role"));
  }
  try {
    await setMemberRole(
      user.id,
      leagueId,
      String(formData.get("userId") ?? ""),
      role,
    );
  } catch (error) {
    redirectWithError(`/leagues/${leagueId}/members`, error);
  }
  revalidatePath(`/leagues/${leagueId}/members`);
  redirect(`/leagues/${leagueId}/members`);
}

export async function updateAvatarAction(formData: FormData) {
  const user = await requireUser();
  try {
    await updateAvatarUrl(user.id, String(formData.get("avatarUrl") ?? ""));
  } catch (error) {
    redirectWithError("/leagues", error);
  }
  revalidatePath("/leagues");
  redirect("/leagues");
}

export async function createGameAction(
  leagueId: string,
  values: GameFormValues,
  options?: { applyMode?: ScoringApplyMode },
): Promise<{ error?: string } | void> {
  void options;
  const user = await requireUser();
  try {
    const gameId = await createLeagueGame(user.id, leagueId, values);
    revalidateLeagueScorePaths(leagueId, gameId);
    redirect(`/leagues/${leagueId}/manage/games/${gameId}`);
  } catch (error) {
    if (error instanceof LeagueError || error instanceof ZodError) {
      return { error: messageOf(error) };
    }
    throw error;
  }
}

export async function previewGameRescoreAction(
  leagueId: string,
  gameId: string,
  values: GameFormValues,
): Promise<{ error?: string; preview?: RescorePreview }> {
  const user = await requireUser();
  try {
    const parsed = gameFormSchema.parse(values);
    // Version is assigned on save; preview uses a placeholder version number.
    const { config } = gameFormToScoringConfig(parsed, 0);
    // Use a temporary id of "" — preview only needs the scoring math; callers
    // compare normalized scores. Pass a sentinel config id that forces "changed"
    // detection when formula_version would also change on save.
    const preview = await previewRescoreWithConfig(
      user.id,
      leagueId,
      gameId,
      config,
      "00000000-0000-0000-0000-000000000000",
    );
    return { preview };
  } catch (error) {
    if (error instanceof LeagueError || error instanceof ZodError) {
      return { error: messageOf(error) };
    }
    throw error;
  }
}

export async function updateGameAction(
  leagueId: string,
  gameId: string,
  values: GameFormValues,
  options: { applyMode?: ScoringApplyMode } = {},
): Promise<{ error?: string; rescored?: number } | void> {
  const user = await requireUser();
  try {
    const result = await updateLeagueGame(user.id, leagueId, gameId, values, {
      applyMode: options.applyMode ?? "rescore_all",
    });
    revalidateLeagueScorePaths(leagueId, gameId);
    const notice =
      result.rescored > 0
        ? `?rescored=${result.rescored}`
        : result.newVersion
          ? "?saved=new_only"
          : "";
    redirect(`/leagues/${leagueId}/manage/games/${gameId}${notice}`);
  } catch (error) {
    if (error instanceof LeagueError || error instanceof ZodError) {
      return { error: messageOf(error) };
    }
    throw error;
  }
}

export async function previewCurrentRescoreAction(
  leagueId: string,
  gameId: string,
): Promise<{ error?: string; preview?: RescorePreview }> {
  const user = await requireUser();
  try {
    const preview = await previewRescoreCurrentConfig(user.id, leagueId, gameId);
    return { preview };
  } catch (error) {
    if (error instanceof LeagueError) {
      return { error: messageOf(error) };
    }
    throw error;
  }
}

export async function rescoreCurrentGameAction(
  leagueId: string,
  gameId: string,
): Promise<{ error?: string } | void> {
  const user = await requireUser();
  try {
    const result = await rescoreWithCurrentConfig(user.id, leagueId, gameId);
    revalidateLeagueScorePaths(leagueId, gameId);
    redirect(
      `/leagues/${leagueId}/manage/games/${gameId}?rescored=${result.updated}`,
    );
  } catch (error) {
    if (error instanceof LeagueError) {
      return { error: messageOf(error) };
    }
    throw error;
  }
}

export async function previewQuickSubmitAction(input: {
  leagueId: string;
  text?: string;
  images?: string[];
}): Promise<{
  error?: string;
  ingestMessageId?: string;
  items?: IngestParsedItem[];
  failures?: ParseFailure[];
}> {
  const user = await requireUser();
  try {
    const result = await ingestMessage({
      channel: "web",
      userId: user.id,
      leagueId: input.leagueId,
      text: input.text ?? "",
      images: input.images,
      previewOnly: true,
    });
    return {
      ingestMessageId: result.ingestMessageId,
      items: result.items,
      failures: result.failures,
      error: result.errorMessage,
    };
  } catch (error) {
    if (error instanceof LeagueError) return { error: messageOf(error) };
    throw error;
  }
}

export async function confirmQuickSubmitAction(input: {
  leagueId: string;
  ingestMessageId: string;
  text: string;
}): Promise<{
  error?: string;
  items?: IngestParsedItem[];
  failures?: ParseFailure[];
  createdCount?: number;
}> {
  const user = await requireUser();
  try {
    const result = await ingestMessage({
      channel: "web",
      userId: user.id,
      leagueId: input.leagueId,
      text: input.text,
      previewOnly: false,
    });
    revalidateLeagueScorePaths(input.leagueId);
    return {
      items: result.items,
      failures: result.failures,
      createdCount: result.createdResultIds.length,
      error:
        result.createdResultIds.length === 0
          ? result.errorMessage ?? "Nothing was submitted"
          : undefined,
    };
  } catch (error) {
    if (error instanceof LeagueError) return { error: messageOf(error) };
    throw error;
  }
}

export async function linkIdentityAction(formData: FormData) {
  const user = await requireUser();
  const kind = String(formData.get("kind") ?? "") as IdentityKind;
  try {
    await linkIdentity(user.id, kind, String(formData.get("value") ?? ""));
  } catch (error) {
    redirectWithError("/leagues", error);
  }
  revalidatePath("/leagues");
  redirect("/leagues");
}

export async function unlinkIdentityAction(formData: FormData) {
  const user = await requireUser();
  try {
    await unlinkIdentity(user.id, String(formData.get("identityId") ?? ""));
  } catch (error) {
    redirectWithError("/leagues", error);
  }
  revalidatePath("/leagues");
  redirect("/leagues");
}

export async function verifyIdentityAction(formData: FormData) {
  const user = await requireUser();
  const leagueId = String(formData.get("leagueId") ?? "");
  try {
    await verifyIdentityAsManager(
      user.id,
      leagueId,
      String(formData.get("identityId") ?? ""),
    );
  } catch (error) {
    redirectWithError(`/leagues/${leagueId}/manage`, error);
  }
  revalidatePath(`/leagues/${leagueId}/manage`);
  redirect(`/leagues/${leagueId}/manage`);
}

export async function createApiTokenAction(formData: FormData): Promise<{
  error?: string;
  token?: string;
  tokenId?: string;
  tokenPrefix?: string;
}> {
  const user = await requireUser();
  try {
    const scopeField = String(formData.get("scopes") ?? "ingest");
    const scopes: ApiTokenScope[] = scopeField
      .split(",")
      .map((value) => value.trim())
      .filter(
        (value): value is ApiTokenScope =>
          value === INGEST_SCOPE || value === READ_SCOPE,
      );
    const created = await createApiToken(
      user.id,
      String(formData.get("name") ?? "Chrome extension"),
      scopes.length > 0 ? scopes : [INGEST_SCOPE],
    );
    revalidatePath("/leagues");
    revalidatePath("/extension/connect");
    return {
      token: created.token,
      tokenId: created.row.id,
      tokenPrefix: created.row.tokenPrefix,
    };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

/** Mint a device token for the signed-in user (extension auto-link). */
export async function mintDeviceTokenAction(formData: FormData): Promise<{
  error?: string;
  token?: string;
  tokenId?: string;
  tokenPrefix?: string;
}> {
  const user = await requireUser();
  try {
    const client = String(formData.get("client") ?? "extension");
    const name =
      String(formData.get("name") ?? "").trim() ||
      (client === "iphone" ? "iPhone" : "Chrome extension");
    const created = await createApiToken(user.id, name, [
      INGEST_SCOPE,
      READ_SCOPE,
    ]);
    revalidatePath("/leagues");
    revalidatePath("/extension/connect");
    return {
      token: created.token,
      tokenId: created.row.id,
      tokenPrefix: created.row.tokenPrefix,
    };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

export async function revokeApiTokenAction(formData: FormData) {
  const user = await requireUser();
  try {
    await revokeApiToken(user.id, String(formData.get("tokenId") ?? ""));
  } catch (error) {
    redirectWithError("/leagues", error);
  }
  revalidatePath("/leagues");
  redirect("/leagues");
}
