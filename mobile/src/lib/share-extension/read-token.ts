import { Platform } from "react-native";

import {
  APP_GROUP,
  API_BASE_URL,
  TOKEN_FILE_NAME,
  getRuntimeConfig,
} from "../config";

/**
 * Share-extension-only token reader.
 *
 * Intentionally does NOT import expo-secure-store — Keychain access from an
 * app extension without a shared keychain group can crash or hang the process
 * (blank share UI). The main app mirrors the token into the App Group file.
 */
export async function readShareExtensionToken(): Promise<string | null> {
  if (Platform.OS !== "ios") return null;
  try {
    // Dynamic import so a native module failure becomes a caught rejection
    // instead of a top-level evaluate crash when possible.
    const fs = await import("expo-file-system");
    const { File, Paths } = fs;
    const group = getRuntimeConfig().appGroup || APP_GROUP;
    const containers = Paths.appleSharedContainers ?? {};
    const dir = containers[group] ?? Object.values(containers)[0] ?? null;
    if (!dir) return null;
    const file = new File(dir, TOKEN_FILE_NAME);
    if (!file.exists) return null;
    const value = (await file.text()).trim();
    return value || null;
  } catch {
    return null;
  }
}

export function shareExtensionApiBaseUrl(): string {
  try {
    return getRuntimeConfig().apiBaseUrl || API_BASE_URL;
  } catch {
    return API_BASE_URL;
  }
}
