import { useRouter } from "expo-router";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { clearApiToken } from "../../lib/auth-token";
import { useLeague } from "../../lib/league-context";
import { colors, radii } from "../../theme/colors";

export default function SettingsScreen() {
  const router = useRouter();
  const { connected, me, league, refresh, setLeagueId } = useLeague();

  async function disconnect() {
    await clearApiToken();
    await refresh();
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Settings</Text>

      <View style={styles.section}>
        <Text style={styles.label}>Connection</Text>
        <Text style={styles.body}>
          {connected
            ? me?.user.email || me?.user.name || "Token saved"
            : "Not connected"}
        </Text>
        <Pressable
          style={styles.btn}
          onPress={() => router.push("/connect")}
        >
          <Text style={styles.btnText}>
            {connected ? "Manage connection" : "Sign in with Google"}
          </Text>
        </Pressable>
        {connected ? (
          <Pressable style={styles.danger} onPress={() => void disconnect()}>
            <Text style={styles.dangerText}>Disconnect</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Leagues</Text>
        <Text style={styles.muted}>
          Open a league for members and leave. Preference is remembered across
          launches.
        </Text>
        {(me?.leagues ?? []).length === 0 ? (
          <Text style={styles.muted}>No leagues on this account.</Text>
        ) : (
          me!.leagues.map((item) => (
            <Pressable
              key={item.id}
              style={[styles.leagueRow, league?.id === item.id && styles.on]}
              onPress={() => {
                setLeagueId(item.id);
                router.push(`/league/${item.id}`);
              }}
            >
              <Text style={styles.body}>{item.name}</Text>
              <Text style={styles.muted}>{item.role ?? ""}</Text>
            </Pressable>
          ))
        )}
      </View>

      <Text style={styles.muted}>
        Share Extension submits to every league by default (App Group token).
        From any game, tap Share → Daily League.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 40, gap: 20 },
  title: {
    fontFamily: "DMSans_700Bold",
    fontSize: 22,
    color: colors.foreground,
  },
  section: { gap: 10 },
  label: {
    fontFamily: "DMSans_700Bold",
    fontSize: 12,
    color: colors.mutedForeground,
    textTransform: "uppercase",
    letterSpacing: 0.7,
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
  btn: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  btnText: {
    fontFamily: "DMSans_500Medium",
    color: colors.foreground,
  },
  danger: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: colors.destructive,
    borderRadius: radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  dangerText: {
    fontFamily: "DMSans_500Medium",
    color: colors.destructive,
  },
  leagueRow: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: 2,
  },
  on: { opacity: 1 },
});
