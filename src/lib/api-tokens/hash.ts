import { createHash, randomBytes } from "node:crypto";

const TOKEN_BYTES = 24;

export function hashApiToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function mintApiTokenSecret(): string {
  return `dl_${randomBytes(TOKEN_BYTES).toString("base64url")}`;
}

export function tokenPrefixOf(token: string): string {
  return token.slice(0, 11);
}
