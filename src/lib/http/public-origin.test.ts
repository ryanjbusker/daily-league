import { afterEach, describe, expect, it } from "vitest";

import {
  publicAbsoluteUrl,
  publicOrigin,
  redirectResponse,
} from "@/lib/http/public-origin";

const ORIGINAL = {
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  RENDER_EXTERNAL_URL: process.env.RENDER_EXTERNAL_URL,
};

afterEach(() => {
  if (ORIGINAL.BETTER_AUTH_URL === undefined) {
    delete process.env.BETTER_AUTH_URL;
  } else {
    process.env.BETTER_AUTH_URL = ORIGINAL.BETTER_AUTH_URL;
  }
  if (ORIGINAL.RENDER_EXTERNAL_URL === undefined) {
    delete process.env.RENDER_EXTERNAL_URL;
  } else {
    process.env.RENDER_EXTERNAL_URL = ORIGINAL.RENDER_EXTERNAL_URL;
  }
});

describe("publicOrigin", () => {
  it("prefers BETTER_AUTH_URL over the request bind address", () => {
    process.env.BETTER_AUTH_URL = "https://daily-league.onrender.com";
    delete process.env.RENDER_EXTERNAL_URL;
    const request = new Request("http://0.0.0.0:10000/connect/app?redirect=x");
    expect(publicOrigin(request)).toBe("https://daily-league.onrender.com");
  });

  it("falls back to x-forwarded-host/proto when env is unset", () => {
    delete process.env.BETTER_AUTH_URL;
    delete process.env.RENDER_EXTERNAL_URL;
    const request = new Request("http://0.0.0.0:10000/connect/app", {
      headers: {
        "x-forwarded-proto": "https",
        "x-forwarded-host": "daily-league.onrender.com",
      },
    });
    expect(publicOrigin(request)).toBe("https://daily-league.onrender.com");
  });

  it("ignores unusable internal hosts in forwarded headers", () => {
    delete process.env.BETTER_AUTH_URL;
    delete process.env.RENDER_EXTERNAL_URL;
    const request = new Request("http://0.0.0.0:10000/", {
      headers: {
        "x-forwarded-proto": "https",
        host: "0.0.0.0:10000",
      },
    });
    expect(publicOrigin(request)).toBe("http://localhost:3000");
  });

  it("uses RENDER_EXTERNAL_URL when BETTER_AUTH_URL is unset", () => {
    delete process.env.BETTER_AUTH_URL;
    process.env.RENDER_EXTERNAL_URL = "https://example.onrender.com/";
    expect(publicOrigin()).toBe("https://example.onrender.com");
  });
});

describe("publicAbsoluteUrl", () => {
  it("builds sign-in next URLs on the public origin", () => {
    process.env.BETTER_AUTH_URL = "https://daily-league.onrender.com";
    const request = new Request("http://0.0.0.0:10000/connect/app");
    const url = publicAbsoluteUrl(
      "/sign-in?next=%2Fconnect%2Fapp%3Fredirect%3Ddailyleague%253A%252F%252Fauth",
      request,
    );
    expect(url.href).toBe(
      "https://daily-league.onrender.com/sign-in?next=%2Fconnect%2Fapp%3Fredirect%3Ddailyleague%253A%252F%252Fauth",
    );
  });
});

describe("redirectResponse", () => {
  it("resolves relative paths against the public origin", () => {
    process.env.BETTER_AUTH_URL = "https://daily-league.onrender.com";
    const request = new Request("http://0.0.0.0:10000/connect/app");
    const response = redirectResponse("/sign-in?next=%2Fconnect%2Fapp", {
      request,
    });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://daily-league.onrender.com/sign-in?next=%2Fconnect%2Fapp",
    );
  });

  it("passes through app-scheme redirects unchanged", () => {
    process.env.BETTER_AUTH_URL = "https://daily-league.onrender.com";
    const response = redirectResponse("dailyleague://auth?code=abc");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "dailyleague://auth?code=abc",
    );
  });
});
