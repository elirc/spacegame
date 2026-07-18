import { useEffect } from "react";
import { Redirect, Tabs } from "expo-router";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "../../src/stores/session";
import { useGame } from "../../src/stores/game";
import { useVillages } from "../../src/api/hooks";
import { registerForPush } from "../../src/notifications/push";
import { ResourceBar } from "../../src/components/ResourceBar";
import { IncomingBanner } from "../../src/components/IncomingBanner";
import { colors } from "../../src/theme";

const icon = (emoji: string) => ({ color }: { color: string }) => (
  <Text style={{ fontSize: 20, color }}>{emoji}</Text>
);

export default function GameLayout() {
  const insets = useSafeAreaInsets();
  const { accessToken, hydrated } = useSession();
  const { activeVillageId, setActiveVillage } = useGame();
  const { data } = useVillages();

  // pick the first village as active on load
  useEffect(() => {
    if (!activeVillageId && data?.villages?.length) {
      setActiveVillage(data.villages[0].id);
    }
  }, [activeVillageId, data, setActiveVillage]);

  useEffect(() => {
    if (accessToken) void registerForPush();
  }, [accessToken]);

  if (hydrated && !accessToken) return <Redirect href="/(auth)/login" />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <IncomingBanner />
      <ResourceBar />
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.bg },
          tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
          tabBarActiveTintColor: colors.blue,
          tabBarInactiveTintColor: colors.textDim,
        }}
      >
        <Tabs.Screen name="index" options={{ title: "Village", tabBarIcon: icon("🏠") }} />
        <Tabs.Screen name="map" options={{ title: "Map", tabBarIcon: icon("🗺️") }} />
        <Tabs.Screen name="reports/index" options={{ title: "Reports", tabBarIcon: icon("📜") }} />
        <Tabs.Screen name="alliance" options={{ title: "Alliance", tabBarIcon: icon("🛡️") }} />
        <Tabs.Screen name="compete" options={{ title: "Compete", tabBarIcon: icon("🏆") }} />
        <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: icon("👤") }} />
        <Tabs.Screen name="reports/[id]" options={{ href: null }} />
        <Tabs.Screen name="village/buildings" options={{ href: null }} />
        <Tabs.Screen name="village/barracks" options={{ href: null }} />
        <Tabs.Screen name="village/rally" options={{ href: null }} />
        <Tabs.Screen name="village/market" options={{ href: null }} />
      </Tabs>
    </View>
  );
}
