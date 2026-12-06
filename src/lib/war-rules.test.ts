import { describe, expect, it } from "vitest";
import {
  availableActions,
  canVote,
  chestPerks,
  chronicleOpen,
  enemyEstimate,
  nextPerk,
  rankOf,
  reportFacts,
  resolveTurn,
  rng,
  underdogBonus,
  unityMorale,
  voteWinner,
  WAR_PROVINCES,
  type SideInput,
} from "./war-rules";

const stats = { army: 60, supplies: 60, morale: 60, intel: 20 };
const side = (key: "A" | "B", action: SideInput["action"], extra: Partial<SideInput> = {}): SideInput => ({
  key,
  stats: { ...stats },
  action,
  share: 0.65,
  voters: 10,
  members: 10,
  ...extra,
});

describe("war dice", () => {
  it("are deterministic for a seed", () => {
    const a = rng(42), b = rng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(rng(1)()).not.toEqual(rng(2)());
  });
  it("the same inputs give the same report", () => {
    const input = { seed: 7, front: 4, a: side("A", "ATTACK"), b: side("B", "ATTACK"), turn: 1, maxTurns: 12 };
    expect(resolveTurn(input)).toEqual(resolveTurn(input));
  });
});

describe("resolution", () => {
  it("defence beats an equal attack and holds ground", () => {
    let defWins = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const r = resolveTurn({ seed, front: 4, a: side("A", "ATTACK"), b: side("B", "DEFEND"), turn: 1, maxTurns: 12 });
      const battle = r.events.find((e) => e.type === "battle");
      expect(battle).toBeTruthy();
      if (battle?.type === "battle" && battle.winner === "B") {
        defWins++;
        expect(r.frontAfter).toBe(4); // a successful defence doesn't advance
      }
    }
    expect(defWins).toBeGreaterThan(150);
  });
  it("a winning attack moves the front toward the enemy", () => {
    const r = resolveTurn({ seed: 3, front: 4, a: side("A", "ATTACK", { stats: { ...stats, army: 100, morale: 100 } }), b: side("B", "RESUPPLY", { stats: { ...stats, army: 20 } }), turn: 1, maxTurns: 12 });
    expect(r.frontAfter).toBeGreaterThan(4);
  });
  it("a raid fails against a defending enemy", () => {
    const r = resolveTurn({ seed: 1, front: 4, a: side("A", "RAID"), b: side("B", "DEFEND"), turn: 1, maxTurns: 12 });
    expect(r.events).toContainEqual({ type: "raid", by: "A", success: false });
    expect(r.after.B.supplies).toBe(55); // only upkeep
  });
  it("double diplomacy makes a truce, no battle", () => {
    const r = resolveTurn({ seed: 1, front: 4, a: side("A", "DIPLOMACY"), b: side("B", "DIPLOMACY"), turn: 1, maxTurns: 12 });
    expect(r.events.some((e) => e.type === "truce")).toBe(true);
    expect(r.events.some((e) => e.type === "battle")).toBe(false);
  });
  it("the war ends when a side takes every province or the season runs out", () => {
    const strong = side("A", "ATTACK", { stats: { army: 100, supplies: 100, morale: 100, intel: 100 } });
    const weak = side("B", "SCOUT", { stats: { army: 5, supplies: 5, morale: 5, intel: 0 } });
    const r = resolveTurn({ seed: 9, front: WAR_PROVINCES - 1, a: strong, b: weak, turn: 3, maxTurns: 12 });
    expect(r.winner).toBe("A");
    const last = resolveTurn({ seed: 9, front: 4, a: side("A", "DEFEND"), b: side("B", "DEFEND"), turn: 12, maxTurns: 12 });
    expect(last.winner).toBe("draw");
  });
  it("stats stay within 0..100", () => {
    for (let seed = 1; seed < 50; seed++) {
      const r = resolveTurn({ seed, front: 4, a: side("A", "INTRIGUE", { stats: { army: 1, supplies: 1, morale: 1, intel: 99 } }), b: side("B", "ATTACK", { stats: { army: 100, supplies: 100, morale: 100, intel: 0 } }), turn: 1, maxTurns: 12 });
      for (const k of ["A", "B"] as const) for (const v of Object.values(r.after[k])) expect(v >= 0 && v <= 100).toBe(true);
    }
  });
});

describe("votes", () => {
  it("picks the most voted option; no votes means hold the line", () => {
    const r = rng(1);
    expect(voteWinner([{ optionId: "a", action: "ATTACK", votes: 3 }, { optionId: "d", action: "DEFEND", votes: 7 }], r).winner.optionId).toBe("d");
    const empty = voteWinner([{ optionId: "a", action: "ATTACK", votes: 0 }, { optionId: "d", action: "DEFEND", votes: 0 }], r);
    expect(empty.winner.action).toBe("DEFEND");
    expect(empty.total).toBe(0);
  });
  it("unity turns into morale", () => {
    expect(unityMorale(0.8, 10).mood).toBe("united");
    expect(unityMorale(0.51, 10).mood).toBe("divided");
    expect(unityMorale(0.6, 10).delta).toBe(0);
    expect(unityMorale(0, 0).mood).toBe("silent");
  });
  it("only the outnumbered side gets a small, capped bonus", () => {
    expect(underdogBonus(100, 120)).toBe(0);
    expect(underdogBonus(100, 200)).toBe(4);
    expect(underdogBonus(10, 1000)).toBe(8);
    expect(underdogBonus(200, 100)).toBe(0);
  });
  it("voting needs a verified, 3-day-old account", () => {
    const now = new Date("2026-12-10T00:00:00Z");
    expect(canVote({ createdAt: new Date("2026-12-01"), emailVerifiedAt: null }, now)).toBe("unverified");
    expect(canVote({ createdAt: new Date("2026-12-09"), emailVerifiedAt: now }, now)).toBe("young");
    expect(canVote({ createdAt: new Date("2026-12-01"), emailVerifiedAt: now }, now)).toBe("ok");
  });
  it("the menu always lets you attack or defend", () => {
    for (let s = 1; s < 20; s++) {
      const a = availableActions({ army: 30, supplies: 30, morale: 30, intel: 50 }, rng(s));
      expect(a.slice(0, 2)).toEqual(["ATTACK", "DEFEND"]);
      expect(a).toHaveLength(3);
    }
  });
});

describe("economy and visibility", () => {
  it("chest perks are thresholds", () => {
    expect(chestPerks(0)).toEqual([]);
    expect(chestPerks(1600)).toEqual(["hymn", "banners"]);
    expect(nextPerk(1600)?.id).toBe("extended");
    expect(nextPerk(99999)).toBeNull();
  });
  it("ranks follow renown", () => {
    expect(rankOf(0)).toBe("recruit");
    expect(rankOf(35)).toBe("sergeant");
    expect(rankOf(500)).toBe("general");
  });
  it("chronicle is free after a week or with pass/unlock/VIP", () => {
    const pub = new Date("2026-12-01");
    const none = { pass: false, unlocked: false, vip: false, admin: false };
    expect(chronicleOpen(pub, new Date("2026-12-03"), none)).toBe(false);
    expect(chronicleOpen(pub, new Date("2026-12-08"), none)).toBe(true);
    expect(chronicleOpen(pub, new Date("2026-12-03"), { ...none, pass: true })).toBe(true);
  });
  it("enemy numbers are fuzzy without intel", () => {
    const e = { army: 55, supplies: 40, morale: 70, intel: 0 };
    expect(enemyEstimate(e, 10).exact).toBe(false);
    expect(enemyEstimate(e, 10).army.lo).toBeLessThanOrEqual(55);
    expect(enemyEstimate(e, 80)).toMatchObject({ exact: true, army: { lo: 55, hi: 55 } });
  });
  it("facts mention both sides and the front", () => {
    const r = resolveTurn({ seed: 5, front: 4, a: side("A", "ATTACK"), b: side("B", "RAID"), turn: 1, maxTurns: 12 });
    const f = reportFacts(r, { A: "North", B: "South" });
    expect(f).toContain("North chose ATTACK");
    expect(f).toContain("Front:");
  });
});
