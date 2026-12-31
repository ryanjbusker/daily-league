import Ionicons from "@expo/vector-icons/Ionicons";
import { SymbolView } from "expo-symbols";
import { Platform, type ColorValue } from "react-native";
import type { SFSymbol } from "sf-symbols-typescript";

import { colors } from "../theme/colors";

type TabKey = "leaderboard" | "scores" | "submit" | "settings";

const SF: Record<TabKey, { active: SFSymbol; inactive: SFSymbol }> = {
  leaderboard: { active: "trophy.fill", inactive: "trophy" },
  scores: { active: "chart.bar.fill", inactive: "chart.bar" },
  submit: { active: "plus.circle.fill", inactive: "plus.circle" },
  settings: { active: "gearshape.fill", inactive: "gearshape" },
};

const ION: Record<
  TabKey,
  { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }
> = {
  leaderboard: { active: "trophy", inactive: "trophy-outline" },
  scores: { active: "bar-chart", inactive: "bar-chart-outline" },
  submit: { active: "add-circle", inactive: "add-circle-outline" },
  settings: { active: "settings", inactive: "settings-outline" },
};

const SIZE = 24;

export function TabBarIcon({
  name,
  focused,
  color,
}: {
  name: TabKey;
  focused: boolean;
  color?: ColorValue;
}) {
  const tint: string =
    typeof color === "string"
      ? color
      : focused
        ? colors.foreground
        : colors.mutedForeground;
  const ion = focused ? ION[name].active : ION[name].inactive;
  const fallback = (
    <Ionicons name={ion} size={SIZE} color={tint} accessibilityElementsHidden />
  );

  // SF Symbols are native on iOS — no font-load risk in release builds.
  // Ionicons is the fallback for web/Android and when SymbolView is unavailable.
  if (Platform.OS === "ios") {
    return (
      <SymbolView
        name={focused ? SF[name].active : SF[name].inactive}
        size={SIZE}
        tintColor={tint}
        weight="regular"
        type="monochrome"
        fallback={fallback}
      />
    );
  }

  return fallback;
}
