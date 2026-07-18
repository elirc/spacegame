import type { Resources } from "../types";

// Doc 03 — Conquest & Nobles. All values from the doc.

/** Gold coin mint cost (Doc 03 §2.3) — instant, consumes resources. */
export const COIN_COST: Resources = { wood: 28000, clay: 30000, iron: 25000 };

/** Loyalty hit per winning noble attack: uniform 20–35 (Doc 03 §3). */
export const LOYALTY_HIT_MIN = 20;
export const LOYALTY_HIT_MAX = 35;

/** Loyalty after a village changes owner (Doc 03 §3). */
export const POST_CAPTURE_LOYALTY = 25;

/** Loyalty regeneration per hour at world speed 1 (Doc 03 §3). */
export const LOYALTY_REGEN_PER_HOUR = 1;

export const MAX_LOYALTY = 100;

/** maxLivingNobles = coinsMinted (Doc 03 §2.3) */
export const maxLivingNobles = (coinsMinted: number) => coinsMinted;
