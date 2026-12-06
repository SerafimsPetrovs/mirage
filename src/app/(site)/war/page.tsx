import type { Metadata } from "next";
import Link from "next/link";
import { Crown, Film, Lock, Scale, ShieldCheck, Swords } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getWarPage } from "@/lib/war";
import { CHRONICLE_FREE_DAYS, CHRONICLE_PRICE, WAR_PASS_PRICE, WAR_PROVINCES } from "@/lib/war-rules";
import { getI18n } from "@/i18n/server";
import { fmt, formatNumber, pick, plural } from "@/i18n/shared";
import { btn } from "@/components/ui/button";
import { BuyPassButton, JoinButton, UnlockChronicleButton } from "@/components/war/war-client";
import { FrontLine } from "@/components/war/front-line";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.war.metaTitle, description: t.war.heroSub };
}

export default async function WarPage() {
  const [{ t, locale }, user] = await Promise.all([getI18n(), getCurrentUser()]);
  const w = t.war;
  const data = await getWarPage(user && !user.kidsMode ? user.id : null);
  if (!data) {
    return <p className="mx-auto max-w-xl px-4 pt-[calc(var(--header-h)+48px)] text-center text-muted">{w.errors.NO_SEASON}</p>;
  }
  const { season, member, memberCount, chronicles, pass, unlocked } = data;
  const [A, B] = season.factions;
  const now = new Date();
  const freeInDays = (d: Date) => Math.max(0, Math.ceil((d.getTime() + CHRONICLE_FREE_DAYS * 86400_000 - now.getTime()) / 86400_000));
  const winner = season.winnerKey ? season.factions.find((f) => f.key === season.winnerKey) : null;

  return (
    <div className="pb-16">
      {/* Hero: two banners split by a river */}
      <section className="relative overflow-hidden pt-[calc(var(--header-h)+28px)]">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 opacity-70"
          style={{
            background: `radial-gradient(60% 80% at 0% 30%, hsl(${A.hue} 80% 40% / .45), transparent 70%), radial-gradient(60% 80% at 100% 30%, hsl(${B.hue} 85% 42% / .45), transparent 70%), linear-gradient(180deg, transparent 60%, var(--bg))`,
          }}
        />
        <div className="mx-auto max-w-5xl px-4 md:px-10">
          <p className="flex items-center gap-2 text-sm font-semibold text-muted">
            <Swords size={17} className="text-accent" /> {w.kicker}
          </p>
          <h1 className="mt-3 font-display text-4xl font-bold leading-[1.05] md:text-7xl">{pick(season, "title", locale)}</h1>
          <p className="mt-4 max-w-2xl text-lg text-text/85">{w.heroSub}</p>
          {winner !== undefined && season.status === "ENDED" && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-white/8 px-4 py-2 font-semibold">
              <Crown size={18} className="text-coin" /> {winner ? fmt(w.seasonEnded, { name: pick(winner, "name", locale) }) : w.seasonDraw}
            </p>
          )}

          <div className="mt-8">
            <FrontLine a={{ name: pick(A, "name", locale), hue: A.hue }} b={{ name: pick(B, "name", locale), hue: B.hue }} frontA={season.frontA} label={w.front} provincesLabel={fmt(w.provinces, { a: season.frontA, total: WAR_PROVINCES })} />
          </div>

          {/* Choose a side */}
          <h2 className="mt-10 font-display text-2xl font-bold">{member ? w.yourSide : w.chooseSide}</h2>
          {!member && <p className="mt-1 text-sm text-muted">{w.sideLocked}</p>}
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {[A, B].map((f) => {
              const n = memberCount.get(f.id) ?? 0;
              const mine = member?.factionId === f.id;
              return (
                <article
                  key={f.id}
                  className="relative overflow-hidden rounded-3xl border border-line bg-surface p-6"
                  style={{ boxShadow: mine ? `inset 0 0 0 2px hsl(${f.hue} 85% 60%)` : undefined }}
                >
                  <div aria-hidden className="absolute -right-10 -top-10 h-40 w-40 rounded-full blur-3xl" style={{ background: `hsl(${f.hue} 90% 50% / .35)` }} />
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: `hsl(${f.hue} 90% 72%)` }}>
                    {f.key === "A" ? "◆ Blue" : "◆ Red"}
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-bold">{pick(f, "name", locale)}</h3>
                  <p className="mt-1 italic text-muted">“{pick(f, "motto", locale)}”</p>
                  <p className="mt-3 text-sm text-text/80">{fmt(w.leader, { name: f.leader })}</p>
                  <p className="mt-1 text-sm text-muted">
                    {formatNumber(n, locale)} {plural(n, w.soldiers, locale)}
                  </p>
                  <div className="mt-5">
                    {mine ? (
                      <Link href="/war/hq" className={btn("secondary", "lg", "w-full")}>
                        {w.openHq}
                      </Link>
                    ) : member || season.status !== "ACTIVE" ? null : user ? (
                      <JoinButton seasonId={season.id} factionKey={f.key as "A" | "B"} hue={f.hue} label={fmt(w.joinCta, { name: pick(f, "name", locale) })} />
                    ) : (
                      <Link href="/login?next=/war" className={btn("glass", "lg", "w-full")}>
                        {w.loginToJoin}
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <div className="mx-auto mt-14 max-w-5xl space-y-14 px-4 md:px-10">
        {/* How it works */}
        <section id="how" className="scroll-mt-24">
          <h2 className="font-display text-2xl font-bold">{w.howTitle}</h2>
          <ol className="mt-5 grid gap-3 md:grid-cols-4">
            {w.how.map((s, i) => (
              <li key={i} className="rounded-3xl border border-line bg-surface p-5">
                <span className="font-display text-3xl font-bold text-accent">{i + 1}</span>
                <h3 className="mt-2 font-semibold">{s.t}</h3>
                <p className="mt-1 text-sm text-muted">{s.d}</p>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex gap-4 rounded-3xl border border-coin/25 bg-coin/5 p-5">
            <Scale className="mt-0.5 shrink-0 text-coin" size={22} />
            <div>
              <h3 className="font-semibold text-coin">{w.rulesTitle}</h3>
              <p className="mt-1 text-sm text-text/80">{w.rulesText}</p>
            </div>
          </div>
        </section>

        {/* Chronicle */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
                <Film size={22} className="text-accent" /> {w.chronicleTitle}
              </h2>
              <p className="mt-1 text-sm text-muted">{w.chronicleSub}</p>
            </div>
            {user && !user.kidsMode &&
              (pass ? (
                <span className="inline-flex items-center gap-2 rounded-2xl bg-vip/15 px-4 py-2 text-sm font-semibold text-vip">
                  <ShieldCheck size={17} /> {w.passOwned}
                </span>
              ) : (
                <div className="text-right">
                  <BuyPassButton seasonId={season.id} price={WAR_PASS_PRICE} />
                  <p className="mt-1 text-xs text-muted">{w.passText}</p>
                </div>
              ))}
          </div>
          {chronicles.length === 0 ? (
            <p className="mt-5 rounded-3xl border border-dashed border-line p-6 text-center text-sm text-muted">{w.chronicleEmpty}</p>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {chronicles.map((c) => {
                const days = freeInDays(c.publishedAt!);
                const open = days === 0 || pass || unlocked.has(c.id) || user?.role === "ADMIN";
                return (
                  <article key={c.id} className="flex flex-col rounded-3xl border border-line bg-surface p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">{fmt(w.chronicleWeek, { n: c.turnNumber })}</p>
                    <h3 className="mt-1 font-display text-lg font-semibold">{pick(c, "title", locale)}</h3>
                    <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                      {open ? (
                        <Link href={`/war/watch/${c.id}`} className={btn("primary", "sm")}>
                          <Film size={15} /> {w.watch}
                        </Link>
                      ) : user ? (
                        <UnlockChronicleButton episodeId={c.id} price={CHRONICLE_PRICE} />
                      ) : (
                        <Link href="/login?next=/war" className={btn("glass", "sm")}>
                          <Lock size={14} /> {w.loginToJoin}
                        </Link>
                      )}
                      <span className="text-xs text-muted">{days === 0 ? w.free : fmt(w.freeIn, { days })}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
