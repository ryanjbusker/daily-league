import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { ApiError } from "../../lib/api";
import { api } from "../../lib/client";
import { useLeague } from "../../lib/league-context";
import type { LeagueMembersResponse } from "../../lib/types";
import { colors, radii } from "../../theme/colors";

function roleLabel(role: string): string {
  if (role === "owner") return "Owner";
  if (role === "admin") return "Admin";
  return "Member";
}

function participationLabel(value: number | null): string {
  if (value == null) return "—";
  return `${Math.round(value * 100)}%`;
}

export default function LeagueScreen() {
  const router = useRouter();
  const { leagueId: rawId } = useLocalSearchParams<{ leagueId: string }>();
  const leagueId = Array.isArray(rawId) ? rawId[0] : rawId;
  const { refresh, setLeagueId } = useLeague();

  const [data, setData] = useState<LeagueMembersResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const load = useCallback(async () => {
    if (!leagueId) return;
    setError(null);
    try {
      const result = await api.getLeagueMembers(leagueId);
      setData(result);
      setLeagueId(leagueId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load league");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [leagueId, setLeagueId]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function copyInvite() {
    const code = data?.league.inviteCode;
    if (!code) return;
    await Clipboard.setStringAsync(code);
    Alert.alert("Copied", "Invite code copied to clipboard.");
  }

  async function shareInvite() {
    const code = data?.league.inviteCode;
    if (!code) return;
    await Share.share({
      message: `Join my Daily League with invite code ${code}`,
    });
  }

  function confirmLeave() {
    if (!leagueId || !data || leaving) return;
    Alert.alert(
      "Leave league?",
      `Leave ${data.league.name}? Your past scores stay in the history.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Leave league",
          style: "destructive",
          onPress: () => void doLeave(),
        },
      ],
    );
  }

  async function doLeave() {
    if (!leagueId) return;
    setLeaving(true);
    try {
      await api.leaveLeague(leagueId);
      const profile = await api.getMe();
      const next = profile.leagues[0] ?? null;
      if (next) {
        setLeagueId(next.id);
      }
      await refresh();
      if (next) {
        router.replace(`/league/${next.id}`);
      } else {
        Alert.alert(
          "No leagues left",
          "Join or create a league on the web to keep playing.",
        );
        router.replace("/(tabs)/settings");
      }
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Couldn't leave league";
      Alert.alert("Can't leave", message);
    } finally {
      setLeaving(false);
    }
  }

  if (loading && !data) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.foreground} />
      </View>
    );
  }

  if (error && !data) {
    return (
      <View style={styles.centered}>
        <Text style={styles.error}>{error}</Text>
        <Pressable style={styles.secondaryBtn} onPress={() => void load()}>
          <Text style={styles.secondaryBtnText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.centered}>
        <Text style={styles.muted}>League not found.</Text>
      </View>
    );
  }

  const invite = data.league.inviteCode;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />
      }
    >
      <Text style={styles.title}>{data.league.name}</Text>
      <Text style={styles.muted}>Your role · {roleLabel(data.league.role)}</Text>

      {invite ? (
        <View style={styles.section}>
          <Text style={styles.label}>Invite code</Text>
          <Text style={styles.invite}>{invite}</Text>
          <View style={styles.row}>
            <Pressable style={styles.secondaryBtn} onPress={() => void copyInvite()}>
              <Text style={styles.secondaryBtnText}>Copy</Text>
            </Pressable>
            <Pressable style={styles.secondaryBtn} onPress={() => void shareInvite()}>
              <Text style={styles.secondaryBtnText}>Share</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <Text style={styles.label}>Members</Text>
        {data.members.map((member) => (
          <View key={member.userId} style={styles.memberRow}>
            <View style={styles.memberMain}>
              <Text style={styles.memberName}>{member.displayName}</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{roleLabel(member.role)}</Text>
              </View>
            </View>
            <Text style={styles.muted}>
              {participationLabel(member.participation)}
              {member.eligible ? "" : " · ineligible"}
            </Text>
          </View>
        ))}
      </View>

      <Pressable
        style={[styles.leaveBtn, leaving && styles.leaveDisabled]}
        disabled={leaving}
        onPress={confirmLeave}
      >
        <Text style={styles.leaveText}>
          {leaving ? "Leaving…" : "Leave league"}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 48, gap: 16 },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  title: {
    fontFamily: "DMSans_700Bold",
    fontSize: 26,
    color: colors.foreground,
  },
  label: {
    fontFamily: "DMSans_700Bold",
    fontSize: 12,
    color: colors.mutedForeground,
    textTransform: "uppercase",
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  muted: {
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    color: colors.mutedForeground,
  },
  error: {
    fontFamily: "DMSans_500Medium",
    fontSize: 15,
    color: colors.destructive,
    textAlign: "center",
  },
  section: { gap: 8 },
  invite: {
    fontFamily: "DMSans_700Bold",
    fontSize: 22,
    letterSpacing: 2,
    color: colors.foreground,
  },
  row: { flexDirection: "row", gap: 10 },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryBtnText: {
    fontFamily: "DMSans_500Medium",
    color: colors.foreground,
  },
  memberRow: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: 4,
  },
  memberMain: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  memberName: {
    fontFamily: "DMSans_500Medium",
    fontSize: 16,
    color: colors.foreground,
    flexShrink: 1,
  },
  badge: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    fontFamily: "DMSans_500Medium",
    fontSize: 11,
    color: colors.mutedForeground,
    textTransform: "uppercase",
  },
  leaveBtn: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.destructive,
    borderRadius: radii.lg,
    paddingVertical: 14,
    alignItems: "center",
  },
  leaveDisabled: { opacity: 0.5 },
  leaveText: {
    fontFamily: "DMSans_700Bold",
    fontSize: 16,
    color: colors.destructive,
  },
});
