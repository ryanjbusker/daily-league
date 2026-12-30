import { describe, expect, it } from "vitest";

import {
  looksLikeScoreShareText,
  parseShareExtensionProps,
  readPreprocessingResults,
  urlOnlyHelpMessage,
} from "../src/lib/share-extension/parse-initial-props";

describe("looksLikeScoreShareText", () => {
  it("accepts Fermi / Krillion style shares", () => {
    expect(
      looksLikeScoreShareText(`Fermi · No. 53
1.5× score
fermi.gg/s/daily`),
    ).toBe(true);
    expect(looksLikeScoreShareText("Krillion #146 🦐 375")).toBe(true);
  });

  it("rejects bare URLs", () => {
    expect(looksLikeScoreShareText("https://fermi.gg/")).toBe(false);
    expect(looksLikeScoreShareText(null)).toBe(false);
  });
});

describe("readPreprocessingResults", () => {
  it("reads flat preprocessing payloads", () => {
    expect(
      readPreprocessingResults({
        title: "Fermi",
        url: "https://fermi.gg/",
        text: "Fermi · No. 12\n1.00× score",
        selection: "",
      }),
    ).toEqual({
      text: "Fermi · No. 12\n1.00× score",
      url: "https://fermi.gg/",
      title: "Fermi",
      selection: null,
    });
  });

  it("reads nested preprocessingResults", () => {
    expect(
      readPreprocessingResults({
        preprocessingResults: {
          url: "https://fermi.gg/play",
          selection: "Fermi · No. 1\n2× score",
        },
      }).text,
    ).toBe("Fermi · No. 1\n2× score");
  });
});

describe("parseShareExtensionProps", () => {
  it("parses text + url shares", () => {
    const parsed = parseShareExtensionProps({
      text: "Fermi · No. 53\n1.5× score",
      url: "https://fermi.gg/",
    });
    expect(parsed.urlOnly).toBe(false);
    expect(parsed.empty).toBe(false);
    expect(parsed.text).toContain("Fermi");
    expect(parsed.urlHost).toBe("fermi.gg");
  });

  it("flags URL-only Safari / in-app browser shares", () => {
    const parsed = parseShareExtensionProps({
      url: "https://fermi.gg/s/daily",
    });
    expect(parsed.urlOnly).toBe(true);
    expect(parsed.empty).toBe(false);
    expect(urlOnlyHelpMessage(parsed)).toMatch(/Fermi/i);
  });

  it("uses preprocessing results when url prop is absent", () => {
    const parsed = parseShareExtensionProps({
      preprocessingResults: {
        url: "https://fermi.gg/",
        text: "Fermi · No. 9\n1.10× score\nfermi.gg",
        title: "Fermi",
      },
    });
    expect(parsed.url).toBe("https://fermi.gg/");
    expect(parsed.urlOnly).toBe(false);
    expect(parsed.text).toMatch(/Fermi · No\. 9/);
  });

  it("treats text that is only the URL as url-only", () => {
    const parsed = parseShareExtensionProps({
      text: "https://fermi.gg/play",
      url: "https://fermi.gg/play",
    });
    expect(parsed.urlOnly).toBe(true);
  });

  it("handles empty / undefined props without throwing", () => {
    expect(parseShareExtensionProps(undefined).empty).toBe(true);
    expect(parseShareExtensionProps({}).empty).toBe(true);
    expect(parseShareExtensionProps({ images: [] }).empty).toBe(true);
  });

  it("keeps images even without text", () => {
    const parsed = parseShareExtensionProps({
      images: ["file:///tmp/a.jpg"],
    });
    expect(parsed.empty).toBe(false);
    expect(parsed.urlOnly).toBe(false);
    expect(parsed.images).toHaveLength(1);
  });
});
