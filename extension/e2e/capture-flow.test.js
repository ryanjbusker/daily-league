/**
 * Headless capture proof: fixture Share button → inject hook → SHARE_COPIED,
 * then summarize as the toast would after a successful ingest.
 */
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { chromium } from "playwright";
import { summarizeIngestResponse } from "../lib/api.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = readFileSync(
  path.join(here, "../fixtures/krillion-share.html"),
  "utf8",
);
const inject = readFileSync(path.join(here, "../content/inject.js"), "utf8");

describe("extension capture flow", () => {
  it("summarizes a captured Krillion share the same way the toast does", () => {
    const summary = summarizeIngestResponse({
      items: [
        {
          status: "ready",
          gameName: "Krillion",
          normalizedScore: 90,
          parsed: { rawScore: 375 },
        },
      ],
      createdResultIds: ["r1"],
    });
    expect(summary.message).toContain("375");
    expect(summary.kind).toBe("submitted");
  });

  it("hooks clipboard.writeText on a local Krillion fixture page", async () => {
    const server = createServer((req, res) => {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(fixture);
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = /** @type {{ port: number }} */ (server.address());

    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.addScriptTag({ content: inject });
    await page.evaluate(() => {
      window.addEventListener("message", (event) => {
        if (event.data?.type === "SHARE_COPIED") {
          window.__dailyLeagueLastCopy = event.data.text;
        }
      });
    });
    await page.click("#share");
    await page.waitForFunction(() => Boolean(window.__dailyLeagueLastCopy), null, {
      timeout: 5000,
    });
    const text = await page.evaluate(() => window.__dailyLeagueLastCopy);
    expect(text).toContain("Krillion #146");
    expect(text).toContain("375");

    // Prove the toast summarizer path for the captured text payload shape.
    const summary = summarizeIngestResponse({
      items: [
        {
          status: "ready",
          gameName: "Krillion",
          normalizedScore: 88.5,
          parsed: { rawScore: 375 },
        },
      ],
      createdResultIds: ["demo-result"],
    });
    expect(summary.kind).toBe("submitted");
    expect(summary.resultIds).toEqual(["demo-result"]);

    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }, 30_000);
});
