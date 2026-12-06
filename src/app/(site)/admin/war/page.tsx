import type { Metadata } from "next";
import Link from "next/link";
import { Dice5, Film, Swords, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { getSeason, turnResults } from "@/lib/war";
import { getI18n } from "@/i18n/server";
import { fmt, formatDate, pick } from "@/i18n/shared";
import { AdminWarButton, EnlistModeration, VideoUpload } from "@/components/war/war-client";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.war.admin.title };
}

const card = "rounded-3xl bg-surface p-5 ring-1 ring-line md:p-6";

export default async function AdminWarPage() {
  await requireRole(["ADMIN"], "/admin/war");
  const { t, locale } = await getI18n();
  const w = t.war;
  const season = await getSeason();
  if (!season) return <p className={card}>{w.admin.noSeason}</p>;

  const [turns, episodes, enlists, members] = await Promise.all([
    prisma.warTurn.findMany({ where: { seasonId: season.id }, orderBy: { number: "desc" } }),
    prisma.warEpisode.findMany({ where: { seasonId: season.id }, orderBy: [{ turnNumber: "desc" }, { view: "asc" }] }),
    prisma.warEnlist.findMany({ where: { seasonId: season.id, status: "PENDING" }, include: { faction: true, user: { select: { email: true } } } }),
    prisma.warMember.groupBy({ by: ["factionId"], where: { seasonId: season.id }, _count: { _all: true } }),
  ]);
  const open = turns.find((x) => x.status === "OPEN");
  const pending = turns.find((x) => x.status === "PENDING");
  const last = turns.find((x) => x.status === "RESOLVED");
  const tally = open ? await turnResults(open.id) : [];
  const fname = (id: string | null) => {
    const f = season.factions.find((x) => x.id === id);
    return f ? pick(f, "name", locale) : w.chronicleTitle;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
          <Swords className="text-accent" /> {w.admin.title}
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-muted">{w.admin.sub}</p>
        <p className="mt-3 text-sm">
          <b>{pick(season, "title", locale)}</b> · {season.status} · {fmt(w.provinces, { a: season.frontA, total: 8 })}
          {season.factions.map((f) => (
            <span key={f.id} className="ml-3 text-muted">
              <Users size={13} className="inline" /> {pick(f, "name", locale)}: {members.find((m) => m.factionId === f.id)?._count._all ?? 0} · ⚔{f.army} 🍞{f.supplies} ♥{f.morale} 👁{f.intel} · 💰{f.chest}
            </span>
          ))}
        </p>
      </div>

      <section className={card}>
        <div className="flex flex-wrap gap-3">
          {turns.length === 0 && <AdminWarButton kind="start" id={season.id} label={w.admin.start} />}
          {open && <AdminWarButton kind="resolve" id={season.id} label={w.admin.resolve} />}
          {pending && !open && <AdminWarButton kind="open" id={pending.id} label={fmt(w.admin.open, { n: pending.number })} />}
        </div>
        {open && (
          <div className="mt-5">
            <h3 className="font-semibold">
              {fmt(w.week, { n: open.number })} · {fmt(w.closes, { date: formatDate(open.closesAt, locale) })} · {w.admin.votes}
            </h3>
            <div className="mt-2 grid gap-4 md:grid-cols-2">
              {season.factions.map((f) => (
                <ul key={f.id} className="space-y-1 text-sm">
                  <li className="font-semibold" style={{ color: `hsl(${f.hue} 90% 72%)` }}>{pick(f, "name", locale)}</li>
                  {tally
                    .filter((o) => o.factionId === f.id)
                    .map((o) => (
                      <li key={o.id} className="flex justify-between gap-2">
                        <span>
                          <span className="text-muted">{o.kind === "STRATEGY" ? o.action : "DRAMA"}</span> · {pick(o, "label", locale)}
                        </span>
                        <b>{o.votes}</b>
                      </li>
                    ))}
                </ul>
              ))}
            </div>
          </div>
        )}
        {last?.report && (
          <details className="mt-5">
            <summary className="cursor-pointer text-sm font-semibold">
              <Dice5 size={14} className="mr-1 inline" /> {w.admin.report} · {fmt(w.week, { n: last.number })} · seed {last.seed}
            </summary>
            <pre className="mt-2 max-h-80 overflow-auto rounded-2xl bg-black/40 p-3 text-xs">{JSON.stringify(JSON.parse(last.report), null, 2)}</pre>
          </details>
        )}
      </section>

      <section className={card}>
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Film size={18} className="text-accent" /> {w.episodes}
        </h3>
        <ul className="mt-3 space-y-3">
          {episodes.map((e) => (
            <li key={e.id} className="rounded-2xl bg-surface-2 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold uppercase text-muted">
                  {fmt(w.week, { n: e.turnNumber })} · {fname(e.factionId)}
                </span>
                <Link href={`/war/watch/${e.id}`} className="font-semibold hover:underline">
                  {pick(e, "title", locale)}
                </Link>
                {!e.publishedAt && <span className="rounded-full bg-coin/15 px-2 py-0.5 text-xs text-coin">{w.admin.pending}</span>}
                <span className="ml-auto flex items-center gap-2 text-xs text-muted">
                  {e.videoUrl ? `${w.admin.video}: ${e.durationSec}s` : w.admin.noVideo}
                  <VideoUpload episodeId={e.id} />
                </span>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-muted">{w.storyboard}</summary>
                <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap text-xs text-text/80">{e.script}</pre>
              </details>
            </li>
          ))}
        </ul>
      </section>

      {enlists.length > 0 && (
        <section className={card}>
          <h3 className="font-display text-lg font-semibold">{w.admin.enlistQueue}</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {enlists.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <b>{e.name}</b> · {pick(e.faction, "name", locale)} · <span className="text-muted">{e.user.email}</span>
                </span>
                <EnlistModeration id={e.id} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
