// Pure rules of the faction war ("the game master without people"). Unit-tested in war-rules.test.ts.
//
// Viewers decide WHAT their side does; this engine decides WHAT HAPPENS. The LLM only narrates the result,
// it never changes it. Money (the war chest) is not an input here on purpose: "money never decides the war".

export const WAR_PROVINCES = 8;
export const WAR_TURN_DAYS = 4;
/** Chronicle (the cinematic cut of both sides) becomes free this many days after release. */
export const CHRONICLE_FREE_DAYS = 7;
export const CHRONICLE_PRICE = 40;
export const WAR_PASS_PRICE = 300;
export const ENLIST_PRICE = 150;
export const DONATE_MIN = 10;
export const DONATE_MAX = 5000;
/** Anti-spy / anti-bot: who may vote (anyone may watch). */
export const VOTE_MIN_ACCOUNT_HOURS = 72;

export const ACTIONS = ["ATTACK", "DEFEND", "RAID", "SCOUT", "RESUPPLY", "DIPLOMACY", "INTRIGUE"] as const;
export type WarAction = (typeof ACTIONS)[number];
export type FactionKey = "A" | "B";

export type FactionStats = { army: number; supplies: number; morale: number; intel: number };

/** Spectacle the war chest pays for. Cosmetic / production only — never strength. */
export const CHEST_PERKS = [
  { id: "hymn", coins: 500 },
  { id: "banners", coins: 1500 },
  { id: "extended", coins: 4000 },
  { id: "statue", coins: 10000 },
] as const;
export type ChestPerkId = (typeof CHEST_PERKS)[number]["id"];

export function chestPerks(chest: number): ChestPerkId[] {
  return CHEST_PERKS.filter((p) => chest >= p.coins).map((p) => p.id);
}
export function nextPerk(chest: number) {
  return CHEST_PERKS.find((p) => chest < p.coins) ?? null;
}

export const RANKS = [
  { id: "recruit", renown: 0 },
  { id: "soldier", renown: 10 },
  { id: "sergeant", renown: 30 },
  { id: "captain", renown: 60 },
  { id: "general", renown: 120 },
] as const;
export type RankId = (typeof RANKS)[number]["id"];
export function rankOf(renown: number): RankId {
  let r: RankId = "recruit";
  for (const x of RANKS) if (renown >= x.renown) r = x.id;
  return r;
}

/** Renown is earned, never bought. */
export const RENOWN = { VOTE: 3, DRAMA_VOTE: 1, WATCH: 2 } as const;

// ---------------------------------------------------------------- dice

/** mulberry32: tiny deterministic PRNG. The seed is published after the turn, so anyone can re-run it. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFrom(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  // 31 bits: fits an INT column in the database.
  return (h >>> 0) % 2147483647;
}

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(n)));

// ---------------------------------------------------------------- options

/**
 * Which three strategic moves a faction may vote on this turn. Always includes ATTACK and DEFEND
 * (the war must move), the third depends on the situation so the menu tells a story.
 */
export function availableActions(s: FactionStats, rand: () => number): WarAction[] {
  const pool: WarAction[] = [];
  if (s.supplies < 45 || s.army < 40) pool.push("RESUPPLY");
  if (s.intel >= 40) pool.push("INTRIGUE");
  if (s.intel < 40) pool.push("SCOUT");
  pool.push("RAID");
  if (s.morale < 50) pool.push("DIPLOMACY");
  const third = pool[Math.floor(rand() * pool.length)] ?? "SCOUT";
  return ["ATTACK", "DEFEND", third];
}

// ---------------------------------------------------------------- votes

export type Tally = { optionId: string; action: string; votes: number }[];

/**
 * Winner of a vote. Ties break by the dice, empty votes fall back to the safest move (DEFEND) —
 * an army without orders holds the line.
 */
export function voteWinner(tally: Tally, rand: () => number) {
  const total = tally.reduce((n, o) => n + o.votes, 0);
  if (total === 0) {
    const def = tally.find((o) => o.action === "DEFEND") ?? tally[0];
    return { winner: def, share: 0, total };
  }
  const max = Math.max(...tally.map((o) => o.votes));
  const top = tally.filter((o) => o.votes === max);
  const winner = top[Math.floor(rand() * top.length)];
  return { winner, share: max / total, total };
}

/** Unity of the vote turns into morale: a united army fights better, a split council breeds dissent. */
export function unityMorale(share: number, total: number) {
  if (total === 0) return { delta: -3, mood: "silent" as const };
  if (share >= 0.75) return { delta: 5, mood: "united" as const };
  if (share < 0.55) return { delta: -5, mood: "divided" as const };
  return { delta: 0, mood: "normal" as const };
}

/**
 * Small reinforcement for the side with fewer members so the war isn't decided by headcount.
 * (Headcount otherwise never affects strength: votes are shares, not sums.)
 */
export function underdogBonus(members: number, enemyMembers: number) {
  if (members <= 0 || enemyMembers <= members) return 0;
  const ratio = enemyMembers / members;
  if (ratio < 1.5) return 0;
  return Math.min(8, Math.round((ratio - 1) * 4));
}

export function canVote(user: { createdAt: Date; emailVerifiedAt: Date | null }, now = new Date()): "ok" | "young" | "unverified" {
  if (!user.emailVerifiedAt) return "unverified";
  if (now.getTime() - user.createdAt.getTime() < VOTE_MIN_ACCOUNT_HOURS * 3600_000) return "young";
  return "ok";
}

// ---------------------------------------------------------------- resolution

export type SideInput = {
  key: FactionKey;
  stats: FactionStats;
  action: WarAction;
  share: number;
  voters: number;
  members: number;
};

export type WarEvent =
  | { type: "battle"; attacker: FactionKey | "both"; winner: FactionKey; margin: number; rollA: number; rollB: number }
  | { type: "raid"; by: FactionKey; success: boolean }
  | { type: "scout"; by: FactionKey; saw: WarAction }
  | { type: "resupply"; by: FactionKey }
  | { type: "truce" }
  | { type: "envoy"; by: FactionKey }
  | { type: "intrigue"; by: FactionKey; success: boolean; roll: number }
  | { type: "hunger"; who: FactionKey }
  | { type: "mood"; who: FactionKey; mood: "united" | "divided" | "silent" | "normal" }
  | { type: "reinforcements"; who: FactionKey; amount: number };

export type BattleReport = {
  seed: number;
  actions: Record<FactionKey, WarAction>;
  shares: Record<FactionKey, number>;
  events: WarEvent[];
  before: Record<FactionKey, FactionStats>;
  after: Record<FactionKey, FactionStats>;
  frontBefore: number;
  frontAfter: number;
  /** Set when the war is over this turn. */
  winner: FactionKey | "draw" | null;
};

function power(s: FactionStats, action: WarAction, enemyAction: WarAction, scouted: boolean) {
  let p = s.army * 0.5 + s.supplies * 0.2 + s.morale * 0.3;
  if (scouted) p += s.intel * 0.15;
  if (action === "DEFEND") p *= 1.3;
  if (action === "ATTACK" && enemyAction !== "ATTACK" && enemyAction !== "DEFEND") p *= 1.15; // caught off guard
  return p;
}

/**
 * Resolves one turn. `front` = provinces held by A (B holds the rest).
 * Deterministic for a given seed: the published seed lets anyone verify the dice.
 */
export function resolveTurn(input: {
  seed: number;
  front: number;
  a: SideInput;
  b: SideInput;
  turn: number;
  maxTurns: number;
}): BattleReport {
  const rand = rng(input.seed);
  const sides = { A: input.a, B: input.b };
  const st: Record<FactionKey, FactionStats> = { A: { ...input.a.stats }, B: { ...input.b.stats } };
  const before = { A: { ...st.A }, B: { ...st.B } };
  const events: WarEvent[] = [];
  let front = input.front;
  const other = (k: FactionKey): FactionKey => (k === "A" ? "B" : "A");

  // 0. The council's mood and reinforcements for the outnumbered side.
  for (const k of ["A", "B"] as const) {
    const u = unityMorale(sides[k].share, sides[k].voters);
    st[k].morale = clamp(st[k].morale + u.delta);
    if (u.mood !== "normal") events.push({ type: "mood", who: k, mood: u.mood });
    const bonus = underdogBonus(sides[k].members, sides[other(k)].members);
    if (bonus > 0) {
      st[k].army = clamp(st[k].army + bonus);
      events.push({ type: "reinforcements", who: k, amount: bonus });
    }
  }

  const act = { A: input.a.action, B: input.b.action };
  const scouted = { A: act.A === "SCOUT", B: act.B === "SCOUT" };

  // 1. Quiet moves first: they shape the battle.
  for (const k of ["A", "B"] as const) {
    const e = other(k);
    switch (act[k]) {
      case "SCOUT":
        st[k].intel = clamp(st[k].intel + 20);
        events.push({ type: "scout", by: k, saw: act[e] });
        break;
      case "RESUPPLY":
        st[k].supplies = clamp(st[k].supplies + 20);
        st[k].army = clamp(st[k].army + 10);
        events.push({ type: "resupply", by: k });
        break;
      case "RAID": {
        const success = act[e] !== "DEFEND";
        if (success) st[e].supplies = clamp(st[e].supplies - 18);
        else st[k].army = clamp(st[k].army - 6);
        events.push({ type: "raid", by: k, success });
        break;
      }
      case "INTRIGUE": {
        const roll = rand();
        const success = roll < 0.3 + st[k].intel / 200;
        if (success) st[e].morale = clamp(st[e].morale - 20);
        else st[k].morale = clamp(st[k].morale - 10);
        st[k].intel = clamp(st[k].intel - 10);
        events.push({ type: "intrigue", by: k, success, roll: Math.round(roll * 100) / 100 });
        break;
      }
      case "DIPLOMACY":
        if (act[e] === "DIPLOMACY") break; // handled below as a truce
        st[k].morale = clamp(st[k].morale + 8);
        events.push({ type: "envoy", by: k });
        break;
    }
  }
  if (act.A === "DIPLOMACY" && act.B === "DIPLOMACY") {
    for (const k of ["A", "B"] as const) {
      st[k].morale = clamp(st[k].morale + 5);
      st[k].supplies = clamp(st[k].supplies + 10);
    }
    events.push({ type: "truce" });
  }

  // 2. The battle (if anyone attacked).
  const attackers = (["A", "B"] as const).filter((k) => act[k] === "ATTACK");
  if (attackers.length) {
    const rollA = 0.85 + rand() * 0.3;
    const rollB = 0.85 + rand() * 0.3;
    // An envoy at the gates softens the blow: the attacker's dice are a bit worse.
    const pA = power(st.A, act.A, act.B, scouted.A) * rollA * (act.B === "DIPLOMACY" ? 0.9 : 1);
    const pB = power(st.B, act.B, act.A, scouted.B) * rollB * (act.A === "DIPLOMACY" ? 0.9 : 1);
    const winner: FactionKey = pA >= pB ? "A" : "B";
    const loser = other(winner);
    const margin = Math.abs(pA - pB) / Math.max(pA, pB);
    const attacker = attackers.length === 2 ? "both" : attackers[0];
    const winnerAttacked = act[winner] === "ATTACK";
    st[winner].army = clamp(st[winner].army - (winnerAttacked ? 8 : 5));
    st[loser].army = clamp(st[loser].army - (margin > 0.25 ? 20 : 12));
    st[winner].morale = clamp(st[winner].morale + 6);
    st[loser].morale = clamp(st[loser].morale - 8);
    // Ground only moves when the winner was on the offensive (a successful defence holds, it doesn't advance).
    if (winnerAttacked) {
      const step = margin > 0.25 ? 2 : 1;
      front = winner === "A" ? front + step : front - step;
    }
    events.push({ type: "battle", attacker, winner, margin: Math.round(margin * 100) / 100, rollA: Math.round(rollA * 100) / 100, rollB: Math.round(rollB * 100) / 100 });
  }

  // 3. Upkeep: armies eat. Hungry armies desert.
  for (const k of ["A", "B"] as const) {
    st[k].supplies = clamp(st[k].supplies - 5);
    if (st[k].supplies < 20) {
      st[k].army = clamp(st[k].army - 5);
      st[k].morale = clamp(st[k].morale - 5);
      events.push({ type: "hunger", who: k });
    }
  }

  front = Math.max(0, Math.min(WAR_PROVINCES, front));
  let winner: BattleReport["winner"] = null;
  if (front >= WAR_PROVINCES) winner = "A";
  else if (front <= 0) winner = "B";
  else if (st.A.army <= 0 && st.B.army > 0) winner = "B";
  else if (st.B.army <= 0 && st.A.army > 0) winner = "A";
  else if (input.turn >= input.maxTurns) winner = front * 2 > WAR_PROVINCES ? "A" : front * 2 < WAR_PROVINCES ? "B" : "draw";

  return {
    seed: input.seed,
    actions: act,
    shares: { A: Math.round(input.a.share * 100) / 100, B: Math.round(input.b.share * 100) / 100 },
    events,
    before,
    after: st,
    frontBefore: input.front,
    frontAfter: front,
    winner,
  };
}

/** What a faction knows about the enemy: exact numbers need intel, otherwise a rough range. */
export function enemyEstimate(enemy: FactionStats, ourIntel: number) {
  const spread = ourIntel >= 70 ? 0 : ourIntel >= 40 ? 10 : 25;
  const r = (v: number) => (spread === 0 ? { lo: v, hi: v } : { lo: clamp(Math.floor((v - spread) / 5) * 5), hi: clamp(Math.ceil((v + spread) / 5) * 5) });
  return { army: r(enemy.army), supplies: r(enemy.supplies), morale: r(enemy.morale), exact: spread === 0 };
}

/** Chronicle access: free after CHRONICLE_FREE_DAYS, earlier with the pass, a single unlock, VIP or admin. */
export function chronicleOpen(publishedAt: Date, now: Date, has: { pass: boolean; unlocked: boolean; vip: boolean; admin: boolean }) {
  if (has.admin || has.pass || has.unlocked || has.vip) return true;
  return now.getTime() - publishedAt.getTime() >= CHRONICLE_FREE_DAYS * 86400_000;
}

/** Plain-language battle facts for the LLM showrunner (it narrates them; it must not change them). */
export function reportFacts(r: BattleReport, names: Record<FactionKey, string>) {
  const n = (k: FactionKey) => names[k];
  const lines: string[] = [`${n("A")} chose ${r.actions.A}; ${n("B")} chose ${r.actions.B}.`];
  for (const e of r.events) {
    switch (e.type) {
      case "battle":
        lines.push(`BATTLE: ${e.attacker === "both" ? "both armies attacked at once" : `${n(e.attacker)} attacked`}. ${n(e.winner)} won${e.margin > 0.25 ? " decisively" : " narrowly"}.`);
        break;
      case "raid":
        lines.push(`${n(e.by)} raided enemy supply lines: ${e.success ? "success, the enemy's stores burn" : "failed, the enemy was ready and the raiders were cut down"}.`);
        break;
      case "scout":
        lines.push(`${n(e.by)}'s scouts learned the enemy's plan (${e.saw}).`);
        break;
      case "resupply":
        lines.push(`${n(e.by)} brought in food, weapons and fresh recruits.`);
        break;
      case "truce":
        lines.push("Both sides sent envoys: a short truce, feasts at both camps, uneasy peace.");
        break;
      case "envoy":
        lines.push(`${n(e.by)} sent an envoy to talk; their own people took heart.`);
        break;
      case "intrigue":
        lines.push(`${n(e.by)} attempted a secret plot (sabotage / assassination): ${e.success ? "it worked, the enemy is shaken" : "it failed and was exposed, a scandal at home"}.`);
        break;
      case "hunger":
        lines.push(`${n(e.who)} is starving: deserters at night.`);
        break;
      case "mood":
        lines.push(`${n(e.who)}'s council is ${e.mood === "united" ? "united behind the order" : e.mood === "divided" ? "bitterly divided (almost half wanted something else): dissent in the ranks" : "silent: nobody gave orders, the army held the line"}.`);
        break;
      case "reinforcements":
        lines.push(`${n(e.who)} is outnumbered and receives volunteers.`);
        break;
    }
  }
  lines.push(`Front: ${n("A")} holds ${r.frontAfter} of ${WAR_PROVINCES} provinces (was ${r.frontBefore}).`);
  if (r.winner) lines.push(r.winner === "draw" ? "THE WAR ENDS IN A STALEMATE." : `THE WAR IS OVER: ${n(r.winner)} WINS.`);
  return lines.join("\n");
}
