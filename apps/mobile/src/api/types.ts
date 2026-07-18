import type { BuildingType, UnitType } from "@warband/shared";

export interface QueueItem {
  id: string;
  buildingType?: string;
  unitType?: string;
  count?: number;
  targetLevel?: number;
  startsAt: string;
  completesAt: string;
}

export interface VillageUnitRow {
  id: string;
  unitType: string;
  count: number;
  supportFromVillageId: string | null;
  supportFromVillage?: { id: string; name: string; playerId: string | null } | null;
}

export interface CommandRow {
  id: string;
  kind: string;
  arrivesAt: string;
  units?: Array<{ unitType: string; count: number }>;
  targetVillage?: { id: string; name: string; x: number; y: number };
  originVillage?: {
    id: string;
    name: string;
    x: number;
    y: number;
    player?: { name: string } | null;
  };
}

export interface VillageView {
  id: string;
  worldId: string;
  playerId: string | null;
  name: string;
  x: number;
  y: number;
  points: number;
  loyalty: number;
  wood: number;
  clay: number;
  iron: number;
  resourcesUpdatedAt: string;
  worldSpeed: number;
  buildings: Record<BuildingType, number>;
  capacity: number;
  popUsed: number;
  popCap: number;
  rates: { wood: number; clay: number; iron: number };
  buildQueue: QueueItem[];
  trainQueue: QueueItem[];
  units: VillageUnitRow[];
  commandsOut: CommandRow[];
  commandsIn: CommandRow[];
  returning: CommandRow[];
}

export interface BuildOption {
  type: BuildingType;
  currentLevel: number;
  targetLevel: number | null;
  maxLevel: number;
  cost: { wood: number; clay: number; iron: number } | null;
  timeSec: number | null;
  requires: Partial<Record<BuildingType, number>>;
  requirementsMet: boolean;
}

export interface MapVillage {
  id: string;
  name: string;
  x: number;
  y: number;
  points: number;
  ownerId: string | null;
  ownerName: string | null;
  allianceTag: string | null;
  relation: "self" | "alliance" | "enemy" | "barbarian";
}

export interface Me {
  id: string;
  name: string;
  points: number;
  role: string;
  alliance: { id: string; tag: string; name: string } | null;
  world: { id: string; name: string; speed: number; size: number };
  villages: Array<{ id: string; name: string; x: number; y: number; points: number }>;
  coinsMinted: number;
  livingNobles: number;
  rimmedCount: number;
  protectionUntil: string;
  isProtected: boolean;
  shareIncomingAttacks: boolean;
  tutorial: { step: number; steps: Array<{ step: number; title: string; reward: string }> };
}

export interface ReportRow {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  read: boolean;
  createdAt: string;
}

export interface RankingRow {
  rank: number;
  id: string;
  name: string;
  points: number;
  allianceTag?: string | null;
  tag?: string;
  members?: number;
  villages?: number;
}

export type SendCommandInput = {
  originVillageId: string;
  targetVillageId: string;
  kind: "ATTACK" | "SUPPORT" | "SCOUT";
  units: Partial<Record<UnitType, number>>;
};
