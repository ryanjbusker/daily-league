import { Link, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { QuickPaste } from "../components/QuickPaste";
import { ApiError } from "../lib/api";
import { hasApiToken } from "../lib/auth-token";
import { api } from "../lib/client";
import type { MeResponse, TodaySubmission } from "../lib/types";
import { colors, radii } from "../theme/colors";

export default function HomeScreen() {
  const router = useRouter();
  const [connected, setConnected] = useState<boolean | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const ok = await hasApiToken();
      setConnected(ok);
      if (!ok) {
        setMe(null);
        return;
      }
      try {
        const profile = await api.getMe();
        setMe(profile);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setMe(null);
          setError(
            "Connected locally, but GET /api/me is not on the server yet. Token auth routes are landing in a parallel PR.",
          );
        } else {
          throw err;
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const league = me?.leagues?.[0] ?? null;
  const submissions: TodaySubmission[] = me?.today?.submissions ?? [];
  const gameDate = me?.today?.gameDate;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void load(true)}
          tintColor={colors.foreground}
        />
      }
    >
      <Text style={styles.brand}>Daily League</Text>
      <Text style={styles.tagline}>
        Share a game score → pick Daily League in the sheet → done.
      </Text>

      {loading ? (
        <ActivityIndicator color={colors.foreground} style={{ marginTop: 24 }} />
      ) : (
        <>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Connection</Text>
            <View style={styles.row}>
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: connected
                      ? colors.success
                      : colors.destructive,
                  },
                ]}
              />
              <Text style={styles.body}>
                {connected
                  ? me?.user?.email || me?.user?.name || "Token saved"
                  : "Not connected"}
              </Text>
            </View>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => router.push("/connect")}
            >
              <Text style={styles.secondaryBtnText}>
                {connected ? "Manage token" : "Connect with API token"}
              </Text>
            </Pressable>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>League</Text>
            <Text style={styles.body}>
              {league ? league.name : connected ? "No league yet" : "—"}
            </Text>
            {me && me.leagues.length > 1 ? (
              <Text style={styles.muted}>
                {me.leagues.length} leagues on this account
              </Text>
            ) : null}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Today{gameDate ? ` · ${gameDate}` : ""}
            </Text>
            {!connected ? (
              <Text style={styles.muted}>Connect to see submissions.</Text>
            ) : submissions.length === 0 ? (
              <Text style={styles.muted}>No submissions yet today.</Text>
            ) : (
              submissions.map((s) => (
                <View key={s.resultId} style={styles.submission}>
                  <Text style={styles.submissionGame}>{s.gameName}</Text>
                  <Text style={styles.submissionScore}>
                    Raw {s.rawScore}
                    {s.normalizedScore != null
                      ? ` · Norm ${s.normalizedScore}`
                      : ""}
                  </Text>
                </View>
              ))
            )}
          </View>

          {connected ? (
            <View style={styles.section}>
              <QuickPaste onSubmitted={() => void load(true)} />
            </View>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.footer}>
            <Text style={styles.muted}>
              Tip: from any game, tap Share and choose Daily League.
            </Text>
            <Link href="/connect" style={styles.link}>
              Open connect screen
            </Link>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 48, gap: 22 },
  brand: {
    fontFamily: "DMSans_700Bold",
    fontSize: 34,
    color: colors.foreground,
    letterSpacing: -0.5,
  },
  tagline: {
    fontFamily: "DMSans_400Regular",
    fontSize: 15,
    color: colors.mutedForeground,
    lineHeight: 22,
    marginTop: -8,
  },
  section: { gap: 8 },
  sectionTitle: {
    fontFamily: "DMSans_700Bold",
    fontSize: 13,
    color: colors.mutedForeground,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  body: {
    fontFamily: "DMSans_500Medium",
    fontSize: 16,
    color: colors.foreground,
  },
  muted: {
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    color: colors.mutedForeground,
    lineHeight: 18,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  secondaryBtn: {
    alignSelf: "flex-start",
    marginTop: 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryBtnText: {
    color: colors.foreground,
    fontFamily: "DMSans_500Medium",
    fontSize: 14,
  },
  submission: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  submissionGame: {
    fontFamily: "DMSans_700Bold",
    fontSize: 15,
    color: colors.foreground,
  },
  submissionScore: {
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    color: colors.mutedForeground,
    marginTop: 2,
  },
  error: {
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    color: colors.warning,
    lineHeight: 18,
  },
  footer: { gap: 8, marginTop: 8 },
  link: {
    color: colors.foreground,
    fontFamily: "DMSans_500Medium",
    textDecorationLine: "underline",
  },
});
