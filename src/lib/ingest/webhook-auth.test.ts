import { describe, expect, it, afterEach } from "vitest";
import { createHmac } from "node:crypto";
import { verifyIngestWebhook } from "@/lib/ingest/webhook-auth";

const ORIGINAL = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL };
});

describe("verifyIngestWebhook", () => {
  it("rejects when no secrets are configured", () => {
    delete process.env.INGEST_WEBHOOK_SECRET;
    delete process.env.INGEST_WEBHOOK_HMAC_SECRET;
    expect(
      verifyIngestWebhook({
        authorizationHeader: "Bearer x",
        signatureHeader: null,
        rawBody: "{}",
      }),
    ).toMatchObject({ ok: false, status: 503 });
  });

  it("accepts a bearer token", () => {
    process.env.INGEST_WEBHOOK_SECRET = "test-secret";
    expect(
      verifyIngestWebhook({
        authorizationHeader: "Bearer test-secret",
        signatureHeader: null,
        rawBody: "{}",
      }),
    ).toEqual({ ok: true });
  });

  it("accepts an HMAC signature", () => {
    process.env.INGEST_WEBHOOK_HMAC_SECRET = "hmac-secret";
    const body = '{"text":"hi"}';
    const digest = createHmac("sha256", "hmac-secret").update(body).digest("hex");
    expect(
      verifyIngestWebhook({
        authorizationHeader: null,
        signatureHeader: `sha256=${digest}`,
        rawBody: body,
      }),
    ).toEqual({ ok: true });
  });

  it("rejects a bad signature", () => {
    process.env.INGEST_WEBHOOK_HMAC_SECRET = "hmac-secret";
    expect(
      verifyIngestWebhook({
        authorizationHeader: null,
        signatureHeader: "sha256=deadbeef",
        rawBody: "{}",
      }),
    ).toMatchObject({ ok: false, status: 401 });
  });
});
