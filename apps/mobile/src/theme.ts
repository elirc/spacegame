// Doc 04 §6 — dark theme, specified palette
export const colors = {
  bg: "#0F172A", // slate background
  card: "#1E293B",
  cardAlt: "#273449",
  border: "#334155",
  text: "#E2E8F0",
  textDim: "#94A3B8",
  wood: "#B45309",
  clay: "#C2410C",
  iron: "#64748B",
  green: "#16A34A", // alliance
  red: "#DC2626", // hostile
  blue: "#2563EB", // self / brand
  amber: "#D97706", // warehouse ≥90% warning
  parchment: "#292524", // report cards, parchment-tinted
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

export const RESOURCE_EMOJI = { wood: "🪵", clay: "🧱", iron: "⛏️" } as const;

export const UNIT_EMOJI: Record<string, string> = {
  SPEAR: "🗡️",
  SWORD: "⚔️",
  AXE: "🪓",
  SCOUT: "🕵️",
  LIGHT_CAV: "🐴",
  NOBLE: "👑",
};

export const BUILDING_EMOJI: Record<string, string> = {
  HQ: "🏛️",
  TIMBER: "🌲",
  CLAY: "🧱",
  IRON: "⛏️",
  FARM: "🌾",
  WAREHOUSE: "🏚️",
  BARRACKS: "🛡️",
  WALL: "🧿",
  ACADEMY: "🎓",
  MARKET: "⚖️",
};

export const BUILDING_NAMES: Record<string, string> = {
  HQ: "Headquarters",
  TIMBER: "Timber Camp",
  CLAY: "Clay Pit",
  IRON: "Iron Mine",
  FARM: "Farm",
  WAREHOUSE: "Warehouse",
  BARRACKS: "Barracks",
  WALL: "Wall",
  ACADEMY: "Academy",
  MARKET: "Market",
};

export const UNIT_NAMES: Record<string, string> = {
  SPEAR: "Spearman",
  SWORD: "Swordsman",
  AXE: "Axeman",
  SCOUT: "Scout",
  LIGHT_CAV: "Light Cavalry",
  NOBLE: "Nobleman",
};
