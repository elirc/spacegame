import { describe, expect, it } from "vitest";
import {
  LOYALTY_HIT_MAX,
  LOYALTY_HIT_MIN,
  POST_CAPTURE_LOYALTY,
  maxLivingNobles,
  resolveBattle,
} from "@warband/shared";
import { decideCapture, rollLoyaltyHit } from "../src/services/conquest";

describe("rollLoyaltyHit", () => {
  it("spans exactly 20–35 uniform (Doc 03 §3)", () => {
    expect(rollLoyaltyHit(0)).toBe(LOYALTY_HIT_MIN);
    expect(rollLoyaltyHit(0.999999)).toBe(LOYALTY_HIT_MAX);
    const seen = new Set<number>();
    for (let i = 0; i < 16; i++) seen.add(rollLoyaltyHit(i / 16));
    for (const hit of seen) {
      expect(hit).toBeGreaterThanOrEqual(LOYALTY_HIT_MIN);
      expect(hit).toBeLessThanOrEqual(LOYALTY_HIT_MAX);
    }
    expect(seen.size).toBe(16); // all 16 values in the range are reachable
  });
});

describe("decideCapture — Doc 03 §4 rules", () => {
  it("winning noble hit reduces loyalty; no capture above 0", () => {
    const d = decideCapture({
      attackerWon: true, survivingNobles: 1, targetIsOwnVillage: false,
      currentLoyalty: 100, loyaltyHit: 28,
    });
    expect(d).toEqual({ loyaltyHit: 28, loyaltyAfter: 72, captured: false, newLoyalty: 72 });
  });

  it("loyalty ≤ 0 on a winning noble hit → capture, loyalty resets to 25", () => {
    const d = decideCapture({
      attackerWon: true, survivingNobles: 1, targetIsOwnVillage: false,
      currentLoyalty: 18, loyaltyHit: 27,
    });
    expect(d.captured).toBe(true);
    expect(d.newLoyalty).toBe(POST_CAPTURE_LOYALTY);
  });

  it("loyalty exactly 0 counts as captured (≤ 0)", () => {
    const d = decideCapture({
      attackerWon: true, survivingNobles: 1, targetIsOwnVillage: false,
      currentLoyalty: 20, loyaltyHit: 20,
    });
    expect(d.captured).toBe(true);
  });

  it("lost battle: no loyalty hit even if nobles were sent", () => {
    const d = decideCapture({
      attackerWon: false, survivingNobles: 1, targetIsOwnVillage: false,
      currentLoyalty: 10, loyaltyHit: 35,
    });
    expect(d.captured).toBe(false);
    expect(d.newLoyalty).toBe(10);
    expect(d.loyaltyHit).toBe(0);
  });

  it("won battle but noble died: no loyalty hit", () => {
    const d = decideCapture({
      attackerWon: true, survivingNobles: 0, targetIsOwnVillage: false,
      currentLoyalty: 10, loyaltyHit: 35,
    });
    expect(d.captured).toBe(false);
    expect(d.newLoyalty).toBe(10);
  });

  it("attacking your own village never drops loyalty", () => {
    const d = decideCapture({
      attackerWon: true, survivingNobles: 3, targetIsOwnVillage: true,
      currentLoyalty: 50, loyaltyHit: 35,
    });
    expect(d.captured).toBe(false);
    expect(d.newLoyalty).toBe(50);
  });
});

// ── Doc 03 §5 edge-case table ────────────────────────────────────────────────

describe("Doc 03 §5 edge cases", () => {
  it("row 1: two trains land same second on loyalty-10 village — first past 0 wins, second hits a fresh 25-loyalty village", () => {
    // deterministic ordering is (arrivesAt, createdAt) — Doc 01 §10.5; the
    // worker resolves due commands serially, so model that here:
    const first = decideCapture({
      attackerWon: true, survivingNobles: 1, targetIsOwnVillage: false,
      currentLoyalty: 10, loyaltyHit: 20,
    });
    expect(first.captured).toBe(true);
    expect(first.newLoyalty).toBe(25);
    // second train now attacks the NEW owner's village at loyalty 25
    const second = decideCapture({
      attackerWon: true, survivingNobles: 1, targetIsOwnVillage: false,
      currentLoyalty: first.newLoyalty, loyaltyHit: 20,
    });
    expect(second.captured).toBe(false); // 25 − 20 = 5 → survives the snipe window
    const secondBig = decideCapture({
      attackerWon: true, survivingNobles: 1, targetIsOwnVillage: false,
      currentLoyalty: first.newLoyalty, loyaltyHit: 35,
    });
    expect(secondBig.captured).toBe(true); // counter-snipe is real gameplay
  });

  it("row 2: noble vs own alliance member is allowed (server-side no special casing — confirmation is UI-only)", () => {
    // decideCapture only special-cases the attacker's OWN village
    const d = decideCapture({
      attackerWon: true, survivingNobles: 1, targetIsOwnVillage: false,
      currentLoyalty: 100, loyaltyHit: 30,
    });
    expect(d.loyaltyHit).toBe(30);
  });

  it("row 5: attacker captures with 0 other survivors — lone noble governs", () => {
    // Undefended target: noble survives alone, captures, and is consumed
    const battle = resolveBattle({ NOBLE: 1 }, {}, 0, 0);
    expect(battle.attackerWon).toBe(true);
    expect(battle.attackerSurvivors.NOBLE).toBe(1);
    const d = decideCapture({
      attackerWon: true, survivingNobles: 1, targetIsOwnVillage: false,
      currentLoyalty: 15, loyaltyHit: 20,
    });
    expect(d.captured).toBe(true);
    // worker consumes the noble: garrison after capture = 0 units — valid state
  });

  it("row 6: loyalty hit works on a 0-defender barbarian village", () => {
    const battle = resolveBattle({ AXE: 50, NOBLE: 1 }, {}, 0, -0.15);
    expect(battle.attackerWon).toBe(true);
    const d = decideCapture({
      attackerWon: true,
      survivingNobles: battle.attackerSurvivors.NOBLE ?? 0,
      targetIsOwnVillage: false,
      currentLoyalty: 100,
      loyaltyHit: 25,
    });
    expect(d.loyaltyAfter).toBe(75); // intended first-conquest path
  });

  it("noble cap: maxLivingNobles equals coins minted (Doc 03 §2.3)", () => {
    expect(maxLivingNobles(0)).toBe(0);
    expect(maxLivingNobles(4)).toBe(4);
  });
});
