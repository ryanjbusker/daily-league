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
  const { me, league, setLeagueId } = useLeague();
  const leagues = me?.leagues ?? [];
  const [open, setOpen] = useState(false);

  const label = useMemo(() => league?.name ?? "League", [league?.name]);

  if (leagues.length === 0) {
    return <Text style={styles.muted}>No leagues yet</Text>;
  }

  if (leagues.length === 1) {
    return <Text style={styles.name}>{label}</Text>;
  }

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`League ${label}. Tap to switch.`}
        style={styles.pill}
        onPress={() => setOpen(true)}
      >
        <Text style={styles.pillText}>{label}</Text>
        <Text style={styles.chevron}>▾</Text>
      </Pressable>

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
});
