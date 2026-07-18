import { describe, expect, it } from "vitest";
import { computeLoot, LUCK_RANGE, resolveBattle, wallFlatBonus, wallMultiplier } from "../src/combat";
import { UNITS } from "../src/config/units";

describe("resolveBattle (Doc 01 §2.5)", () => {
  it("r > 1: attacker wins, defender loses 100%, attacker loses (1/r)^1.5", () => {
    const res = resolveBattle({ AXE: 1000 }, { SPEAR: 100 }, 0, 0);
    expect(res.attackerWon).toBe(true);
    expect(res.ratio).toBeGreaterThan(1);
    expect(res.defenderSurvivors).toEqual({ SPEAR: 0 });
    expect(res.defenderLosses).toEqual({ SPEAR: 100 });
    const expectedLossFraction = Math.pow(1 / res.ratio, 1.5);
    expect(res.attackerLosses.AXE).toBe(Math.round(1000 * expectedLossFraction));
    expect((res.attackerLosses.AXE ?? 0) + (res.attackerSurvivors.AXE ?? 0)).toBe(1000);
  });

  it("r < 1: defender wins, attacker loses 100%, defender loses r^1.5", () => {
    const res = resolveBattle({ AXE: 50 }, { SWORD: 1000 }, 0, 0);
    expect(res.attackerWon).toBe(false);
    expect(res.ratio).toBeLessThan(1);
    expect(res.attackerSurvivors).toEqual({ AXE: 0 });
    const expectedDefLoss = Math.pow(res.ratio, 1.5);
    expect(res.defenderLosses.SWORD).toBe(Math.round(1000 * expectedDefLoss));
  });

  it("r exactly 1 counts as attacker win (r >= 1 branch), attacker loses 100%", () => {
    // Engineer r = 1: pure axe (infantry) attack vs spear defInf, no wall, no luck.
    // 1 axe = 40 atk. Defender: 40 def → 8 spears × 5? spear defInf=15... use custom:
    // 3 axes = 120 atk; 8 spears = 120 defInf. r = 1 exactly.
    const res = resolveBattle({ AXE: 3 }, { SPEAR: 8 }, 0, 0);
    expect(res.ratio).toBe(1);
    expect(res.attackerWon).toBe(true);
    expect(res.attackerLosses.AXE).toBe(3); // (1/1)^1.5 = 100% losses — pyrrhic
    expect(res.defenderLosses.SPEAR).toBe(8);
  });

  it("wall multiplies defense by 1+0.05×level and adds flat bonus", () => {
    const noWall = resolveBattle({ AXE: 100 }, { SPEAR: 50 }, 0, 0);
    const wall10 = resolveBattle({ AXE: 100 }, { SPEAR: 50 }, 10, 0);
    expect(wallMultiplier(10)).toBeCloseTo(1.5);
    expect(wall10.defPower).toBeCloseTo(noWall.defPower * 1.5 + wallFlatBonus(10));
    expect(wall10.ratio).toBeLessThan(noWall.ratio);
  });

  it("luck is clamped to ±15% and shifts attacker power", () => {
    const unlucky = resolveBattle({ AXE: 100 }, { SPEAR: 100 }, 0, -0.15);
    const lucky = resolveBattle({ AXE: 100 }, { SPEAR: 100 }, 0, 0.15);
    const outOfRange = resolveBattle({ AXE: 100 }, { SPEAR: 100 }, 0, 5);
    expect(lucky.atkPower).toBeCloseTo(100 * 40 * 1.15);
    expect(unlucky.atkPower).toBeCloseTo(100 * 40 * 0.85);
    expect(outOfRange.luck).toBe(LUCK_RANGE);
    expect(outOfRange.atkPower).toBeCloseTo(lucky.atkPower);
  });

  it("luck can flip a close battle", () => {
    // Pick counts where ±15% straddles r=1: 100 axes (4000 atk) vs defense ~4000
    const defenders = { SWORD: 78 }; // 78 × 50 defInf = 3900
    const unlucky = resolveBattle({ AXE: 100 }, defenders, 0, -0.15);
    const lucky = resolveBattle({ AXE: 100 }, defenders, 0, 0.15);
    expect(unlucky.attackerWon).toBe(false);
    expect(lucky.attackerWon).toBe(true);
  });

  it("defender power is weighted by attacker class mix", () => {
    // Pure cavalry attack → spears use defCav 45 (strong).
    const vsCav = resolveBattle({ LIGHT_CAV: 100 }, { SPEAR: 200 }, 0, 0);
    // Pure infantry attack → spears use defInf 15 (weak)
    const vsInf = resolveBattle({ AXE: 325 }, { SPEAR: 200 }, 0, 0); // 325×40=13000 = 100×130
    expect(vsCav.atkPower).toBeCloseTo(vsInf.atkPower);
    expect(vsCav.defPower).toBeCloseTo(200 * 45);
    expect(vsInf.defPower).toBeCloseTo(200 * 15);
  });

  it("mixed attacker classes interpolate defender weights", () => {
    // 50% inf / 50% cav attack power → spear def = (15+45)/2 = 30 each
    const res = resolveBattle({ AXE: 325, LIGHT_CAV: 100 }, { SPEAR: 100 }, 0, 0);
    expect(res.defPower).toBeCloseTo(100 * 30);
  });

  it("undefended village (0 def, no wall): attacker wins losslessly", () => {
    const res = resolveBattle({ LIGHT_CAV: 10 }, {}, 0, -0.15);
    expect(res.attackerWon).toBe(true);
    expect(res.attackerSurvivors).toEqual({ LIGHT_CAV: 10 });
    expect(res.attackerLosses).toEqual({});
  });

  it("empty village with a wall still defends with the flat bonus", () => {
    const res = resolveBattle({ SPEAR: 1 }, {}, 20, 0);
    expect(res.defPower).toBe(wallFlatBonus(20));
    expect(res.attackerWon).toBe(false); // 10 atk vs 400 flat def
  });

  it("no attackers: nothing happens", () => {
    const res = resolveBattle({}, { SPEAR: 10 }, 5, 0);
    expect(res.attackerWon).toBe(false);
    expect(res.defenderSurvivors).toEqual({ SPEAR: 10 });
  });

  it("losses + survivors always equal sent, per unit type", () => {
    const attackers = { SPEAR: 33, AXE: 77, LIGHT_CAV: 13, SCOUT: 5 };
    const res = resolveBattle(attackers, { SWORD: 60, SPEAR: 40 }, 7, 0.03);
    for (const [type, sent] of Object.entries(attackers)) {
      const t = type as keyof typeof attackers;
      expect((res.attackerLosses[t] ?? 0) + (res.attackerSurvivors[t] ?? 0)).toBe(sent);
    }
  });

  it("is deterministic for identical inputs", () => {
    const a = resolveBattle({ AXE: 500, LIGHT_CAV: 100 }, { SPEAR: 300, SWORD: 200 }, 12, 0.05);
    const b = resolveBattle({ AXE: 500, LIGHT_CAV: 100 }, { SPEAR: 300, SWORD: 200 }, 12, 0.05);
    expect(a).toEqual(b);
  });

  it("noble contributes infantry attack 30 and can survive a win", () => {
    expect(UNITS.NOBLE.attack).toBe(30);
    const res = resolveBattle({ AXE: 2000, NOBLE: 1 }, { SPEAR: 10 }, 0, 0);
    expect(res.attackerWon).toBe(true);
    expect(res.attackerSurvivors.NOBLE).toBe(1); // tiny loss fraction rounds to 0
  });
});

describe("computeLoot", () => {
  it("takes min(carry, available), split evenly", () => {
    expect(computeLoot(300, { wood: 1000, clay: 1000, iron: 1000 })).toEqual({
      wood: 100,
      clay: 100,
      iron: 100,
    });
  });

  it("caps at available resources", () => {
    expect(computeLoot(10000, { wood: 100, clay: 50, iron: 25 })).toEqual({
      wood: 100,
      clay: 50,
      iron: 25,
    });
  });

  it("redistributes when one resource runs short", () => {
    const loot = computeLoot(300, { wood: 20, clay: 1000, iron: 1000 });
    expect(loot.wood).toBe(20);
    expect(loot.wood + loot.clay + loot.iron).toBe(300);
  });

  it("zero carry or empty village loots nothing", () => {
    expect(computeLoot(0, { wood: 500, clay: 500, iron: 500 })).toEqual({ wood: 0, clay: 0, iron: 0 });
    expect(computeLoot(500, { wood: 0, clay: 0, iron: 0 })).toEqual({ wood: 0, clay: 0, iron: 0 });
  });
});
