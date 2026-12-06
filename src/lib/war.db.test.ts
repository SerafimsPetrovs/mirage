import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "./db";
import { buyPass, castVote, donate, enlist, joinFaction, moderateEnlist, openTurn, resolveOpenTurn, startSeason, unlockChronicle, WarError, warEpisodeAccess } from "./war";
import { InsufficientCoinsError } from "./coins";

const tag = Date.now().toString(36);
const users: string[] = [];
let seq = 0;
const old = new Date(Date.now() - 10 * 86400_000);
const user = async (coins = 0, opts: { verified?: boolean; young?: boolean } = {}) => {
  const u = await prisma.user.create({
    data: {
      email: `war${tag}${seq++}@t.t`, name: `Soldier${seq}`, passwordHash: "x", bonusCoins: coins,
      createdAt: opts.young ? new Date() : old, emailVerifiedAt: opts.verified === false ? null : old,
    },
  });
  users.push(u.id);
  return u.id;
};
const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return "ok";
  } catch (e) {
    return e instanceof WarError ? e.code : e instanceof InsufficientCoinsError ? "coins" : String(e);
  }
};
const coins = async (id: string) => {
  const u = await prisma.user.findUniqueOrThrow({ where: { id } });
  return u.bonusCoins + u.paidCoins;
};

async function season() {
  return prisma.warSeason.create({
    data: {
      slug: `war-${tag}-${seq++}`, titleEn: "T", titleRu: "Т", bible: "test",
      factions: { create: [{ key: "A", nameEn: "North", nameRu: "Север", leader: "Edric" }, { key: "B", nameEn: "South", nameRu: "Юг", leader: "Mara" }] },
    },
    include: { factions: true },
  });
}

afterAll(async () => {
  await prisma.warSeason.deleteMany({ where: { slug: { startsWith: `war-${tag}` } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
});

describe("faction war", () => {
  it("a side is locked for the season; only own-faction options can be voted", async () => {
    const s = await season();
    const t1 = await startSeason(s.id);
    await openTurn(t1.id);
    const u = await user();
    await joinFaction(u, s.id, "A");
    expect(await code(joinFaction(u, s.id, "B"))).toBe("ALREADY_MEMBER");
    const opts = await prisma.warOption.findMany({ where: { turnId: t1.id } });
    const mine = opts.find((o) => o.factionId === s.factions.find((f) => f.key === "A")!.id && o.kind === "STRATEGY")!;
    const theirs = opts.find((o) => o.factionId === s.factions.find((f) => f.key === "B")!.id)!;
    expect(await code(castVote(u, theirs.id))).toBe("NOT_MEMBER");
    expect(await code(castVote(u, mine.id))).toBe("ok");
    // re-voting changes the choice but renown is paid once
    const other = opts.find((o) => o.factionId === mine.factionId && o.kind === "STRATEGY" && o.id !== mine.id)!;
    await castVote(u, other.id);
    const m = await prisma.warMember.findUniqueOrThrow({ where: { userId_seasonId: { userId: u, seasonId: s.id } } });
    expect(m.renown).toBe(3);
    expect(await prisma.warVote.count({ where: { userId: u } })).toBe(1);
  });

  it("new or unverified accounts can watch but not vote", async () => {
    const s = await season();
    const t1 = await startSeason(s.id);
    await openTurn(t1.id);
    const young = await user(0, { young: true });
    const unver = await user(0, { verified: false });
    await joinFaction(young, s.id, "B");
    await joinFaction(unver, s.id, "B");
    const opt = await prisma.warOption.findFirstOrThrow({ where: { turnId: t1.id, faction: { key: "B" } } });
    expect(await code(castVote(young, opt.id))).toBe("YOUNG");
    expect(await code(castVote(unver, opt.id))).toBe("UNVERIFIED");
  });

  it("faction cuts are members-only; the war chest never changes strength", async () => {
    const s = await season();
    const t1 = await startSeason(s.id);
    await openTurn(t1.id);
    const a = await user(1000);
    const b = await user();
    await joinFaction(a, s.id, "A");
    await joinFaction(b, s.id, "B");
    const epA = await prisma.warEpisode.findFirstOrThrow({ where: { seasonId: s.id, view: "A" } });
    const viewer = (id: string) => ({ id, role: "VIEWER", subscription: null });
    expect((await warEpisodeAccess(viewer(a), epA.id))?.ok).toBe(true);
    expect((await warEpisodeAccess(viewer(b), epA.id))?.ok).toBe(false);
    expect((await warEpisodeAccess(null, epA.id))?.ok).toBe(false);

    const before = await prisma.warFaction.findFirstOrThrow({ where: { seasonId: s.id, key: "A" } });
    expect(await code(donate(a, s.id, 5))).toBe("AMOUNT");
    await donate(a, s.id, 600);
    expect(await coins(a)).toBe(400);
    const after = await prisma.warFaction.findFirstOrThrow({ where: { seasonId: s.id, key: "A" } });
    expect(after.chest).toBe(600);
    expect({ ...after, chest: 0 }).toEqual({ ...before, chest: 0 });
    expect(await code(donate(b, s.id, 10))).toBe("coins");
  });

  it("resolving a turn applies the engine, publishes the seed and drafts the next week", async () => {
    const s = await season();
    const t1 = await startSeason(s.id);
    await openTurn(t1.id);
    const a = await user(500);
    await joinFaction(a, s.id, "A");
    const atk = await prisma.warOption.findFirstOrThrow({ where: { turnId: t1.id, faction: { key: "A" }, action: "ATTACK" } });
    await castVote(a, atk.id);
    await enlist(a, s.id, "Brave Anna");
    const e = await prisma.warEnlist.findFirstOrThrow({ where: { userId: a } });
    await moderateEnlist(e.id, true);

    const report = await resolveOpenTurn(s.id);
    expect(report.actions.A).toBe("ATTACK");
    expect(report.actions.B).toBe("DEFEND"); // nobody voted for B: the army holds the line
    const t = await prisma.warTurn.findUniqueOrThrow({ where: { id: t1.id } });
    expect(t.status).toBe("RESOLVED");
    expect(t.seed).toBe(report.seed);
    expect(await code(resolveOpenTurn(s.id))).toBe("STATE");
    const t2 = await prisma.warTurn.findFirstOrThrow({ where: { seasonId: s.id, number: 2 } });
    expect(t2.status).toBe("PENDING");
    expect(await prisma.warEpisode.count({ where: { seasonId: s.id, view: "CHRONICLE", turnNumber: 1 } })).toBe(1);

    // opening week 2 publishes the chronicle of week 1: paid for a week, free with the pass
    await openTurn(t2.id);
    const chron = await prisma.warEpisode.findFirstOrThrow({ where: { seasonId: s.id, view: "CHRONICLE" } });
    expect(chron.publishedAt).not.toBeNull();
    const n = await user(400);
    expect((await warEpisodeAccess({ id: n, role: "VIEWER", subscription: null }, chron.id))?.ok).toBe(false);
    await unlockChronicle(n, chron.id);
    expect(await coins(n)).toBe(360);
    expect((await warEpisodeAccess({ id: n, role: "VIEWER", subscription: null }, chron.id))?.ok).toBe(true);
    expect(await code(unlockChronicle(n, chron.id))).toBe("OWNED");
    await buyPass(n, s.id);
    expect(await coins(n)).toBe(60);
    expect(await code(buyPass(n, s.id))).toBe("OWNED");
  });

  it("rejected volunteers get their coins back", async () => {
    const s = await season();
    const u = await user(150);
    await joinFaction(u, s.id, "B");
    expect(await code(enlist(u, s.id, "http://spam"))).toBe("NAME");
    await enlist(u, s.id, "Ser Bob");
    expect(await coins(u)).toBe(0);
    const e = await prisma.warEnlist.findFirstOrThrow({ where: { userId: u } });
    await moderateEnlist(e.id, false);
    expect(await coins(u)).toBe(150);
  });
});
