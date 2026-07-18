import { Expo, type ExpoPushMessage } from "expo-server-sdk";
import { prisma } from "./prisma";

const expo = new Expo();

/**
 * Fire-and-forget Expo push to a player (via their user's push token).
 * Failures are logged, never thrown — pushes are best-effort.
 */
export async function pushToPlayer(
  playerId: string,
  title: string,
  body: string,
  data: Record<string, unknown> = {},
) {
  try {
    const player = await prisma.player.findUnique({
      where: { id: playerId },
      include: { user: { select: { expoPushToken: true } } },
    });
    const token = player?.user.expoPushToken;
    if (!token || !Expo.isExpoPushToken(token)) return;
    const message: ExpoPushMessage = {
      to: token,
      sound: "default",
      title,
      body,
      data,
      priority: "high",
    };
    await expo.sendPushNotificationsAsync([message]);
  } catch (err) {
    console.error("push failed", err);
  }
}
