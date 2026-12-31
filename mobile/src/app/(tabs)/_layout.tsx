import { Tabs } from "expo-router";
import { Text } from "react-native";

import { TabBarIcon } from "../../components/TabBarIcon";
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
        fontSize: 10,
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
          tabBarIcon: ({ focused, color }) => (
            <TabBarIcon name="leaderboard" focused={focused} color={color} />
          ),
          tabBarLabel: ({ focused }) => (
            <TabLabel label="Leaderboard" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="scores"
        options={{
          title: "My Scores",
          tabBarIcon: ({ focused, color }) => (
            <TabBarIcon name="scores" focused={focused} color={color} />
          ),
          tabBarLabel: ({ focused }) => (
            <TabLabel label="My Scores" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="submit"
        options={{
          title: "Submit",
          tabBarIcon: ({ focused, color }) => (
            <TabBarIcon name="submit" focused={focused} color={color} />
          ),
          tabBarLabel: ({ focused }) => (
            <TabLabel label="Submit" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ focused, color }) => (
            <TabBarIcon name="settings" focused={focused} color={color} />
          ),
          tabBarLabel: ({ focused }) => (
            <TabLabel label="Settings" focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}
