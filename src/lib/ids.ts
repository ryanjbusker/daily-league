import { randomBytes } from "node:crypto";

export function createInviteCode(): string {
  return randomBytes(6).toString("base64url");
}
