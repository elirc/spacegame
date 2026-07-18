import { Text, View } from "react-native";
import { useGame } from "../stores/game";
import { useVillage } from "../api/hooks";
import { colors, RESOURCE_EMOJI, spacing } from "../theme";
import { useNow } from "./Countdown";

/**
 * Persistent resource bar (Doc 04 §3.1): interpolates from the last server
 * sync at the server-reported rate, clamped at capacity. Warehouse ≥90%
 * turns amber (raid-bait warning).
 */
export function ResourceBar() {
  const { activeVillageId } = useGame();
  const { data: village } = useVillage(activeVillageId);
  const now = useNow();

  if (!village) return null;

  const hoursSince = Math.max(0, (now - new Date(village.resourcesUpdatedAt).getTime()) / 3_600_000);
  const value = (stored: number, rate: number) =>
    Math.min(village.capacity, Math.floor(stored + rate * hoursSince));

  const cells: Array<{ key: "wood" | "clay" | "iron"; amount: number }> = [
    { key: "wood", amount: value(village.wood, village.rates.wood) },
    { key: "clay", amount: value(village.clay, village.rates.clay) },
    { key: "iron", amount: value(village.iron, village.rates.iron) },
  ];

  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: colors.card,
        borderBottomColor: colors.border,
        borderBottomWidth: 1,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        gap: spacing.md,
      }}
    >
      {cells.map((cell) => {
        const nearCap = cell.amount >= village.capacity * 0.9;
        return (
          <View key={cell.key} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text>{RESOURCE_EMOJI[cell.key]}</Text>
            <Text
              style={{
                color: nearCap ? colors.amber : colors.text,
                fontWeight: "600",
                fontVariant: ["tabular-nums"],
                fontSize: 12,
              }}
            >
              {cell.amount}
              <Text style={{ color: colors.textDim, fontWeight: "400" }}>/{village.capacity}</Text>
            </Text>
          </View>
        );
      })}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <Text>👥</Text>
        <Text style={{ color: colors.textDim, fontSize: 12, fontVariant: ["tabular-nums"] }}>
          {village.popUsed}/{village.popCap}
        </Text>
      </View>
    </View>
  );
}
