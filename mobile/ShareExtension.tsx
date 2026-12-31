import type { InitialProps } from "expo-share-extension";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { createApiClient, fileUriToDataUrl } from "./src/lib/api";
import { ShareExtensionErrorBoundary } from "./src/lib/share-extension/ErrorBoundary";
import {
  clearShareExtensionAppGroup,
  closeShareExtension,
} from "./src/lib/share-extension/native";
import {
  parseShareExtensionProps,
  urlOnlyHelpMessage,
} from "./src/lib/share-extension/parse-initial-props";
import {
  readShareExtensionToken,
  shareExtensionApiBaseUrl,
} from "./src/lib/share-extension/read-token";
import {
  readSelectedLeagueId,
  saveSelectedLeagueId,
} from "./src/lib/selected-league";
import { chooseShareLeagueId } from "./src/lib/share-league";
import type { ShareOutcome } from "./src/lib/types";
import { colors, radii } from "./src/theme/colors";

type Phase = "loading" | "submitting" | "done";

function ShareExtensionInner(props: InitialProps) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [preview, setPreview] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<ShareOutcome | null>(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const [undone, setUndone] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once with initial share props
  }, []);

  async function run() {
    setPhase("loading");
    setOutcome(null);

    let parsed;
    try {
      parsed = parseShareExtensionProps(props);
    } catch (err) {
      setOutcome({
        kind: "error",
        title: "Couldn't read this share",
        detail: err instanceof Error ? err.message : "Invalid share payload",
        createdResultIds: [],
      });
      setPhase("done");
      return;
    }

    const previewText =
      parsed.text?.slice(0, 160) ||
      parsed.url ||
      (parsed.images.length ? `${parsed.images.length} image(s)` : null);
    setPreview(previewText);

    if (parsed.empty) {
      setOutcome({
        kind: "couldnt_read",
        title: "Nothing to submit",
        detail:
          "No text, link, or image came through. Try Share again from the game’s result screen.",
        createdResultIds: [],
      });
      setPhase("done");
      return;
    }

    if (parsed.urlOnly) {
      setOutcome({
        kind: "couldnt_read",
        title: "No score text found",
        detail: urlOnlyHelpMessage(parsed),
        createdResultIds: [],
      });
      setPhase("done");
      return;
    }

    try {
      const token = await readShareExtensionToken();
      if (!token) {
        setOutcome({
          kind: "not_connected",
          title: "Not connected",
          detail: "Sign in in the Daily League app first.",
          createdResultIds: [],
        });
        setPhase("done");
        return;
      }

      setPhase("submitting");

      const imageDataUrls: string[] = [];
      for (const uri of parsed.images) {
        try {
          imageDataUrls.push(await fileUriToDataUrl(uri));
        } catch {
          // skip unreadable images
        }
      }

      const client = createApiClient({
        baseUrl: shareExtensionApiBaseUrl(),
        getToken: async () => token,
      });

      // Remember the app's selected league when possible. Personal-token ingest
      // still records the share in every league on the account (PR #6).
      try {
        const savedLeagueId = await readSelectedLeagueId();
        const profile = await client.getMe(savedLeagueId);
        const leagueId = chooseShareLeagueId(profile.leagues, savedLeagueId);
        if (!leagueId) {
          setOutcome({
            kind: "needs_review",
            title: "Needs review",
            detail:
              "This account is not in a league yet. Join a league, then share again.",
            createdResultIds: [],
          });
          return;
        }
        await saveSelectedLeagueId(leagueId);
      } catch {
        // Server records the share in every league on this account if lookup fails.
      }

      const result = await client.submitShare({
        text: parsed.text,
        url: parsed.url,
        images: imageDataUrls,
      });
      setOutcome(result);
    } catch (err) {
      setOutcome({
        kind: "error",
        title: "Couldn't submit",
        detail: err instanceof Error ? err.message : "Unknown error",
        createdResultIds: [],
      });
    } finally {
      setPhase("done");
      try {
        await clearShareExtensionAppGroup();
      } catch {
        // ignore cleanup failures
      }
    }
  }

  async function onUndo() {
    if (!outcome?.createdResultIds.length || undone) return;
    setUndoBusy(true);
    try {
      const token = await readShareExtensionToken();
      if (!token) {
        setOutcome({
          ...outcome,
          detail:
            (outcome.detail ? `${outcome.detail} · ` : "") +
            "Sign in in the Daily League app first.",
        });
        return;
      }
      const client = createApiClient({
        baseUrl: shareExtensionApiBaseUrl(),
        getToken: async () => token,
      });
      const ok = await client.undoResults(outcome.createdResultIds);
      if (ok) {
        setUndone(true);
      } else {
        setOutcome({
          ...outcome,
          detail:
            (outcome.detail ? `${outcome.detail} · ` : "") +
            "Undo is not available on the server yet.",
        });
      }
    } catch (err) {
      setOutcome({
        ...outcome,
        detail:
          (outcome.detail ? `${outcome.detail} · ` : "") +
          (err instanceof Error ? err.message : "Undo failed"),
      });
    } finally {
      setUndoBusy(false);
    }
  }

  const busy = phase === "loading" || phase === "submitting";

  return (
    <View style={styles.root}>
      <Text style={styles.brand} allowFontScaling={false}>
        Daily League
      </Text>

      {busy ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.foreground} />
          <Text style={styles.muted} allowFontScaling={false}>
            {phase === "loading" ? "Reading share…" : "Submitting…"}
          </Text>
          {preview ? (
            <Text style={styles.preview} allowFontScaling={false}>
              {preview}
            </Text>
          ) : null}
        </View>
      ) : outcome ? (
        <View style={styles.result}>
          <Text style={styles.title} allowFontScaling={false}>
            {undone ? "Undone" : outcome.title}
          </Text>
          {outcome.gameName && outcome.kind === "submitted" && !undone ? (
            <Text style={styles.meta} allowFontScaling={false}>
              {outcome.gameName}
              {outcome.rawScore != null ? ` · raw ${outcome.rawScore}` : ""}
              {outcome.normalizedScore != null
                ? ` · norm ${outcome.normalizedScore}`
                : ""}
            </Text>
          ) : null}
          {outcome.detail ? (
            <Text style={styles.detail} allowFontScaling={false}>
              {outcome.detail}
            </Text>
          ) : null}

          <View style={styles.actions}>
            {outcome.createdResultIds.length > 0 && !undone ? (
              <Pressable
                style={[styles.btn, styles.ghost]}
                onPress={() => void onUndo()}
                disabled={undoBusy}
              >
                <Text style={styles.ghostText} allowFontScaling={false}>
                  {undoBusy ? "Undoing…" : "Undo"}
                </Text>
              </Pressable>
            ) : null}
            <Pressable style={styles.btn} onPress={() => closeShareExtension()}>
              <Text style={styles.btnText} allowFontScaling={false}>
                Done
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.result}>
          <Text style={styles.title} allowFontScaling={false}>
            Nothing to show
          </Text>
          <Text style={styles.detail} allowFontScaling={false}>
            Close and try sharing again from the game.
          </Text>
          <View style={styles.actions}>
            <Pressable style={styles.btn} onPress={() => closeShareExtension()}>
              <Text style={styles.btnText} allowFontScaling={false}>
                Done
              </Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

export default function ShareExtension(props: InitialProps) {
  return (
    <ShareExtensionErrorBoundary>
      <ShareExtensionInner {...props} />
    </ShareExtensionErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 24,
  },
  brand: {
    color: colors.foreground,
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 16,
  },
  center: { alignItems: "center", gap: 12, marginTop: 24 },
  muted: { color: colors.mutedForeground, fontSize: 14 },
  preview: {
    color: colors.mutedForeground,
    fontSize: 12,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 4,
    paddingHorizontal: 8,
  },
  result: { gap: 8 },
  title: {
    color: colors.foreground,
    fontSize: 22,
    fontWeight: "700",
  },
  meta: { color: colors.mutedForeground, fontSize: 14 },
  detail: { color: colors.mutedForeground, fontSize: 13, lineHeight: 18 },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 20,
  },
  btn: {
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  btnText: {
    color: colors.primaryForeground,
    fontWeight: "700",
    fontSize: 14,
  },
  ghost: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: colors.border,
  },
  ghostText: {
    color: colors.foreground,
    fontWeight: "600",
    fontSize: 14,
  },
});
