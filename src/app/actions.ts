"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { GameFormValues } from "@/lib/games/game-form-schema";
import { createLeagueGame, updateLeagueGame } from "@/lib/games/manage";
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
  revalidatePath(`/leagues/${leagueId}/manage`);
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
): Promise<{ error?: string } | void> {
  const user = await requireUser();
  try {
    const gameId = await createLeagueGame(user.id, leagueId, values);
    revalidatePath(`/leagues/${leagueId}`);
    revalidatePath(`/leagues/${leagueId}/manage`);
    revalidatePath(`/leagues/${leagueId}/submit`);
    redirect(`/leagues/${leagueId}/manage/games/${gameId}`);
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
): Promise<{ error?: string } | void> {
  const user = await requireUser();
  try {
    await updateLeagueGame(user.id, leagueId, gameId, values);
    revalidatePath(`/leagues/${leagueId}`);
    revalidatePath(`/leagues/${leagueId}/manage`);
    revalidatePath(`/leagues/${leagueId}/manage/games/${gameId}`);
    revalidatePath(`/leagues/${leagueId}/submit`);
    redirect(`/leagues/${leagueId}/manage/games/${gameId}`);
  } catch (error) {
    if (error instanceof LeagueError || error instanceof ZodError) {
      return { error: messageOf(error) };
    }
    throw error;
  }
}
