import type { PropsWithChildren } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { colors, RESOURCE_EMOJI, spacing } from "../theme";

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.border,
          padding: spacing.md,
          marginBottom: spacing.md,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Heading({ children }: PropsWithChildren) {
  return (
    <Text style={{ color: colors.text, fontSize: 16, fontWeight: "700", marginBottom: spacing.sm }}>
      {children}
    </Text>
  );
}

export function Button({
  title,
  onPress,
  disabled,
  danger,
  loading,
  subtitle,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
  loading?: boolean;
  subtitle?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => ({
        backgroundColor: disabled ? colors.cardAlt : danger ? colors.red : colors.blue,
        opacity: pressed ? 0.8 : 1,
        borderRadius: 8,
        paddingVertical: 10,
        paddingHorizontal: spacing.lg,
        alignItems: "center",
      })}
    >
      {loading ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <>
          <Text style={{ color: disabled ? colors.textDim : "#fff", fontWeight: "600" }}>{title}</Text>
          {subtitle ? <Text style={{ color: colors.textDim, fontSize: 11 }}>{subtitle}</Text> : null}
        </>
      )}
    </Pressable>
  );
}

/** Disabled CTAs must say WHY (Doc 04 §3.1). */
export function DisabledReason({ reason }: { reason: string }) {
  return <Text style={{ color: colors.textDim, fontSize: 11, marginTop: 4 }}>{reason}</Text>;
}

export function CostRow({
  cost,
  available,
}: {
  cost: { wood: number; clay: number; iron: number };
  available?: { wood: number; clay: number; iron: number };
}) {
  const cell = (key: "wood" | "clay" | "iron") => {
    const short = available !== undefined && available[key] < cost[key];
    return (
      <Text
        key={key}
        style={{ color: short ? colors.red : colors.textDim, fontSize: 12, marginRight: spacing.md }}
      >
        {RESOURCE_EMOJI[key]} {cost[key]}
      </Text>
    );
  };
  return <View style={{ flexDirection: "row" }}>{(["wood", "clay", "iron"] as const).map(cell)}</View>;
}

export function EmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <View style={{ alignItems: "center", padding: spacing.xl * 2 }}>
      <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600", marginBottom: spacing.sm }}>
        {title}
      </Text>
      {body ? <Text style={{ color: colors.textDim, textAlign: "center" }}>{body}</Text> : null}
    </View>
  );
}

export function Row({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, style]}>
      {children}
    </View>
  );
}
