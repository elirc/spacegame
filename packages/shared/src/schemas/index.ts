import { z } from "zod";
import { BUILDING_TYPES, COMMAND_KINDS, UNIT_TYPES } from "../types";

// ── Auth ─────────────────────────────────────────────────────────────────────

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  playerName: z.string().min(3).max(20).regex(/^[a-zA-Z0-9_ ]+$/),
});
export type RegisterBody = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginBody = z.infer<typeof loginSchema>;

export const refreshSchema = z.object({ refreshToken: z.string().min(1) });
export type RefreshBody = z.infer<typeof refreshSchema>;

export const pushTokenSchema = z.object({ expoPushToken: z.string().min(1) });

// ── Village / economy ────────────────────────────────────────────────────────

export const buildingTypeSchema = z.enum(BUILDING_TYPES);
export const unitTypeSchema = z.enum(UNIT_TYPES);
export const commandKindSchema = z.enum(COMMAND_KINDS);

export const buildSchema = z.object({ type: buildingTypeSchema });
export type BuildBody = z.infer<typeof buildSchema>;

export const trainSchema = z.object({
  unitType: unitTypeSchema,
  count: z.number().int().min(1).max(10000),
});
export type TrainBody = z.infer<typeof trainSchema>;

export const renameVillageSchema = z.object({ name: z.string().min(2).max(30) });

// ── Commands ─────────────────────────────────────────────────────────────────

export const unitCountsSchema = z
  .record(unitTypeSchema, z.number().int().min(0).max(1_000_000))
  .refine((u) => Object.values(u).some((c) => (c ?? 0) > 0), {
    message: "At least one unit required",
  });

export const sendCommandSchema = z.object({
  originVillageId: z.string().uuid(),
  targetVillageId: z.string().uuid(),
  kind: z.enum(["ATTACK", "SUPPORT", "SCOUT"]),
  units: unitCountsSchema,
});
export type SendCommandBody = z.infer<typeof sendCommandSchema>;

export const recallSupportSchema = z.object({
  villageId: z.string().uuid(), // village the support currently sits in
  originVillageId: z.string().uuid(), // your village that sent it
  units: unitCountsSchema.optional(), // omitted = withdraw all
});

// ── Map / reports / rankings ─────────────────────────────────────────────────

export const mapQuerySchema = z.object({
  x: z.coerce.number().int().min(0),
  y: z.coerce.number().int().min(0),
  radius: z.coerce.number().int().min(1).max(15).default(8),
});

export const cursorQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const rankingsQuerySchema = z.object({
  type: z.enum(["players", "alliances"]).default("players"),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

// ── Alliances (Doc 02) ───────────────────────────────────────────────────────

export const createAllianceSchema = z.object({
  tag: z.string().min(2).max(5).regex(/^[a-zA-Z0-9]+$/),
  name: z.string().min(3).max(30),
});

export const updateAllianceSchema = z.object({
  name: z.string().min(3).max(30).optional(),
  description: z.string().max(1000).optional(),
});

export const inviteSchema = z.object({ playerName: z.string().min(3).max(20) });

export const memberRoleSchema = z.object({ role: z.enum(["LEADER", "OFFICER", "MEMBER"]) });

export const allianceMessageSchema = z.object({ body: z.string().min(1).max(500) });

export const shareAttacksSchema = z.object({ shareIncomingAttacks: z.boolean() });

// ── Admin (Doc 05 §4) ────────────────────────────────────────────────────────

export const adminBanSchema = z.object({ playerId: z.string().uuid(), reason: z.string().max(500) });
export const adminRenameSchema = z.object({
  kind: z.enum(["village", "player", "alliance"]),
  id: z.string().uuid(),
  name: z.string().min(2).max(30),
});
export const adminResourceAdjustSchema = z.object({
  villageId: z.string().uuid(),
  wood: z.number(),
  clay: z.number(),
  iron: z.number(),
  reason: z.string().max(500),
});
export const adminBroadcastSchema = z.object({ title: z.string().max(100), body: z.string().max(2000) });
