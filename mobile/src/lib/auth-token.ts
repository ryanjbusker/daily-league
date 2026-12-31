import { File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import {
  APP_GROUP,
  SECURE_STORE_TOKEN_KEY,
  TOKEN_FILE_NAME,
  getRuntimeConfig,
} from "./config";
import { clearSelectedLeagueId } from "./selected-league";

function appGroupTokenFile(): File | null {
  if (Platform.OS !== "ios") return null;
  try {
    const group = getRuntimeConfig().appGroup || APP_GROUP;
    const containers = Paths.appleSharedContainers;
    const dir =
      containers[group] ?? Object.values(containers ?? {})[0] ?? null;
    if (!dir) return null;
    return new File(dir, TOKEN_FILE_NAME);
  } catch {
    return null;
  }
}

async function writeAppGroupToken(token: string): Promise<void> {
  const file = appGroupTokenFile();
  if (!file) return;
  try {
    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }
    await file.write(token);
  } catch {
    // App Group may be unavailable in Expo Go / simulator without entitlements
  }
}

async function clearAppGroupToken(): Promise<void> {
  const file = appGroupTokenFile();
  if (!file) return;
  try {
    if (file.exists) {
      file.delete();
    }
  } catch {
    // ignore
  }
}

export async function readAppGroupToken(): Promise<string | null> {
  const file = appGroupTokenFile();
  if (!file) return null;
  try {
    if (!file.exists) return null;
    const value = (await file.text()).trim();
    return value || null;
  } catch {
    return null;
  }
}

/**
 * Persist the personal API token in SecureStore and mirror it into the
 * App Group container so the Share Extension can read it.
 */
export async function saveApiToken(token: string): Promise<void> {
  const trimmed = token.trim();
  if (!trimmed) {
    throw new Error("Token is empty");
  }
  await SecureStore.setItemAsync(SECURE_STORE_TOKEN_KEY, trimmed);
  await writeAppGroupToken(trimmed);
}

export async function clearApiToken(): Promise<void> {
  await SecureStore.deleteItemAsync(SECURE_STORE_TOKEN_KEY);
  await clearAppGroupToken();
  await clearSelectedLeagueId();
}

/**
 * Prefer SecureStore; fall back to the App Group mirror (share extension path).
 */
export async function getApiToken(): Promise<string | null> {
  try {
    const fromSecure = await SecureStore.getItemAsync(SECURE_STORE_TOKEN_KEY);
    if (fromSecure?.trim()) return fromSecure.trim();
  } catch {
    // SecureStore unavailable in some extension contexts
  }
  return readAppGroupToken();
}

export async function hasApiToken(): Promise<boolean> {
  return (await getApiToken()) != null;
}
