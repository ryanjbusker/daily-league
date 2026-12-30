import { API_BASE_URL } from "./config";
import {
  buildIngestBody,
  isEmptySharePayload,
  outcomeFromIngestResult,
} from "./share-payload";
import type {
  IngestResult,
  MeResponse,
  ShareOutcome,
  SharePayload,
} from "./types";

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export type ApiClientOptions = {
  baseUrl?: string;
  /** Required for authenticated calls. Pass getApiToken from auth-token in the app. */
  getToken: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
};

function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

export function createApiClient(options: ApiClientOptions) {
  const baseUrl = options.baseUrl ?? API_BASE_URL;
  const getToken = options.getToken;
  const fetchImpl = options.fetchImpl ?? fetch;

  async function authorizedFetch(
    path: string,
    init: RequestInit = {},
  ): Promise<Response> {
    const token = await getToken();
    if (!token) {
      throw new ApiError(
        "Not connected — paste a personal API token first.",
        401,
      );
    }
    const headers = new Headers(init.headers);
    if (!headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    headers.set("Accept", "application/json");
    return fetchImpl(joinUrl(baseUrl, path), { ...init, headers });
  }

  async function parseJson<T>(response: Response): Promise<T> {
    const text = await response.text();
    let body: unknown = null;
    if (text) {
      try {
        body = JSON.parse(text) as unknown;
      } catch {
        body = text;
      }
    }
    if (!response.ok) {
      const message =
        typeof body === "object" &&
        body != null &&
        "error" in body &&
        typeof (body as { error: unknown }).error === "string"
          ? (body as { error: string }).error
          : `Request failed (${response.status})`;
      throw new ApiError(message, response.status, body);
    }
    return body as T;
  }

  return {
    baseUrl,

    async getMe(leagueId?: string | null): Promise<MeResponse> {
      const qs = leagueId
        ? `?leagueId=${encodeURIComponent(leagueId)}`
        : "";
      const res = await authorizedFetch(`/api/me${qs}`);
      return parseJson<MeResponse>(res);
    },

    /**
     * Submit shared text/images via the token-authenticated iOS ingest route.
     */
    async ingestIos(
      payload: SharePayload,
      extras?: { leagueId?: string | null; previewOnly?: boolean },
    ): Promise<IngestResult> {
      if (isEmptySharePayload(payload)) {
        throw new ApiError("Nothing to submit", 400);
      }
      const { text, images } = buildIngestBody(payload);
      const res = await authorizedFetch("/api/ingest/ios", {
        method: "POST",
        body: JSON.stringify({
          text,
          images: images.length ? images : undefined,
          leagueId: extras?.leagueId ?? undefined,
          previewOnly: extras?.previewOnly === true,
        }),
      });
      return parseJson<IngestResult>(res);
    },

    async submitShare(
      payload: SharePayload,
      extras?: { leagueId?: string | null },
    ): Promise<ShareOutcome> {
      try {
        const result = await this.ingestIos(payload, extras);
        return outcomeFromIngestResult(result);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return {
            kind: "not_connected",
            title: "Not connected",
            detail: "Open Daily League and paste a personal API token.",
            createdResultIds: [],
          };
        }
        return {
          kind: "error",
          title: "Couldn't submit",
          detail: error instanceof Error ? error.message : "Unknown error",
          createdResultIds: [],
        };
      }
    },

    /**
     * Undo each created result via POST /api/ingest/ios/undo (2-minute window).
     * Returns true only if every id voided successfully.
     */
    async undoResults(resultIds: string[]): Promise<boolean> {
      if (resultIds.length === 0) return false;
      try {
        for (const resultId of resultIds) {
          const res = await authorizedFetch("/api/ingest/ios/undo", {
            method: "POST",
            body: JSON.stringify({ resultId }),
          });
          if (!res.ok) return false;
          await parseJson(res);
        }
        return true;
      } catch {
        return false;
      }
    },
  };
}

/** Encode a local file URI as a data URL for ingest (images from the share sheet). */
export async function fileUriToDataUrl(
  uri: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  if (uri.startsWith("data:")) return uri;
  const response = await fetchImpl(uri);
  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  const mime = response.headers.get("content-type") || "image/jpeg";
  const base64 = globalThis.btoa(binary);
  return `data:${mime};base64,${base64}`;
}
