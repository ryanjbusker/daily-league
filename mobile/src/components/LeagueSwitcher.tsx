import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useLeague } from "../lib/league-context";
import { colors, radii } from "../theme/colors";

/** Top-of-screen league control for Leaderboard / My Scores. */
export function LeagueSwitcher() {
  const router = useRouter();
  const { me, league, setLeagueId } = useLeague();
  const leagues = me?.leagues ?? [];
  const [open, setOpen] = useState(false);

  const label = useMemo(() => league?.name ?? "League", [league?.name]);

  if (leagues.length === 0) {
    return <Text style={styles.muted}>No leagues yet</Text>;
  }

  function openLeague() {
    if (!league) return;
    router.push(`/league/${league.id}`);
  }

  if (leagues.length === 1) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`League ${label}. Tap for members.`}
        onPress={openLeague}
      >
        <Text style={styles.name}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <View>
      <View style={styles.pillRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`League ${label}. Tap for members.`}
          style={styles.pill}
          onPress={openLeague}
        >
          <Text style={styles.pillText}>{label}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Switch league"
          style={styles.switchBtn}
          onPress={() => setOpen(true)}
        >
          <Text style={styles.chevron}>▾</Text>
        </Pressable>
      </View>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Switch league</Text>
            {leagues.map((item) => {
              const on = item.id === league?.id;
              return (
                <Pressable
                  key={item.id}
                  style={[styles.row, on && styles.rowOn]}
                  onPress={() => {
                    setLeagueId(item.id);
                    setOpen(false);
                  }}
                >
                  <Text style={styles.rowText}>{item.name}</Text>
                  {on ? <Text style={styles.muted}>Current</Text> : null}
                </Pressable>
              );
            })}
            {league ? (
              <Pressable
                style={styles.detailsBtn}
                onPress={() => {
                  setOpen(false);
                  router.push(`/league/${league.id}`);
                }}
              >
                <Text style={styles.detailsText}>League details</Text>
              </Pressable>
            ) : null}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  name: {
    fontFamily: "DMSans_700Bold",
    fontSize: 22,
    color: colors.foreground,
  },
  muted: {
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    color: colors.mutedForeground,
  },
  pillRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  pill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pillText: {
    fontFamily: "DMSans_700Bold",
    fontSize: 16,
    color: colors.foreground,
  },
  switchBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  chevron: {
    fontFamily: "DMSans_400Regular",
    fontSize: 12,
    color: colors.mutedForeground,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: 16,
    paddingBottom: 28,
    gap: 8,
  },
  sheetTitle: {
    fontFamily: "DMSans_700Bold",
    fontSize: 16,
    color: colors.foreground,
    marginBottom: 4,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: radii.lg,
  },
  rowOn: {
    backgroundColor: colors.muted,
  },
  rowText: {
    fontFamily: "DMSans_500Medium",
    fontSize: 16,
    color: colors.foreground,
  },
  detailsBtn: {
    marginTop: 8,
    paddingVertical: 12,
    alignItems: "center",
  },
  detailsText: {
    fontFamily: "DMSans_500Medium",
    fontSize: 15,
    color: colors.foreground,
  },
});
