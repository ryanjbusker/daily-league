import { ingestMessage } from "@/lib/ingest/service";
import type { IdentityKind, IngestChannel } from "@/lib/ingest/types";
import { verifyIngestWebhook } from "@/lib/ingest/webhook-auth";

const CHANNELS = new Set<IngestChannel>([
  "web",
  "extension",
  "shortcut",
  "share_target",
  "imessage",
  "teams",
  "discord",
  "groupme",
  "telegram",
  "whatsapp",
  "email",
  "sms",
  "other",
]);

export async function POST(
  request: Request,
  context: { params: Promise<{ channel: string }> },
): Promise<Response> {
  const { channel: rawChannel } = await context.params;
  const channel = rawChannel.toLowerCase() as IngestChannel;
  if (!CHANNELS.has(channel)) {
    return Response.json({ error: "Unknown channel" }, { status: 404 });
  }

  const rawBody = await request.text();
  const auth = verifyIngestWebhook({
    authorizationHeader: request.headers.get("authorization"),
    signatureHeader: request.headers.get("x-daily-league-signature"),
    rawBody,
  });
  if (!auth.ok) {
    return Response.json({ error: auth.message }, { status: auth.status });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const senderRaw = body.sender as { kind?: string; value?: string } | undefined;
  const sender =
    senderRaw?.kind && senderRaw?.value
      ? {
          kind: senderRaw.kind as IdentityKind,
          value: String(senderRaw.value),
        }
      : null;

  try {
    const result = await ingestMessage({
      channel,
      sender,
      userId: typeof body.userId === "string" ? body.userId : null,
      text: typeof body.text === "string" ? body.text : null,
      images: Array.isArray(body.images)
        ? body.images.map(String)
        : undefined,
      leagueId: typeof body.leagueId === "string" ? body.leagueId : null,
      externalId: typeof body.externalId === "string" ? body.externalId : null,
      receivedAt:
        typeof body.receivedAt === "string" ? body.receivedAt : undefined,
      previewOnly: body.previewOnly === true,
    });
    return Response.json(result, {
      status: result.status === "error" ? 500 : 200,
    });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Ingest failed",
      },
      { status: 500 },
    );
  }
}
