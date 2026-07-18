import { Text, View } from "react-native";
import { useVillages } from "../api/hooks";
import { colors, spacing } from "../theme";
import { Countdown } from "./Countdown";

/**
 * Red sticky incoming-attacks banner — outranks everything (Doc 04 §3.1).
 * Watches ALL of the player's villages, not just the active one.
 */
export function IncomingBanner() {
  const { data } = useVillages();
  const attacks = (data?.villages ?? []).flatMap((v) =>
    v.commandsIn
      .filter((c) => c.kind === "ATTACK")
      .map((c) => ({ ...c, villageName: v.name })),
  );
  if (attacks.length === 0) return null;
  const soonest = attacks.reduce((a, b) =>
    new Date(a.arrivesAt) < new Date(b.arrivesAt) ? a : b,
  );
  return (
    <View
      style={{
        backgroundColor: colors.red,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
      }}
    >
      <Text style={{ color: "#fff", fontWeight: "700" }} numberOfLines={1}>
        ⚔️ {attacks.length} incoming · next: {soonest.villageName}
      </Text>
      <Countdown to={soonest.arrivesAt} style={{ color: "#fff", fontWeight: "700" }} />
    </View>
  );
}
