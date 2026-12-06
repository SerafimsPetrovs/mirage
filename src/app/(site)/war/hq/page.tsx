import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Coins, Crown, Dice5, Film, Flag, ScrollText, Skull, Swords, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getHq, getSeason } from "@/lib/war";
import { CHEST_PERKS, chestPerks, DONATE_MAX, DONATE_MIN, ENLIST_PRICE, enemyEstimate, nextPerk, rankOf, WAR_PROVINCES, canVote } from "@/lib/war-rules";
import { getI18n } from "@/i18n/server";
import { fmt, formatDate, formatNumber, pick } from "@/i18n/shared";
import { btn } from "@/components/ui/button";
import { Avatar } from "@/components/ui/misc";
import { FrontLine } from "@/components/war/front-line";
import { DonateForm, EnlistForm, VoteOptions } from "@/components/war/war-client";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.war.metaTitle };
}

const card = "rounded-3xl border border-line bg-surface p-5 md:p-6";

function Bar({ label, value, hue, range }: { label: string; value?: number; hue: number; range?: { lo: number; hi: number } }) {
  const lo = range ? range.lo : value!;
  const hi = range ? range.hi : value!;
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className="text-muted">{label}</span>
        <span className="font-semibold tabular-nums">{lo === hi ? lo : `≈ ${lo}–${hi}`}</span>
      </div>
      <div className="relative mt-1 h-2 overflow-hidden rounded-full bg-white/8">
        {lo !== hi && <div className="absolute inset-y-0 rounded-full opacity-35" style={{ left: `${lo}%`, width: `${hi - lo}%`, background: `hsl(${hue} 80% 60%)` }} />}
        <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${lo}%`, background: `hsl(${hue} 80% 58%)` }} />
      </div>
    </div>
  );
}

export default async function WarHqPage() {
  const user = await requireUser("/war/hq");
  const { t, locale } = await getI18n();
  const w = t.war;
  const season = await getSeason();
  if (!season || user.kidsMode) redirect("/war");
  const hq = await getHq(user.id, season.id);
  if (!hq) redirect("/war");
  const f = hq.member.faction;
  const enemy = season.factions.find((x) => x.id !== f.id)!;
  const A = season.factions.find((x) => x.key === "A")!;
  const B = season.factions.find((x) => x.key === "B")!;
  const est = enemyEstimate(enemy, f.intel);
  const ourFront = f.key === "A" ? hq.season.frontA : WAR_PROVINCES - hq.season.frontA;
  const can = user.role === "ADMIN" ? "ok" : canVote(user);
  const myVote = (kind: string) => hq.myVotes.find((v) => v.kind === kind)?.optionId ?? null;
  const opts = (kind: string) => (hq.turn?.options ?? []).filter((o) => o.kind === kind).map((o) => ({ id: o.id, label: pick(o, "label", locale), action: o.action }));
  const report = hq.lastResolved?.report ? (JSON.parse(hq.lastResolved.report) as { seed: number; actions: Record<string, string>; frontBefore: number; frontAfter: number }) : null;
  const reveal = (kind: string) => {
    const rows = hq.reveal.filter((o) => o.kind === kind);
    const total = Math.max(1, rows.reduce((a, o) => a + o.votes, 0));
    return rows.map((o) => ({ ...o, pct: Math.round((o.votes / total) * 100) })).sort((a, b) => b.votes - a.votes);
  };
  const perk = nextPerk(f.chest);
  const owned = chestPerks(f.chest);
  const rank = rankOf(hq.member.renown);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-[calc(var(--header-h)+24px)] md:px-10">
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[60vh]" style={{ background: `radial-gradient(70% 60% at 50% 0%, hsl(${f.hue} 85% 40% / .35), transparent 70%)` }} />
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/war" className="text-sm text-muted hover:text-text">
            ← {pick(season, "title", locale)}
          </Link>
          <h1 className="mt-1 font-display text-3xl font-bold md:text-5xl" style={{ color: `hsl(${f.hue} 90% 75%)` }}>
            {pick(f, "name", locale)}
          </h1>
          <p className="mt-1 italic text-muted">“{pick(f, "motto", locale)}” · {fmt(w.leader, { name: f.leader })}</p>
        </div>
        <p className="rounded-2xl bg-white/6 px-4 py-2 text-sm">
          <Crown size={15} className="mr-1.5 inline text-coin" />
          {fmt(w.you, { place: hq.myPlace, rank: w.ranks[rank] })} · {fmt(w.renown, { n: hq.member.renown })}
        </p>
      </header>

      <div className="mt-6">
        <FrontLine a={{ name: pick(A, "name", locale), hue: A.hue }} b={{ name: pick(B, "name", locale), hue: B.hue }} frontA={hq.season.frontA} label={w.front} provincesLabel={fmt(w.provinces, { a: ourFront, total: WAR_PROVINCES })} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          {/* Council vote */}
          <section className={card} style={{ boxShadow: `inset 0 0 0 1px hsl(${f.hue} 80% 60% / .35)` }}>
            <h2 className="flex items-center gap-2 font-display text-xl font-bold">
              <Swords size={20} style={{ color: `hsl(${f.hue} 90% 70%)` }} /> {w.voteTitle}
              {hq.turn && <span className="ml-auto text-sm font-normal text-muted">{fmt(w.week, { n: hq.turn.number })}</span>}
            </h2>
            {!hq.turn ? (
              <p className="mt-3 text-sm text-muted">{hq.season.status === "ENDED" ? w.seasonDraw : w.noTurn}</p>
            ) : (
              <>
                <p className="mt-1 text-xs text-muted">
                  {fmt(w.closes, { date: formatDate(hq.turn.closesAt, locale) })} · {fmt(w.turnout, { n: hq.turnout })}
                </p>
                {can !== "ok" && <p className="mt-3 rounded-2xl bg-coin/10 px-4 py-3 text-sm text-coin">{can === "young" ? w.cantVoteYoung : w.cantVoteUnverified}</p>}
                <h3 className="mb-2 mt-4 font-semibold">{w.voteStrategy}</h3>
                <VoteOptions options={opts("STRATEGY")} chosen={myVote("STRATEGY")} hue={f.hue} disabled={can !== "ok"} />
                <h3 className="mb-2 mt-5 font-semibold">{fmt(w.voteDrama, { leader: f.leader })}</h3>
                <VoteOptions options={opts("DRAMA")} chosen={myVote("DRAMA")} hue={f.hue} disabled={can !== "ok"} />
                {(myVote("STRATEGY") || myVote("DRAMA")) && <p className="mt-3 text-xs text-ok">{w.yourVote}</p>}
              </>
            )}
          </section>

          {/* Episodes */}
          <section className={card}>
            <h2 className="flex items-center gap-2 font-display text-xl font-bold">
              <Film size={20} className="text-accent" /> {w.episodes}
            </h2>
            {hq.episodes.length === 0 ? (
              <p className="mt-3 text-sm text-muted">{w.noEpisodes}</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {hq.episodes.map((e) => (
                  <li key={e.id}>
                    <Link href={`/war/watch/${e.id}`} className="flex items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3 transition hover:bg-white/8">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display font-bold" style={{ background: `hsl(${f.hue} 70% 45% / .2)`, color: `hsl(${f.hue} 90% 72%)` }}>
                        {e.turnNumber}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{pick(e, "title", locale)}</span>
                        <span className="text-xs text-muted">{e.videoUrl ? w.watch : w.storyboard}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Last week's reveal */}
          {hq.lastResolved && report && (
            <section className={card}>
              <h2 className="flex items-center gap-2 font-display text-xl font-bold">
                <ScrollText size={20} className="text-accent" /> {w.lastWeek} · {fmt(w.week, { n: hq.lastResolved.number })}
              </h2>
              {(["STRATEGY", "DRAMA"] as const).map((k) => (
                <div key={k} className="mt-4 space-y-2">
                  {reveal(k).map((o, i) => (
                    <div key={o.id} className="relative overflow-hidden rounded-xl bg-surface-2 px-3 py-2 text-sm">
                      <div className="absolute inset-y-0 left-0" style={{ width: `${o.pct}%`, background: `hsl(${f.hue} 80% 55% / ${i === 0 ? 0.3 : 0.12})` }} />
                      <span className="relative flex justify-between gap-2">
                        <span className={i === 0 ? "font-semibold" : ""}>{pick(o, "label", locale)}</span>
                        <span className="tabular-nums text-muted">{fmt(w.chose, { pct: o.pct, votes: o.votes })}</span>
                      </span>
                    </div>
                  ))}
                </div>
              ))}
              <p className="mt-4 flex items-center gap-1.5 font-mono text-xs text-muted">
                <Dice5 size={14} /> {fmt(w.dice, { seed: report.seed })}
              </p>
            </section>
          )}
        </div>

        <div className="space-y-6">
          {/* Armies */}
          <section className={card}>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <Flag size={18} style={{ color: `hsl(${f.hue} 90% 70%)` }} /> {w.ourArmy}
            </h2>
            <div className="mt-3 space-y-3">
              {(["army", "supplies", "morale", "intel"] as const).map((k) => (
                <Bar key={k} label={w.stats[k]} value={f[k]} hue={f.hue} />
              ))}
            </div>
            <h2 className="mt-6 flex items-center gap-2 font-display text-lg font-bold">
              <Flag size={18} style={{ color: `hsl(${enemy.hue} 90% 70%)` }} /> {w.enemy}
              <span className="ml-auto text-xs font-normal text-muted">{est.exact ? w.enemyExact : w.enemyFuzzy}</span>
            </h2>
            <div className="mt-3 space-y-3">
              {(["army", "supplies", "morale"] as const).map((k) => (
                <Bar key={k} label={w.stats[k]} range={est[k]} hue={enemy.hue} />
              ))}
            </div>
          </section>

          {/* War chest */}
          <section className={card}>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <Coins size={18} className="text-coin" /> {w.chestTitle}
              <span className="ml-auto font-display text-coin">{formatNumber(f.chest, locale)}</span>
            </h2>
            <p className="mt-1 text-sm text-muted">{w.chestText}</p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {CHEST_PERKS.map((p) => (
                <li key={p.id} className={owned.includes(p.id) ? "text-ok" : "text-muted"}>
                  {owned.includes(p.id) ? "✓" : "○"} {w.perks[p.id]} · {formatNumber(p.coins, locale)}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">{perk ? fmt(w.nextPerk, { perk: w.perks[perk.id], coins: formatNumber(perk.coins, locale) }) : w.allPerks}</p>
            <div className="mt-3">
              <DonateForm seasonId={season.id} />
              <p className="mt-1 text-xs text-muted">{fmt(w.donateHint, { min: DONATE_MIN, max: DONATE_MAX })}</p>
            </div>
            {hq.donors.length > 0 && (
              <>
                <h3 className="mt-4 text-sm font-semibold">{w.topDonors}</h3>
                <ol className="mt-1 space-y-1 text-sm">
                  {hq.donors.map((d, i) => (
                    <li key={i} className="flex justify-between">
                      <span>{d.name}</span>
                      <span className="text-coin">{formatNumber(d.coins, locale)}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </section>

          {/* Council */}
          <section className={card}>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <Users size={18} className="text-accent" /> {w.council}
            </h2>
            <p className="mt-1 text-xs text-muted">{w.councilText}</p>
            <ol className="mt-3 space-y-2">
              {hq.council.map((m, i) => (
                <li key={m.userId} className="flex items-center gap-3 text-sm">
                  <span className="w-5 text-right tabular-nums text-muted">{i + 1}</span>
                  <Avatar name={m.user.name} hue={m.user.avatarHue} size={28} />
                  <span className="min-w-0 flex-1 truncate">{m.user.name}</span>
                  <span className="text-xs text-muted">{w.ranks[rankOf(m.renown)]}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Enlist + heroes */}
          <section className={card}>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <Swords size={18} className="text-accent" /> {w.enlistTitle}
            </h2>
            <p className="mt-1 text-sm text-muted">{fmt(w.enlistText, { faction: pick(f, "name", locale) })}</p>
            <div className="mt-3">
              <EnlistForm seasonId={season.id} price={ENLIST_PRICE} />
            </div>
            {hq.myEnlists.length > 0 && (
              <ul className="mt-3 space-y-1 text-sm">
                {hq.myEnlists.map((e) => (
                  <li key={e.id}>
                    {e.name} · <span className="text-muted">{w.enlistStatus[e.status as keyof typeof w.enlistStatus]}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted">{fmt(w.activeSoldiers, { n: hq.enlisted })}</p>
            {hq.heroes.length > 0 && (
              <>
                <h3 className="mt-4 flex items-center gap-1.5 text-sm font-semibold">
                  <Skull size={15} /> {w.heroes}
                </h3>
                <ul className="mt-1 flex flex-wrap gap-1.5">
                  {hq.heroes.map((h) => (
                    <li key={h.id} className="rounded-full bg-white/6 px-3 py-1 text-xs">
                      {h.name} · {fmt(w.fellWeek, { n: h.fellTurn ?? 0 })}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
          <Link href="/war" className={btn("ghost", "md", "w-full")}>
            <Film size={16} /> {w.chronicleTitle}
          </Link>
        </div>
      </div>
    </div>
  );
}
