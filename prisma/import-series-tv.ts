// Puts the owner's shows (see import-series.ts) on Live TV: the "series" channel airs only them and is first on the remote.
// Run: npx tsx --conditions=react-server prisma/import-series-tv.ts   (safe to re-run)
import { prisma } from "../src/lib/db";
import { rebuildRestOfDay } from "../src/lib/tv";

const SLUGS = ["human-resources", "pray-youre-late", "long-story-short"];

async function main() {
  const channels = await prisma.tvChannel.findMany({ orderBy: { number: "asc" } });
  const ch = channels.find((c) => c.slug === "series");
  if (!ch) throw new Error("No channel 'series'");
  console.log("before:", channels.map((c) => `${c.number}:${c.slug}${c.active ? "" : "(off)"}`).join(" "), "| series genres:", ch.genres || "-");

  let first: { id: string; durationSec: number; title: string } | null = null;
  for (const slug of SLUGS) {
    const s = await prisma.series.findUniqueOrThrow({ where: { slug }, include: { episodes: { orderBy: { number: "asc" } } } });
    for (const e of s.episodes) {
      const data = {
        channelId: ch.id,
        kind: "SHOW",
        title: s.episodes.length > 1 ? `${s.titleEn} · ${e.number}: ${e.titleEn}` : s.titleEn,
        durationSec: e.durationSec,
        orientation: s.orientation,
        status: "APPROVED",
        creatorId: s.creatorId,
        seriesId: s.id,
        lore: s.descriptionEn,
        tags: s.genres,
        ageRating: s.ageRating,
      };
      const old = await prisma.tvClip.findFirst({ where: { channelId: ch.id, videoUrl: e.videoUrl } });
      const clip = old ? await prisma.tvClip.update({ where: { id: old.id }, data }) : await prisma.tvClip.create({ data: { ...data, videoUrl: e.videoUrl } });
      first ??= { id: clip.id, durationSec: clip.durationSec, title: clip.title };
    }
  }

  // First on the remote: "series" takes the lowest number, the channels before it move down by one.
  const order = [ch, ...channels.filter((c) => c.id !== ch.id)];
  const numbers = channels.map((c) => c.number);
  await prisma.$transaction([
    ...order.map((c, i) => prisma.tvChannel.update({ where: { id: c.id }, data: { number: 10_000 + i } })),
    ...order.map((c, i) => prisma.tvChannel.update({ where: { id: c.id }, data: { number: numbers[i] } })),
    // No genres: otherwise the free placeholder episodes of the demo series would air here too.
    prisma.tvChannel.update({ where: { id: ch.id }, data: { active: true, genres: "" } }),
  ]);

  await rebuildRestOfDay(ch.id, new Date(), { type: "CLIP", ...first! });
  const slots = await prisma.tvSlot.findMany({ where: { channelId: ch.id, startsAt: { gte: new Date(Date.now() - 60_000) } }, orderBy: { startsAt: "asc" }, take: 14, include: { clip: true } });
  for (const s of slots) console.log(s.startsAt.toISOString().slice(11, 19), s.kind, s.durationSec, s.clip?.title ?? "");
  const after = await prisma.tvChannel.findMany({ orderBy: { number: "asc" } });
  console.log("after:", after.map((c) => `${c.number}:${c.slug}${c.active ? "" : "(off)"}`).join(" "));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
