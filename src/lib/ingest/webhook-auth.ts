import { createHmac, timingSafeEqual } from "node:crypto";

export type WebhookAuthResult =
  | { ok: true }
  | { ok: false; status: number; message: string };

/**
 * Accept either:
 * - Authorization: Bearer <INGEST_WEBHOOK_SECRET>
 * - X-Daily-League-Signature: sha256=<hmac-sha256 hex of raw body with INGEST_WEBHOOK_HMAC_SECRET>
 */
export function verifyIngestWebhook(input: {
  authorizationHeader: string | null;
  signatureHeader: string | null;
  rawBody: string;
}): WebhookAuthResult {
  const bearerSecret = process.env.INGEST_WEBHOOK_SECRET?.trim();
  const hmacSecret = process.env.INGEST_WEBHOOK_HMAC_SECRET?.trim();

  if (!bearerSecret && !hmacSecret) {
    return {
      ok: false,
      status: 503,
      message: "Ingest webhooks are not configured",
    };
  }

  if (bearerSecret && input.authorizationHeader) {
    const expected = `Bearer ${bearerSecret}`;
    const provided = input.authorizationHeader.trim();
    if (
      provided.length === expected.length &&
      timingSafeEqual(Buffer.from(provided), Buffer.from(expected))
    ) {
      return { ok: true };
    }
  }

  if (hmacSecret && input.signatureHeader) {
    const match = input.signatureHeader.trim().match(/^sha256=([a-f0-9]+)$/i);
    if (match) {
      const digest = createHmac("sha256", hmacSecret)
        .update(input.rawBody, "utf8")
        .digest("hex");
      const a = Buffer.from(digest, "hex");
      const b = Buffer.from(match[1].toLowerCase(), "hex");
      if (a.length === b.length && timingSafeEqual(a, b)) {
        return { ok: true };
      }
    }
  }

  return { ok: false, status: 401, message: "Unauthorized" };
}
