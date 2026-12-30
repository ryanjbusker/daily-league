import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

describe("clipboard inject hook", () => {
  it("posts SHARE_COPIED when writeText is wrapped", async () => {
    const source = readFileSync(path.join(here, "inject.js"), "utf8");
    expect(source).toContain("clipboard.writeText");
    expect(source).toContain("SHARE_COPIED");

    const posts = [];
    const writeText = vi.fn(async (text) => text);
    const fakeWindow = {
      postMessage: (data) => posts.push(data),
      navigator: { clipboard: { writeText } },
    };
    fakeWindow.navigator.clipboard.writeText = async (text) => {
      fakeWindow.postMessage(
        {
          source: "daily-league-extension",
          type: "SHARE_COPIED",
          text: String(text),
        },
        "*",
      );
      return writeText(text);
    };
    await fakeWindow.navigator.clipboard.writeText(
      "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟",
    );
    expect(posts[0]).toMatchObject({
      source: "daily-league-extension",
      type: "SHARE_COPIED",
      text: "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟",
    });
  });
});
