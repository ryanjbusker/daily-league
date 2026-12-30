import { afterEach, describe, expect, it } from "vitest";
import {
  GOOGLE_OAUTH_CALLBACK_PATH,
  googleOAuthCallbackUrl,
  isGoogleOAuthConfigured,
} from "./google";

describe("isGoogleOAuthConfigured", () => {
  const originalId = process.env.GOOGLE_CLIENT_ID;
  const originalSecret = process.env.GOOGLE_CLIENT_SECRET;

  afterEach(() => {
    if (originalId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = originalId;
    if (originalSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = originalSecret;
  });

  it("is false when either credential is missing or blank", () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    expect(isGoogleOAuthConfigured()).toBe(false);

    process.env.GOOGLE_CLIENT_ID = "client-id";
    delete process.env.GOOGLE_CLIENT_SECRET;
    expect(isGoogleOAuthConfigured()).toBe(false);

    delete process.env.GOOGLE_CLIENT_ID;
    process.env.GOOGLE_CLIENT_SECRET = "client-secret";
    expect(isGoogleOAuthConfigured()).toBe(false);

    process.env.GOOGLE_CLIENT_ID = "  ";
    process.env.GOOGLE_CLIENT_SECRET = "client-secret";
    expect(isGoogleOAuthConfigured()).toBe(false);
  });

  it("is true when both credentials are set", () => {
    process.env.GOOGLE_CLIENT_ID = "client-id";
    process.env.GOOGLE_CLIENT_SECRET = "client-secret";
    expect(isGoogleOAuthConfigured()).toBe(true);
  });
});

describe("google OAuth callback URL", () => {
  it("matches Better Auth's /api/auth/callback/google path", () => {
    expect(GOOGLE_OAUTH_CALLBACK_PATH).toBe("/api/auth/callback/google");
    expect(googleOAuthCallbackUrl("https://daily-league.onrender.com")).toBe(
      "https://daily-league.onrender.com/api/auth/callback/google",
    );
    expect(googleOAuthCallbackUrl("https://daily-league.onrender.com/")).toBe(
      "https://daily-league.onrender.com/api/auth/callback/google",
    );
  });
});
