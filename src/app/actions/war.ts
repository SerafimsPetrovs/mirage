"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { InsufficientCoinsError } from "@/lib/coins";
import { logAdmin } from "@/lib/admin-log";
import { getLocale } from "@/i18n/server";
import {
  buyPass,
  castVote,
  donate,
  enlist,
  joinFaction,
  moderateEnlist,
  openTurn,
  resolveOpenTurn,
  setEpisodeVideo,
  startSeason,
  unlockChronicle,
  WarError,
} from "@/lib/war";

export type WarResult<T = object> = ({ ok: true } & T) | { ok: false; error: WarError["code"] | "insufficient" | "auth" | "forbidden" | "unknown" };

function fail(e: unknown): { ok: false; error: WarError["code"] | "insufficient" | "unknown" } {
  if (e instanceof WarError) return { ok: false, error: e.code };
  if (e instanceof InsufficientCoinsError) return { ok: false, error: "insufficient" };
  console.error("[war]", e);
  return { ok: false, error: "unknown" };
}

const refresh = () => {
  revalidatePath("/war");
  revalidatePath("/war/hq");
  revalidatePath("/admin/war");
};

async function viewer() {
  const u = await getCurrentUser();
  return u && !u.kidsMode ? u : null;
}

async function run<T extends object>(fn: (userId: string) => Promise<T>): Promise<WarResult<T>> {
  const u = await viewer();
  if (!u) return { ok: false, error: "auth" };
  try {
    const r = await fn(u.id);
    refresh();
    return { ok: true, ...r };
  } catch (e) {
    return fail(e);
  }
}

const str = (v: unknown, max = 200) => (typeof v === "string" && v.length <= max ? v : "");

export async function joinFactionAction(seasonId: string, key: string) {
  if (key !== "A" && key !== "B") return { ok: false as const, error: "STATE" as const };
  return run(async (uid) => (await joinFaction(uid, str(seasonId), key), {}));
}

export async function voteAction(optionId: string) {
  return run(async (uid) => (await castVote(uid, str(optionId)), {}));
}

export async function donateAction(seasonId: string, coins: number) {
  return run(async (uid) => ({ balance: await donate(uid, str(seasonId), Number(coins)) }));
}

export async function buyPassAction(seasonId: string) {
  return run(async (uid) => ({ balance: await buyPass(uid, str(seasonId)) }));
}

export async function unlockChronicleAction(episodeId: string) {
  return run(async (uid) => ({ balance: await unlockChronicle(uid, str(episodeId)) }));
}

export async function enlistAction(seasonId: string, name: string) {
  return run(async (uid) => ({ balance: await enlist(uid, str(seasonId), str(name, 60)) }));
}

// ---------------------------------------------------------------- admin

async function admin() {
  const u = await getCurrentUser();
  return u && !u.kidsMode && u.role === "ADMIN" ? u : null;
}

async function adminRun(action: string, target: string, fn: () => Promise<unknown>): Promise<WarResult> {
  const me = await admin();
  if (!me) return { ok: false, error: "forbidden" };
  await logAdmin(me.id, action, "war", target);
  try {
    await fn();
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function startSeasonAction(seasonId: string) {
  const locale = await getLocale();
  return adminRun("war.start", seasonId, () => startSeason(str(seasonId), locale));
}

export async function openTurnAction(turnId: string) {
  return adminRun("war.open", turnId, () => openTurn(str(turnId)));
}

export async function resolveTurnAction(seasonId: string) {
  const locale = await getLocale();
  return adminRun("war.resolve", seasonId, () => resolveOpenTurn(str(seasonId), locale));
}

export async function moderateEnlistAction(id: string, approve: boolean) {
  return adminRun(approve ? "war.enlist.approve" : "war.enlist.reject", id, () => moderateEnlist(str(id), !!approve));
}

/** Attach a video uploaded via /api/studio/upload (any editor's export, e.g. movieEditor) to a war episode. */
export async function setEpisodeVideoAction(episodeId: string, ref: string, duration: number) {
  const id = str(episodeId);
  return adminRun("war.video", id, async () => {
    if (!/^storage:videos\/[A-Za-z0-9_.-]+$/.test(str(ref))) throw new WarError("STATE");
    if (!(await prisma.warEpisode.findUnique({ where: { id } }))) throw new WarError("STATE");
    await setEpisodeVideo(id, ref, Math.max(0, Math.min(3600, Math.round(Number(duration) || 0))));
  });
}
