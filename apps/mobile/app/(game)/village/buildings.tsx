import { ScrollView, Text, View } from "react-native";
import { useBuildOptions, useQueueBuild, useVillage } from "../../../src/api/hooks";
import { useGame } from "../../../src/stores/game";
import { formatDuration } from "../../../src/components/Countdown";
import { Button, Card, CostRow, DisabledReason, Heading, Row } from "../../../src/components/ui";
import { BUILDING_EMOJI, BUILDING_NAMES, colors, spacing } from "../../../src/theme";

export default function BuildingsScreen() {
  const { activeVillageId } = useGame();
  const { data: village } = useVillage(activeVillageId);
  const { data } = useBuildOptions(activeVillageId);
  const queueBuild = useQueueBuild(activeVillageId);

  if (!data || !village) return null;
  const queueFull = data.queueUsed >= data.queueSlots;

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }}>
      <Heading>
        Build queue: {data.queueUsed}/{data.queueSlots} slots
      </Heading>
      {data.options.map((opt) => {
        const affordable =
          opt.cost !== null &&
          village.wood >= opt.cost.wood &&
          village.clay >= opt.cost.clay &&
          village.iron >= opt.cost.iron;
        const maxed = opt.targetLevel === null;
        // cost above warehouse cap can never be saved up — different message
        const overCapacity =
          opt.cost !== null &&
          Math.max(opt.cost.wood, opt.cost.clay, opt.cost.iron) > village.capacity;
        const disabled = maxed || !opt.requirementsMet || !affordable || queueFull;
        // Disabled CTAs must say why (Doc 04 §3.1)
        const reason = maxed
          ? "Max level reached"
          : !opt.requirementsMet
            ? `Requires ${Object.entries(opt.requires)
                .map(([t, l]) => `${BUILDING_NAMES[t]} ${l}`)
                .join(", ")}`
            : queueFull
              ? "Queue full"
              : overCapacity
                ? "Warehouse capacity too low"
                : !affordable
                  ? "Not enough resources"
                  : null;
        return (
          <Card key={opt.type}>
            <Row>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: "700" }}>
                  {BUILDING_EMOJI[opt.type]} {BUILDING_NAMES[opt.type]}{" "}
                  <Text style={{ color: colors.textDim }}>
                    Lv {opt.currentLevel}
                    {opt.targetLevel ? ` → ${opt.targetLevel}` : " (max)"}
                  </Text>
                </Text>
                {opt.cost && (
                  <View style={{ marginTop: 4 }}>
                    <CostRow cost={opt.cost} available={village} />
                    <Text style={{ color: colors.textDim, fontSize: 11, marginTop: 2 }}>
                      ⏱ {formatDuration((opt.timeSec ?? 0) * 1000)}
                    </Text>
                  </View>
                )}
                {reason && <DisabledReason reason={reason} />}
              </View>
              <Button
                title="Queue"
                disabled={disabled}
                loading={queueBuild.isPending}
                onPress={() => queueBuild.mutate(opt.type)}
              />
            </Row>
          </Card>
        );
      })}
    </ScrollView>
  );
}
