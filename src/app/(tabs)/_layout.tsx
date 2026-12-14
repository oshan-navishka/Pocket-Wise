import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import type { ComponentProps } from "react";
import { Colors } from "../../constants/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

const TAB_ICONS: Record<string, IconName> = {
  home: "home",
  "add-expense": "add-circle",
  reports: "document-text",
  statistics: "bar-chart",
  profile: "person",
};


export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textSecondary,
        tabBarStyle: {
          backgroundColor: Colors.card,
          borderTopColor: Colors.border,
        },
        tabBarIcon: ({ color, size }) => (
          <Ionicons
            name={TAB_ICONS[route.name] ?? "ellipse"}
            size={size}
            color={typeof color === "string" ? color : Colors.primary}
          />
        ),
      })}
    >
      <Tabs.Screen name="home" options={{ title: "Home" }} />
      <Tabs.Screen name="add-expense" options={{ title: "Add" }} />
      <Tabs.Screen name="reports" options={{ title: "Reports" }} />
      <Tabs.Screen name="statistics" options={{ title: "Stats" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
