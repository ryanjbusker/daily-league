import { Tabs } from "expo-router";
import { Text } from "react-native";

import { colors } from "../../theme/colors";

function TabLabel({
  label,
  focused,
}: {
  label: string;
  focused: boolean;
}) {
  return (
    <Text
      style={{
        fontFamily: focused ? "DMSans_700Bold" : "DMSans_500Medium",
        fontSize: 11,
        color: focused ? colors.foreground : colors.mutedForeground,
      }}
    >
      {label}
    </Text>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
        headerTitleStyle: { fontFamily: "DMSans_700Bold" },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
        tabBarActiveTintColor: colors.foreground,
        tabBarInactiveTintColor: colors.mutedForeground,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Leaderboard",
          tabBarLabel: ({ focused }) => (
            <TabLabel label="Board" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="scores"
        options={{
          title: "My Scores",
          tabBarLabel: ({ focused }) => (
            <TabLabel label="Scores" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="submit"
        options={{
          title: "Submit",
          tabBarLabel: ({ focused }) => (
            <TabLabel label="Submit" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarLabel: ({ focused }) => (
            <TabLabel label="Settings" focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}
