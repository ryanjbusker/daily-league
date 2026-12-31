export const API_BASE_URL: string =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  "https://daily-league.onrender.com";

export const APP_GROUP = "group.com.ryanjbusker.dailyleague";

export const TOKEN_FILE_NAME = "personal-api-token.txt";
export const LEAGUE_FILE_NAME = "selected-league-id.txt";
export const SECURE_STORE_TOKEN_KEY = "daily_league_api_token";

/** Runtime extras from app.config (safe to call from the app, not unit tests). */
export function getRuntimeConfig(): {
  apiBaseUrl: string;
  appGroup: string;
} {
  try {
    // Lazy require so Vitest can import pure modules without Expo natives.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Constants = require("expo-constants").default as {
      expoConfig?: { extra?: Record<string, unknown> };
    };
    const extra = Constants.expoConfig?.extra ?? {};
    return {
      apiBaseUrl:
        (typeof extra.apiBaseUrl === "string" && extra.apiBaseUrl) ||
        API_BASE_URL,
      appGroup:
        (typeof extra.appGroup === "string" && extra.appGroup) || APP_GROUP,
    };
  } catch {
    return { apiBaseUrl: API_BASE_URL, appGroup: APP_GROUP };
  }
}
