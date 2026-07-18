import { useState } from "react";
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  useAlliance,
  useAllianceDirectory,
  useAllianceMessages,
  useAnswerInvite,
  useCreateAlliance,
  useMe,
  useMyInvites,
  useSendAllianceMessage,
  useSendWorldMessage,
  useWarRoom,
  useWorldChat,
} from "../../src/api/hooks";
import { api } from "../../src/api/client";
import { Countdown, useNow } from "../../src/components/Countdown";
import { Button, Card, EmptyState, Heading, Row } from "../../src/components/ui";
import { colors, spacing } from "../../src/theme";

type Tab = "chat" | "war" | "members";

export default function AllianceScreen() {
  const { data: me, refetch: refetchMe } = useMe();
  const allianceId = me?.alliance?.id ?? null;
  const [scope, setScope] = useState<"tribe" | "world">("tribe");

  if (!me) return null;
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", paddingHorizontal: spacing.md, paddingTop: spacing.md, gap: spacing.sm }}>
        {(["tribe", "world"] as const).map((s) => (
          <Pressable
            key={s}
            onPress={() => setScope(s)}
            style={{
              flex: 1,
              backgroundColor: scope === s ? colors.cardAlt : "transparent",
              borderRadius: 8,
              paddingVertical: 6,
              alignItems: "center",
              borderWidth: 1,
              borderColor: scope === s ? colors.blue : colors.border,
            }}
          >
            <Text style={{ color: colors.text, fontWeight: "600" }}>
              {s === "tribe" ? "🛡️ Tribe" : "🌍 World chat"}
            </Text>
          </Pressable>
        ))}
      </View>
      {scope === "world" ? (
        <WorldChatTab />
      ) : allianceId ? (
        <MemberView allianceId={allianceId} />
      ) : (
        <DirectoryView onJoined={() => void refetchMe()} />
      )}
    </View>
  );
}

function WorldChatTab() {
  const { data, fetchNextPage, hasNextPage } = useWorldChat();
  const send = useSendWorldMessage();
  const [text, setText] = useState("");
  const messages = data?.pages.flatMap((p) => p.messages) ?? [];

  return (
    <View style={{ flex: 1, padding: spacing.md }}>
      <FlatList
        inverted
        data={messages}
        keyExtractor={(m) => m.id}
        onEndReached={() => hasNextPage && void fetchNextPage()}
        ListEmptyComponent={
          <EmptyState title="A quiet world" body="Say hello to every player on this world." />
        }
        renderItem={({ item }) => (
          <View style={{ marginBottom: spacing.sm }}>
            <Text style={{ color: colors.green, fontSize: 12, fontWeight: "700" }}>
              {item.player.name}{" "}
              <Text style={{ color: colors.textDim, fontWeight: "400" }}>
                {new Date(item.createdAt).toLocaleTimeString()}
              </Text>
            </Text>
            <Text style={{ color: colors.text }}>{item.body}</Text>
          </View>
        )}
      />
      <Row style={{ gap: spacing.sm, marginTop: spacing.sm }}>
        <TextInput
          style={{ backgroundColor: colors.card, color: colors.text, borderRadius: 8, padding: 10, flex: 1 }}
          placeholder="Message the whole world…"
          placeholderTextColor={colors.textDim}
          value={text}
          onChangeText={setText}
          maxLength={500}
        />
        <Button
          title="Send"
          disabled={!text.trim()}
          loading={send.isPending}
          onPress={() => send.mutate(text.trim(), { onSuccess: () => setText("") })}
        />
      </Row>
    </View>
  );
}

function DirectoryView({ onJoined }: { onJoined: () => void }) {
  const { data } = useAllianceDirectory();
  const { data: invites } = useMyInvites();
  const answerInvite = useAnswerInvite();
  const createAlliance = useCreateAlliance();
  const [tag, setTag] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState<string | null>(null);

  const apply = async (id: string) => {
    setApplying(id);
    setError(null);
    try {
      await api(`/alliances/${id}/applications`, { method: "POST", body: {} });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setApplying(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }}>
      {(invites?.invites.length ?? 0) > 0 && (
        <Card style={{ borderColor: colors.blue }}>
          <Heading>📨 Invites</Heading>
          {invites!.invites.map((inv) => (
            <Row key={inv.id} style={{ marginBottom: spacing.sm }}>
              <Text style={{ color: colors.text }}>
                [{inv.alliance.tag}] {inv.alliance.name}
              </Text>
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <Button
                  title="Join"
                  onPress={() =>
                    answerInvite.mutate({ id: inv.id, accept: true }, { onSuccess: onJoined })
                  }
                />
                <Button title="✕" danger onPress={() => answerInvite.mutate({ id: inv.id, accept: false })} />
              </View>
            </Row>
          ))}
        </Card>
      )}

      <Card>
        <Heading>Found an alliance</Heading>
        <Row style={{ gap: spacing.sm, marginBottom: spacing.sm }}>
          <TextInput
            style={{ backgroundColor: colors.cardAlt, color: colors.text, borderRadius: 6, padding: 8, width: 80 }}
            placeholder="TAG"
            placeholderTextColor={colors.textDim}
            autoCapitalize="characters"
            maxLength={5}
            value={tag}
            onChangeText={setTag}
          />
          <TextInput
            style={{ backgroundColor: colors.cardAlt, color: colors.text, borderRadius: 6, padding: 8, flex: 1 }}
            placeholder="Alliance name"
            placeholderTextColor={colors.textDim}
            maxLength={30}
            value={name}
            onChangeText={setName}
          />
        </Row>
        {error ? <Text style={{ color: colors.red, marginBottom: spacing.sm }}>{error}</Text> : null}
        <Button
          title="Create"
          disabled={tag.length < 2 || name.length < 3}
          loading={createAlliance.isPending}
          onPress={() =>
            createAlliance.mutate(
              { tag, name },
              { onSuccess: onJoined, onError: (e) => setError(e instanceof Error ? e.message : "Failed") },
            )
          }
        />
      </Card>

      <Heading>Alliances of this world</Heading>
      {(data?.alliances ?? []).map((a) => (
        <Card key={a.id}>
          <Row>
            <View>
              <Text style={{ color: colors.text, fontWeight: "700" }}>
                [{a.tag}] {a.name}
              </Text>
              <Text style={{ color: colors.textDim, fontSize: 12 }}>
                {a.members} members · {a.points} points
              </Text>
            </View>
            <Button title="Apply" loading={applying === a.id} onPress={() => void apply(a.id)} />
          </Row>
        </Card>
      ))}
      {(data?.alliances.length ?? 0) === 0 && (
        <EmptyState title="No alliances yet" body="Be the first — create one above." />
      )}
    </ScrollView>
  );
}

function MemberView({ allianceId }: { allianceId: string }) {
  const [tab, setTab] = useState<Tab>("chat");
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", padding: spacing.md, gap: spacing.sm }}>
        {(["chat", "war", "members"] as Tab[]).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={{
              flex: 1,
              backgroundColor: tab === t ? colors.blue : colors.card,
              borderRadius: 8,
              paddingVertical: 8,
              alignItems: "center",
            }}
          >
            <Text style={{ color: colors.text, fontWeight: "600" }}>
              {t === "chat" ? "💬 Chat" : t === "war" ? "⚔️ War room" : "👥 Members"}
            </Text>
          </Pressable>
        ))}
      </View>
      {tab === "chat" && <ChatTab allianceId={allianceId} />}
      {tab === "war" && <WarRoomTab allianceId={allianceId} />}
      {tab === "members" && <MembersTab allianceId={allianceId} />}
    </View>
  );
}

function ChatTab({ allianceId }: { allianceId: string }) {
  const { data, fetchNextPage, hasNextPage } = useAllianceMessages(allianceId);
  const send = useSendAllianceMessage(allianceId);
  const [text, setText] = useState("");
  const messages = data?.pages.flatMap((p) => p.messages) ?? [];

  return (
    <View style={{ flex: 1, padding: spacing.md }}>
      <FlatList
        inverted
        data={messages}
        keyExtractor={(m) => m.id}
        onEndReached={() => hasNextPage && void fetchNextPage()}
        ListEmptyComponent={<EmptyState title="Quiet in here" body="Say hello to your tribe." />}
        renderItem={({ item }) => (
          <View style={{ marginBottom: spacing.sm }}>
            <Text style={{ color: colors.blue, fontSize: 12, fontWeight: "700" }}>
              {item.player.name}{" "}
              <Text style={{ color: colors.textDim, fontWeight: "400" }}>
                {new Date(item.createdAt).toLocaleTimeString()}
              </Text>
            </Text>
            <Text style={{ color: colors.text }}>{item.body}</Text>
          </View>
        )}
      />
      <Row style={{ gap: spacing.sm, marginTop: spacing.sm }}>
        <TextInput
          style={{ backgroundColor: colors.card, color: colors.text, borderRadius: 8, padding: 10, flex: 1 }}
          placeholder="Message (@name to mention)"
          placeholderTextColor={colors.textDim}
          value={text}
          onChangeText={setText}
          maxLength={500}
        />
        <Button
          title="Send"
          disabled={!text.trim()}
          loading={send.isPending}
          onPress={() => send.mutate(text.trim(), { onSuccess: () => setText("") })}
        />
      </Row>
    </View>
  );
}

function WarRoomTab({ allianceId }: { allianceId: string }) {
  const { data } = useWarRoom(allianceId);
  const now = useNow();
  const incoming = data?.incoming ?? [];
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }}>
      {incoming.length === 0 && (
        <EmptyState
          title="No shared incoming attacks"
          body="Members who enable 'Share incoming attacks' (Profile tab) appear here when under fire."
        />
      )}
      {incoming.map((c) => {
        const soon = new Date(c.arrivesAt).getTime() - now < 10 * 60_000; // red pulse if <10 min
        return (
          <Card key={c.commandId} style={soon ? { borderColor: colors.red } : undefined}>
            <Row>
              <View style={{ flex: 1 }}>
                <Text style={{ color: soon ? colors.red : colors.text, fontWeight: "700" }}>
                  ⚔️ {c.target.name} ({c.target.x}|{c.target.y})
                </Text>
                <Text style={{ color: colors.textDim, fontSize: 12 }}>
                  {c.target.owner} ← attacked by {c.attackerName}
                </Text>
              </View>
              <Countdown to={c.arrivesAt} />
            </Row>
          </Card>
        );
      })}
    </ScrollView>
  );
}

function MembersTab({ allianceId }: { allianceId: string }) {
  const { data } = useAlliance(allianceId);
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }}>
      {(data?.members ?? []).map((m) => (
        <Card key={m.id}>
          <Row>
            <View>
              <Text style={{ color: colors.text, fontWeight: "600" }}>
                {m.role === "LEADER" ? "👑 " : m.role === "OFFICER" ? "⭐ " : ""}
                {m.name}
              </Text>
              <Text style={{ color: colors.textDim, fontSize: 12 }}>
                {m.points} points · {m.villages} village{m.villages === 1 ? "" : "s"}
              </Text>
            </View>
          </Row>
        </Card>
      ))}
    </ScrollView>
  );
}
