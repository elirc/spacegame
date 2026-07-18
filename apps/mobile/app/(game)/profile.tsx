import { useState } from "react";
import { Alert, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { router } from "expo-router";
import { COIN_COST } from "@warband/shared";
import { useMe, useMintCoin, useRankings, useShareAttacks, useVillage } from "../../src/api/hooks";
import { api } from "../../src/api/client";
import { useSession } from "../../src/stores/session";
import { useGame } from "../../src/stores/game";
import { Countdown } from "../../src/components/Countdown";
import { Button, Card, Heading, Row } from "../../src/components/ui";
import { colors, spacing } from "../../src/theme";

export default function ProfileScreen() {
  const { data: me } = useMe();
  const { activeVillageId } = useGame();
  const { data: village } = useVillage(activeVillageId);
  const [rankTab, setRankTab] = useState<"players" | "alliances">("players");
  const { data: rankings, fetchNextPage, hasNextPage } = useRankings(rankTab);
  const shareAttacks = useShareAttacks();
  const mintCoin = useMintCoin(activeVillageId);
  const logout = useSession((s) => s.logout);

  if (!me) return null;
  const rows = rankings?.pages.flatMap((p) => p.rankings) ?? [];
  const hasAcademy = (village?.buildings.ACADEMY ?? 0) >= 1;

  const confirmDelete = () =>
    Alert.alert(
      "Delete account?",
      "This is permanent. Your villages become barbarian villages and your account is closed.",
      [
        { text: "Keep playing", style: "cancel" },
        {
          text: "Delete forever",
          style: "destructive",
          onPress: async () => {
            try {
              await api("/account", { method: "DELETE" });
              await logout();
              router.replace("/(auth)/login");
            } catch (err) {
              // do NOT pretend it worked — the account still exists
              Alert.alert(
                "Deletion failed",
                err instanceof Error ? err.message : "Please try again later.",
              );
            }
          },
        },
      ],
    );

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }}>
      <Card>
        <Heading>👤 {me.name}</Heading>
        <Text style={{ color: colors.textDim }}>
          {me.points} points · {me.villages.length} village{me.villages.length === 1 ? "" : "s"}
          {me.alliance ? ` · [${me.alliance.tag}]` : ""}
        </Text>
        {me.isProtected && (
          <Row style={{ marginTop: spacing.sm }}>
            <Text style={{ color: colors.green }}>🛡️ Beginner protection</Text>
            <Countdown to={me.protectionUntil} />
          </Row>
        )}
      </Card>

      <Card>
        <Heading>👑 Conquest</Heading>
        <Row style={{ marginBottom: 4 }}>
          <Text style={{ color: colors.textDim }}>Gold coins minted</Text>
          <Text style={{ color: colors.text }}>{me.coinsMinted}</Text>
        </Row>
        <Row style={{ marginBottom: spacing.sm }}>
          <Text style={{ color: colors.textDim }}>Living nobles</Text>
          <Text style={{ color: colors.text }}>
            {me.livingNobles}/{me.coinsMinted}
          </Text>
        </Row>
        <Button
          title={`Mint coin (🪵${COIN_COST.wood} 🧱${COIN_COST.clay} ⛏️${COIN_COST.iron})`}
          disabled={!hasAcademy}
          loading={mintCoin.isPending}
          onPress={() => mintCoin.mutate()}
        />
        {!hasAcademy && (
          <Text style={{ color: colors.textDim, fontSize: 11, marginTop: 4 }}>
            Requires an Academy (HQ 20 + Barracks 15) in the active village
          </Text>
        )}
      </Card>

      <Card>
        <Row>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: "600" }}>Share incoming attacks</Text>
            <Text style={{ color: colors.textDim, fontSize: 11 }}>
              Attacks on you appear in your alliance war room
            </Text>
          </View>
          <Switch
            value={me.shareIncomingAttacks}
            onValueChange={(v) => shareAttacks.mutate(v)}
            trackColor={{ true: colors.blue, false: colors.border }}
          />
        </Row>
      </Card>

      <Card>
        <Heading>🏆 Rankings</Heading>
        <View style={{ flexDirection: "row", gap: spacing.sm, marginBottom: spacing.sm }}>
          {(["players", "alliances"] as const).map((t) => (
            <Pressable
              key={t}
              onPress={() => setRankTab(t)}
              style={{
                flex: 1,
                backgroundColor: rankTab === t ? colors.blue : colors.cardAlt,
                borderRadius: 8,
                paddingVertical: 6,
                alignItems: "center",
              }}
            >
              <Text style={{ color: colors.text }}>{t === "players" ? "Players" : "Alliances"}</Text>
            </Pressable>
          ))}
        </View>
        {rows.map((r) => (
          <Row key={r.id} style={{ marginBottom: 4 }}>
            <Text style={{ color: r.name === me.name ? colors.blue : colors.text, flex: 1 }}>
              {r.rank}. {rankTab === "alliances" ? `[${r.tag}] ` : ""}
              {r.name}
              {r.allianceTag ? ` [${r.allianceTag}]` : ""}
            </Text>
            <Text style={{ color: colors.textDim, fontVariant: ["tabular-nums"] }}>{r.points}</Text>
          </Row>
        ))}
        {hasNextPage && <Button title="More" onPress={() => void fetchNextPage()} />}
      </Card>

      <Button
        title="Log out"
        onPress={async () => {
          await logout();
          router.replace("/(auth)/login");
        }}
      />
      <View style={{ marginTop: spacing.md }}>
        <Button title="Delete account" danger onPress={confirmDelete} />
      </View>
    </ScrollView>
  );
}
