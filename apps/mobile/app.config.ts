import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "Warband",
  slug: "warband",
  version: "0.1.0",
  scheme: "warband",
  orientation: "portrait",
  userInterfaceStyle: "dark",
  backgroundColor: "#0F172A",
  ios: { supportsTablet: false, bundleIdentifier: "com.warband.game" },
  android: { package: "com.warband.game" },
  plugins: ["expo-router", "expo-secure-store", "expo-notifications"],
  experiments: { typedRoutes: false },
  extra: {
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000",
  },
};

export default config;
