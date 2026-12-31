import {
  clearAppGroupContainer,
  close,
  Text,
  type InitialProps,
} from "expo-share-extension";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { fileUriToDataUrl } from "./src/lib/api";
import { getApiToken } from "./src/lib/auth-token";
import { api } from "./src/lib/client";
import {
  readSelectedLeagueId,
  saveSelectedLeagueId,
} from "./src/lib/selected-league";
import { chooseShareLeagueId } from "./src/lib/share-league";
import type { ShareOutcome } from "./src/lib/types";
import { colors, radii } from "./src/theme/colors";

export default function ShareExtension(props: InitialProps) {
  const [outcome, setOutcome] = useState<ShareOutcome | null>(null);
  const [busy, setBusy] = useState(true);
  const [undoBusy, setUndoBusy] = useState(false);
  const [undone, setUndone] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
  }, []);

  async function run() {
    setBusy(true);
    try {
      const token = await getApiToken();
      if (!token) {
        setOutcome({
          kind: "not_connected",
          title: "Not connected",
          detail: "Open Daily League and paste a personal API token first.",
          createdResultIds: [],
        });
        return;
      }

      const imageDataUrls: string[] = [];
      for (const uri of props.images ?? []) {
        try {
          imageDataUrls.push(await fileUriToDataUrl(uri));
        } catch {
          // skip unreadable images
        }
      }

      let leagueId: string | null = null;
      try {
        const savedLeagueId = await readSelectedLeagueId();
        const profile = await api.getMe(savedLeagueId);
        leagueId = chooseShareLeagueId(profile.leagues, savedLeagueId);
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
        // Server can still resolve the league from the token if this lookup fails.
        leagueId = await readSelectedLeagueId();
      }

      const result = await api.submitShare(
        {
          text: props.text,
          url: props.url,
          images: imageDataUrls,
        },
        { leagueId },
      );
      setOutcome(result);
    } finally {
      setBusy(false);
      try {
        await clearAppGroupContainer();
      } catch {
        // ignore cleanup failures
      }
    }
  }

  async function onUndo() {
    if (!outcome?.createdResultIds.length || undone) return;
    setUndoBusy(true);
    try {
      const ok = await api.undoResults(outcome.createdResultIds);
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
    } finally {
      setUndoBusy(false);
    }
  }

  return (
    <View style={styles.root}>
      <Text style={styles.brand} allowFontScaling={false}>
        Daily League
      </Text>

      {busy ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.foreground} />
          <Text style={styles.muted} allowFontScaling={false}>
            Submitting…
          </Text>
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
            <Pressable style={styles.btn} onPress={() => close()}>
              <Text style={styles.btnText} allowFontScaling={false}>
                Done
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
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
