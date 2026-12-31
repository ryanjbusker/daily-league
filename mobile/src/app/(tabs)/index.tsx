import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Link } from "expo-router";

import { LeagueSwitcher } from "../../components/LeagueSwitcher";
import { api } from "../../lib/client";
import { useLeague } from "../../lib/league-context";
import type { LeaderboardRange, LeaderboardResult } from "../../lib/types";
import { colors, radii } from "../../theme/colors";

const RANGES: { id: LeaderboardRange; label: string }[] = [
  { id: "day", label: "Today" },
  { id: "week", label: "Week" },
  { id: "all", label: "All time" },
];

export default function LeaderboardScreen() {
  const { connected, loading: leagueLoading, league, refresh: refreshLeague } =
    useLeague();
  const [range, setRange] = useState<LeaderboardRange>("all");
  const [gameId, setGameId] = useState<string | null>(null);
  const [board, setBoard] = useState<LeaderboardResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!league) {
      setBoard(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await api.getLeaderboard(league.id, { range, gameId });
      setBoard(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [league, range, gameId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onRefresh() {
    setRefreshing(true);
    await refreshLeague();
    await load();
    setRefreshing(false);
  }

  if (!connected) {
    return (
      <View style={styles.empty}>
        <Text style={styles.title}>Daily League</Text>
        <Text style={styles.muted}>
          Sign in with Google to see the leaderboard.
        </Text>
        <Link href="/connect" style={styles.link}>
          Sign in with Google
        </Link>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void onRefresh()}
          tintColor={colors.foreground}
        />
      }
    >
      <LeagueSwitcher />

      <View style={styles.row}>
        {RANGES.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => setRange(item.id)}
            style={[styles.chip, range === item.id && styles.chipOn]}
          >
            <Text
              style={[styles.chipText, range === item.id && styles.chipTextOn]}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.row}>
          <Pressable
            onPress={() => setGameId(null)}
            style={[styles.chip, gameId == null && styles.chipOn]}
          >
            <Text
              style={[
                styles.chipText,
                gameId == null && styles.chipTextOn,
              ]}
            >
              Overall
            </Text>
          </Pressable>
          {(board?.games ?? []).map((game) => (
            <Pressable
              key={game.gameId}
              onPress={() => setGameId(game.gameId)}
              style={[styles.chip, gameId === game.gameId && styles.chipOn]}
            >
              <Text
                style={[
                  styles.chipText,
                  gameId === game.gameId && styles.chipTextOn,
                ]}
              >
                {game.name}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {leagueLoading || loading ? (
        <ActivityIndicator color={colors.foreground} style={{ marginTop: 24 }} />
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {board?.rows.map((row, index) => (
        <View key={row.userId} style={styles.rowCard}>
          <View style={styles.rankCol}>
            <Text style={styles.rank}>{index + 1}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.name}>{row.displayName}</Text>
            <Text style={styles.muted}>
              Participation{" "}
              {row.participation == null
                ? "—"
                : `${Math.round(row.participation * 100)}%`}{" "}
              · {row.submitted}/{row.expected}
            </Text>
            <Text style={styles.muted}>
              {row.eligible ? "Eligible" : "Not yet eligible"}
            </Text>
          </View>
          <Text style={styles.score}>
            {row.score == null ? "—" : row.score.toFixed(1)}
          </Text>
        </View>
      ))}

      {board && board.rows.length === 0 ? (
        <Text style={styles.muted}>No scores in this range yet.</Text>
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
    fontSize: 28,
    color: colors.foreground,
  },
  league: {
    fontFamily: "DMSans_700Bold",
    fontSize: 22,
    color: colors.foreground,
  },
  muted: {
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    color: colors.mutedForeground,
  },
  link: {
    color: colors.foreground,
    fontFamily: "DMSans_500Medium",
    textDecorationLine: "underline",
  },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: {
    fontFamily: "DMSans_500Medium",
    fontSize: 13,
    color: colors.foreground,
  },
  chipTextOn: { color: colors.primaryForeground },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rankCol: { width: 28 },
  rank: {
    fontFamily: "DMSans_700Bold",
    color: colors.mutedForeground,
    fontSize: 16,
  },
  name: {
    fontFamily: "DMSans_700Bold",
    color: colors.foreground,
    fontSize: 15,
  },
  score: {
    fontFamily: "DMSans_700Bold",
    color: colors.foreground,
    fontSize: 18,
  },
  error: { color: colors.destructive, fontFamily: "DMSans_400Regular" },
});
