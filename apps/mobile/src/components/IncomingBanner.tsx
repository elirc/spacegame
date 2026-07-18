import { Text, View } from "react-native";
import { useGame } from "../stores/game";
import { useVillage } from "../api/hooks";
import { colors, spacing } from "../theme";
import { Countdown } from "./Countdown";

/** Red sticky incoming-attacks banner — outranks everything (Doc 04 §3.1). */
export function IncomingBanner() {
  const { activeVillageId } = useGame();
  const { data: village } = useVillage(activeVillageId);
  const attacks = (village?.commandsIn ?? []).filter((c) => c.kind === "ATTACK");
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
      <Text style={{ color: "#fff", fontWeight: "700" }}>
        ⚔️ {attacks.length} incoming attack{attacks.length > 1 ? "s" : ""}
      </Text>
      <Countdown to={soonest.arrivesAt} style={{ color: "#fff", fontWeight: "700" }} />
    </View>
  );
}
