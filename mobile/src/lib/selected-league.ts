import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";

import {
  APP_GROUP,
  LEAGUE_FILE_NAME,
  getRuntimeConfig,
} from "./config";

function appGroupLeagueFile(): File | null {
  if (Platform.OS !== "ios") return null;
  try {
    const group = getRuntimeConfig().appGroup || APP_GROUP;
    const containers = Paths.appleSharedContainers;
    const dir =
      containers[group] ?? Object.values(containers ?? {})[0] ?? null;
    if (!dir) return null;
    return new File(dir, LEAGUE_FILE_NAME);
  } catch {
    return null;
  }
}

/** Remember the league the app is showing so the Share Extension can submit to it. */
export async function saveSelectedLeagueId(leagueId: string): Promise<void> {
  const file = appGroupLeagueFile();
  if (!file) return;
  try {
    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }
    await file.write(leagueId);
  } catch {
    // App Group may be unavailable in Expo Go / simulator without entitlements
  }
}

export async function readSelectedLeagueId(): Promise<string | null> {
  const file = appGroupLeagueFile();
  if (!file) return null;
  try {
    if (!file.exists) return null;
    const value = (await file.text()).trim();
    return value || null;
  } catch {
    return null;
  }
}

export async function clearSelectedLeagueId(): Promise<void> {
  const file = appGroupLeagueFile();
  if (!file) return;
  try {
    if (file.exists) {
      file.delete();
    }
  } catch {
    // ignore
  }
}
