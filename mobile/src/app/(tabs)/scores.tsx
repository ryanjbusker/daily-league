import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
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
import type { MineSubmission } from "../../lib/types";
import { colors, radii } from "../../theme/colors";

export default function ScoresScreen() {
  const { connected, league, refresh: refreshLeague } = useLeague();
  const [rows, setRows] = useState<MineSubmission[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!league) {
      setRows([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setRows(await api.getMyScores(league.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [league]);

  useEffect(() => {
    void load();
  }, [load]);

  const chartPoints = useMemo(() => {
    return [...rows]
      .filter((r) => r.normalizedScore != null)
      .slice(0, 14)
      .reverse();
  }, [rows]);

  const maxScore = Math.max(
    1,
    ...chartPoints.map((p) => p.normalizedScore ?? 0),
  );

  if (!connected) {
    return (
      <View style={styles.empty}>
        <Text style={styles.muted}>Connect to see your score history.</Text>
        <Link href="/connect" style={styles.link}>
          Connect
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
          onRefresh={async () => {
            setRefreshing(true);
            await refreshLeague();
            await load();
            setRefreshing(false);
          }}
          tintColor={colors.foreground}
        />
      }
    >
      <LeagueSwitcher />
      <Text style={styles.title}>My scores</Text>

      {chartPoints.length > 1 ? (
        <View style={styles.chart}>
          <Text style={styles.chartLabel}>Recent normalized</Text>
          <View style={styles.bars}>
            {chartPoints.map((point) => (
              <View key={point.resultId} style={styles.barCol}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: Math.max(
                        4,
                        ((point.normalizedScore ?? 0) / maxScore) * 80,
                      ),
                    },
                  ]}
                />
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {loading ? <ActivityIndicator color={colors.foreground} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {rows.map((row) => (
        <View key={row.resultId} style={styles.card}>
          <Text style={styles.game}>
            {row.gameName} · {row.gameDate}
          </Text>
          <Text style={styles.muted}>
            Raw {row.rawScore}
            {row.normalizedScore != null
              ? ` · Norm ${row.normalizedScore.toFixed(1)}`
              : ""}
          </Text>
        </View>
      ))}

      {!loading && rows.length === 0 ? (
        <Text style={styles.muted}>No submissions yet.</Text>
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
  chart: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 12,
    gap: 8,
    backgroundColor: colors.card,
  },
  chartLabel: {
    fontFamily: "DMSans_500Medium",
    color: colors.mutedForeground,
    fontSize: 12,
  },
  bars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
    height: 88,
  },
  barCol: { flex: 1, justifyContent: "flex-end" },
  bar: {
    backgroundColor: colors.primary,
    borderRadius: 3,
    opacity: 0.85,
  },
  card: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: 2,
  },
  game: {
    fontFamily: "DMSans_700Bold",
    color: colors.foreground,
    fontSize: 15,
  },
  error: { color: colors.destructive, fontFamily: "DMSans_400Regular" },
});
