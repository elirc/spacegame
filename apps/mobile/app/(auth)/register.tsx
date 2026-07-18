import { useState } from "react";
import { Link, router, Stack } from "expo-router";
import { Text, TextInput, View } from "react-native";
import { api } from "../../src/api/client";
import { useSession } from "../../src/stores/session";
import { Button, Card } from "../../src/components/ui";
import { colors, spacing } from "../../src/theme";

const inputStyle = {
  backgroundColor: colors.cardAlt,
  color: colors.text,
  borderRadius: 8,
  padding: 12,
  marginBottom: spacing.md,
};

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const setTokens = useSession((s) => s.setTokens);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api<{
        accessToken: string;
        refreshToken: string;
        player: { id: string };
      }>("/auth/register", { method: "POST", body: { email, password, playerName } });
      await setTokens(res.accessToken, res.refreshToken, res.player.id);
      router.replace("/(game)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, justifyContent: "center", padding: spacing.xl }}>
      <Stack.Screen options={{ title: "Register" }} />
      <Text style={{ color: colors.text, fontSize: 32, fontWeight: "800", textAlign: "center", marginBottom: spacing.xl }}>
        ⚔️ Warband
      </Text>
      <Card>
        <TextInput
          style={inputStyle}
          placeholder="Commander name"
          placeholderTextColor={colors.textDim}
          autoCapitalize="none"
          value={playerName}
          onChangeText={setPlayerName}
        />
        <TextInput
          style={inputStyle}
          placeholder="Email"
          placeholderTextColor={colors.textDim}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={inputStyle}
          placeholder="Password (8+ characters)"
          placeholderTextColor={colors.textDim}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
        {error ? <Text style={{ color: colors.red, marginBottom: spacing.md }}>{error}</Text> : null}
        <Button
          title="Found your village"
          onPress={submit}
          loading={busy}
          disabled={!email || password.length < 8 || playerName.length < 3}
        />
      </Card>
      <Link href="/(auth)/login" style={{ color: colors.blue, textAlign: "center", marginTop: spacing.md }}>
        Already have an account? Log in
      </Link>
    </View>
  );
}
