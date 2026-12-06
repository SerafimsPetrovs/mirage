import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { warEpisodeAccess } from "@/lib/war";
import { CHRONICLE_PRICE, WAR_PASS_PRICE } from "@/lib/war-rules";
import { getI18n } from "@/i18n/server";
import { fmt, pick } from "@/i18n/shared";
import { btn } from "@/components/ui/button";
import { BuyPassButton, UnlockChronicleButton } from "@/components/war/war-client";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.war.metaTitle };
}

export default async function WarWatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ t, locale }, user] = await Promise.all([getI18n(), getCurrentUser()]);
  if (user?.kidsMode) notFound();
  const w = t.war;
  const a = await warEpisodeAccess(user, id);
  if (!a) notFound();
  const { ep } = a;
  const hue = ep.faction?.hue ?? 30;
  const back = ep.view === "CHRONICLE" ? "/war" : "/war/hq";
  const label = ep.view === "CHRONICLE" ? w.chronicleTitle : ep.faction ? pick(ep.faction, "name", locale) : "";

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-[calc(var(--header-h)+20px)] md:px-8">
      <Link href={back} className="text-sm text-muted hover:text-text">
        ← {w.back}
      </Link>
      <p className="mt-3 text-xs font-bold uppercase tracking-widest" style={{ color: `hsl(${hue} 90% 72%)` }}>
        {label} · {fmt(w.week, { n: ep.turnNumber })}
      </p>
      <h1 className="mt-1 font-display text-2xl font-bold md:text-4xl">{pick(ep, "title", locale)}</h1>

      {!a.ok ? (
        <div className="mt-6 rounded-3xl border border-line bg-surface p-8 text-center">
          <Lock className="mx-auto text-muted" size={28} />
          <p className="mx-auto mt-3 max-w-md text-text/85">{a.reason === "chronicle" ? w.lockedChronicle : a.reason === "login" ? w.lockedLogin : w.lockedFaction}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {a.reason === "chronicle" && user ? (
              <>
                <UnlockChronicleButton episodeId={ep.id} price={CHRONICLE_PRICE} />
                <BuyPassButton seasonId={ep.seasonId} price={WAR_PASS_PRICE} />
              </>
            ) : (
              <Link href={user ? "/war" : `/login?next=/war/watch/${ep.id}`} className={btn("primary", "md")}>
                {user ? w.chooseSide : w.loginToJoin}
              </Link>
            )}
          </div>
        </div>
      ) : ep.videoUrl ? (
        <video
          src={`/api/war/video/${ep.id}`}
          controls
          playsInline
          autoPlay
          className="mx-auto mt-6 max-h-[78vh] w-auto rounded-3xl bg-black"
          style={{ boxShadow: `0 30px 90px -30px hsl(${hue} 90% 50% / .6)` }}
        />
      ) : (
        <article className="mt-6 rounded-3xl border border-line bg-surface p-6">
          <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-coin">{w.storyboard}</p>
          <div className="space-y-3 whitespace-pre-line text-[15px] leading-relaxed text-text/90">
            {ep.script
              .split("\n")
              .filter((l) => !/^PROMPT:/i.test(l.trim()))
              .join("\n")}
          </div>
        </article>
      )}
    </div>
  );
}
