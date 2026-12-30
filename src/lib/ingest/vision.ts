/**
 * Pluggable OCR/vision for screenshot → share text.
 *
 * Enable with:
 *   INGEST_VISION_PROVIDER=openai
 *   OPENAI_API_KEY=sk-...
 *
 * Rough cost (OpenAI gpt-4o-mini vision, early 2026): typically well under
 * $0.01 per screenshot for a short extraction prompt. Confirm current pricing
 * before relying on it in production.
 */

export interface VisionProvider {
  readonly id: string;
  extractShareText(image: {
    url?: string;
    base64?: string;
    mimeType?: string;
  }): Promise<string>;
}

export function isVisionConfigured(): boolean {
  const provider = process.env.INGEST_VISION_PROVIDER?.trim().toLowerCase();
  if (provider === "openai") return Boolean(process.env.OPENAI_API_KEY?.trim());
  return false;
}

export function getVisionProvider(): VisionProvider | null {
  const provider = process.env.INGEST_VISION_PROVIDER?.trim().toLowerCase();
  if (provider === "openai" && process.env.OPENAI_API_KEY?.trim()) {
    return createOpenAiVisionProvider();
  }
  return null;
}

function createOpenAiVisionProvider(): VisionProvider {
  return {
    id: "openai",
    async extractShareText(image) {
      const key = process.env.OPENAI_API_KEY;
      if (!key) throw new Error("OPENAI_API_KEY is not set");

      const content: Array<Record<string, unknown>> = [
        {
          type: "text",
          text:
            "Extract the plain share/result text from this daily puzzle screenshot. " +
            "Return only the share text, no commentary.",
        },
      ];
      if (image.url) {
        content.push({ type: "image_url", image_url: { url: image.url } });
      } else if (image.base64) {
        const mime = image.mimeType ?? "image/png";
        content.push({
          type: "image_url",
          image_url: { url: `data:${mime};base64,${image.base64}` },
        });
      } else {
        throw new Error("Vision input needs url or base64");
      }

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: process.env.INGEST_VISION_MODEL?.trim() || "gpt-4o-mini",
          messages: [{ role: "user", content }],
          max_tokens: 500,
        }),
      });
      if (!response.ok) {
        throw new Error(`Vision provider error (${response.status})`);
      }
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (!text) throw new Error("Vision provider returned empty text");
      return text;
    },
  };
}
