import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Link } from "expo-router";

import { api } from "../../lib/client";
import { useLeague } from "../../lib/league-context";
import type { IngestResult, ShareOutcome } from "../../lib/types";
import { colors, radii } from "../../theme/colors";

export default function SubmitScreen() {
  const { connected, me, league, refresh } = useLeague();
  const leagues = me?.leagues ?? [];
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<IngestResult | null>(null);
  const [outcome, setOutcome] = useState<ShareOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);

  const effectiveSelected = useMemo(() => {
    if (selectedIds) return selectedIds;
    return leagues.map((item) => item.id);
  }, [selectedIds, leagues]);

  function leagueIdsPayload(): string[] | undefined {
    if (leagues.length <= 1) return undefined;
    if (effectiveSelected.length === leagues.length) return undefined;
    return effectiveSelected;
  }

  if (!connected) {
    return (
      <View style={styles.empty}>
        <Text style={styles.muted}>Connect before submitting scores.</Text>
        <Link href="/connect" style={styles.link}>
          Connect
        </Link>
      </View>
    );
  }

  async function runPreview() {
    if (!text.trim() || busy) return;
    if (leagues.length > 1 && effectiveSelected.length === 0) {
      setOutcome({
        kind: "error",
        title: "Pick a league",
        detail: "Select at least one league.",
        createdResultIds: [],
      });
      return;
    }
    setBusy(true);
    setOutcome(null);
    try {
      const result = await api.ingestIos(
        { text },
        { leagueIds: leagueIdsPayload(), previewOnly: true },
      );
      setPreview(result);
    } catch (err) {
      setPreview(null);
      setOutcome({
        kind: "error",
        title: "Preview failed",
        detail: err instanceof Error ? err.message : "Unknown error",
        createdResultIds: [],
      });
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!text.trim() || busy) return;
    if (leagues.length > 1 && effectiveSelected.length === 0) {
      setOutcome({
        kind: "error",
        title: "Pick a league",
        detail: "Select at least one league.",
        createdResultIds: [],
      });
      return;
    }
    setBusy(true);
    try {
      const result = await api.submitShare(
        { text },
        { leagueIds: leagueIdsPayload() },
      );
      setOutcome(result);
      setPreview(null);
      if (result.kind === "submitted") {
        setText("");
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>Submit</Text>
      <Text style={styles.muted}>
        Paste a game share, preview the parse, then confirm. Defaults to every
        league you belong to where the game is enabled
        {league ? ` (viewing ${league.name})` : ""}.
      </Text>

      {leagues.length > 1 ? (
        <View style={styles.choose}>
          <Text style={styles.chooseTitle}>Choose leagues</Text>
          <Pressable
            style={styles.checkRow}
            onPress={() =>
              setSelectedIds(
                effectiveSelected.length === leagues.length
                  ? []
                  : leagues.map((item) => item.id),
              )
            }
          >
            <Text style={styles.checkMark}>
              {effectiveSelected.length === leagues.length ? "☑" : "☐"}
            </Text>
            <Text style={styles.body}>All leagues</Text>
          </Pressable>
          {leagues.map((item) => {
            const on = effectiveSelected.includes(item.id);
            return (
              <Pressable
                key={item.id}
                style={styles.checkRow}
                onPress={() => {
                  const next = on
                    ? effectiveSelected.filter((id) => id !== item.id)
                    : [...effectiveSelected, item.id];
                  setSelectedIds(next);
                }}
              >
                <Text style={styles.checkMark}>{on ? "☑" : "☐"}</Text>
                <Text style={styles.body}>{item.name}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <TextInput
        style={styles.input}
        multiline
        placeholder="Paste Krillion / Noillirk / … share text"
        placeholderTextColor={colors.mutedForeground}
        value={text}
        onChangeText={setText}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
      />

      <View style={styles.actions}>
        <Pressable
          style={[styles.btnGhost, (!text.trim() || busy) && styles.disabled]}
          onPress={() => void runPreview()}
          disabled={!text.trim() || busy}
        >
          <Text style={styles.btnGhostText}>Preview</Text>
        </Pressable>
        <Pressable
          style={[styles.btn, (!text.trim() || busy) && styles.disabled]}
          onPress={() => void confirm()}
          disabled={!text.trim() || busy}
        >
          {busy ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Text style={styles.btnText}>Submit</Text>
          )}
        </Pressable>
      </View>

      {preview ? (
        <View style={styles.preview}>
          <Text style={styles.previewTitle}>Per-league preview</Text>
          {preview.items.map((item, index) => (
            <Text
              key={`${item.leagueId ?? "x"}-${item.gameId}-${index}`}
              style={styles.muted}
            >
              {item.leagueName ? `${item.leagueName} · ` : ""}
              {item.gameName}: raw {item.parsed.rawScore}
              {item.normalizedScore != null
                ? ` · norm ${item.normalizedScore}`
                : ""}{" "}
              ({item.status})
              {item.error ? ` — ${item.error}` : ""}
            </Text>
          ))}
          {preview.failures.map((failure, index) => (
            <Text key={`f-${index}`} style={styles.error}>
              {failure.reason}
            </Text>
          ))}
          <Pressable style={styles.btn} onPress={() => void confirm()}>
            <Text style={styles.btnText}>Confirm submit</Text>
          </Pressable>
        </View>
      ) : null}

      {outcome ? (
        <Text
          style={
            outcome.kind === "submitted"
              ? styles.ok
              : outcome.kind === "already_submitted"
                ? styles.warn
                : styles.error
          }
        >
          {outcome.title}
          {outcome.detail ? ` — ${outcome.detail}` : ""}
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  empty: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 24,
    justifyContent: "center",
    gap: 12,
  },
  title: {
    fontFamily: "DMSans_700Bold",
    fontSize: 22,
    color: colors.foreground,
  },
  body: {
    fontFamily: "DMSans_500Medium",
    fontSize: 15,
    color: colors.foreground,
  },
  muted: {
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    color: colors.mutedForeground,
    lineHeight: 18,
  },
  link: {
    color: colors.foreground,
    fontFamily: "DMSans_500Medium",
    textDecorationLine: "underline",
  },
  choose: {
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 12,
    backgroundColor: colors.card,
  },
  chooseTitle: {
    fontFamily: "DMSans_700Bold",
    fontSize: 13,
    color: colors.foreground,
  },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  checkMark: {
    fontFamily: "DMSans_400Regular",
    fontSize: 18,
    color: colors.foreground,
    width: 22,
  },
  input: {
    minHeight: 140,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radii.lg,
    padding: 12,
    color: colors.foreground,
    fontFamily: "DMSans_400Regular",
    backgroundColor: colors.card,
    textAlignVertical: "top",
  },
  actions: { flexDirection: "row", gap: 10 },
  btn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    paddingVertical: 12,
    alignItems: "center",
  },
  btnText: {
    fontFamily: "DMSans_700Bold",
    color: colors.primaryForeground,
  },
  btnGhost: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingVertical: 12,
    alignItems: "center",
  },
  btnGhostText: {
    fontFamily: "DMSans_500Medium",
    color: colors.foreground,
  },
  disabled: { opacity: 0.45 },
  preview: {
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 12,
    backgroundColor: colors.card,
  },
  previewTitle: {
    fontFamily: "DMSans_700Bold",
    color: colors.foreground,
  },
  ok: { color: colors.success, fontFamily: "DMSans_500Medium" },
  warn: { color: colors.warning, fontFamily: "DMSans_500Medium" },
  error: { color: colors.destructive, fontFamily: "DMSans_400Regular" },
});
