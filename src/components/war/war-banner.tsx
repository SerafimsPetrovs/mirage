import Link from "next/link";
import { Info, Play, Swords } from "lucide-react";
import type { getWarBanner } from "@/lib/war";
import type { Dict } from "@/i18n/ru";
import { fmt, formatNumber, pick, type Locale } from "@/i18n/shared";
import { btn } from "@/components/ui/button";
import { WAR_PROVINCES } from "@/lib/war-rules";

type Banner = NonNullable<Awaited<ReturnType<typeof getWarBanner>>>;

/** Key art: the frozen North and the copper South split by the river Sorna. Pure SVG, no assets needed. */
function KeyArt({ blue, red }: { blue: number; red: number }) {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="wb-sky-n" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={`hsl(${blue} 60% 8%)`} />
          <stop offset="1" stopColor={`hsl(${blue} 55% 22%)`} />
        </linearGradient>
        <linearGradient id="wb-sky-s" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={`hsl(${red} 55% 7%)`} />
          <stop offset="1" stopColor="hsl(22 75% 28%)" />
        </linearGradient>
        <linearGradient id="wb-river" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".0" />
          <stop offset=".55" stopColor="#ffd7a0" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity=".0" />
        </linearGradient>
        <radialGradient id="wb-moon" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#eaf2ff" />
          <stop offset=".6" stopColor="#bcd3ff" stopOpacity=".5" />
          <stop offset="1" stopColor="#bcd3ff" stopOpacity="0" />
        </radialGradient>
        <filter id="wb-blur">
          <feGaussianBlur stdDeviation="2" />
        </filter>
      </defs>
      {/* skies */}
      <path d="M0 0 H860 L760 900 H0 Z" fill="url(#wb-sky-n)" />
      <path d="M860 0 H1600 V900 H760 Z" fill="url(#wb-sky-s)" />
      <circle cx="420" cy="170" r="120" fill="url(#wb-moon)" opacity=".55" />
      <circle cx="1270" cy="210" r="160" fill="hsl(28 95% 55%)" opacity=".16" />
      {/* North: jagged snowy peaks */}
      <path d="M0 560 L120 380 L210 470 L330 300 L450 460 L560 340 L700 520 L790 470 L780 900 H0 Z" fill={`hsl(${blue} 35% 14%)`} />
      <path d="M330 300 L372 360 L350 352 L330 378 L305 350 L292 356 Z M120 380 L150 425 L132 418 L118 438 L102 410 Z M560 340 L596 392 L574 386 L558 404 L540 380 Z" fill="#dbe8ff" opacity=".85" />
      <path d="M0 690 L180 610 L380 660 L560 600 L770 650 L760 900 H0 Z" fill={`hsl(${blue} 40% 9%)`} />
      {/* South: soft dunes */}
      <path d="M800 600 Q960 500 1120 570 T1420 540 T1600 560 V900 H780 Z" fill="hsl(18 45% 16%)" />
      <path d="M790 700 Q1000 620 1200 680 T1600 650 V900 H770 Z" fill={`hsl(${red} 45% 9%)`} />
      {/* the river */}
      <path d="M860 0 C 830 300, 800 520, 760 900" stroke="url(#wb-river)" strokeWidth="10" fill="none" filter="url(#wb-blur)" />
      {/* camps: cold fires on the left, copper lanterns on the right */}
      {[140, 230, 300, 395, 470, 560, 640].map((x, i) => (
        <circle key={`b${x}`} cx={x} cy={735 + (i % 3) * 18} r={3 + (i % 2)} fill={`hsl(${blue} 95% 75%)`} opacity=".9" className="motion-safe:animate-[tv-blink_3s_ease-in-out_infinite]" style={{ animationDelay: `${i * 0.37}s` }} />
      ))}
      {[900, 980, 1050, 1130, 1210, 1290, 1370, 1450, 1520].map((x, i) => (
        <circle key={`r${x}`} cx={x} cy={725 + (i % 3) * 16} r={3 + (i % 2)} fill="hsl(36 100% 62%)" opacity=".95" className="motion-safe:animate-[tv-blink_2.6s_ease-in-out_infinite]" style={{ animationDelay: `${i * 0.29}s` }} />
      ))}
      {/* banners */}
      <g transform="translate(700 420)">
        <rect x="0" y="0" width="5" height="190" fill="#9aa7bb" />
        <path d="M5 6 H105 L92 52 L105 98 H5 Z" fill={`hsl(${blue} 75% 45%)`} />
        <text x="50" y="66" textAnchor="middle" fontSize="40" fill="#fff">❄</text>
      </g>
      <g transform="translate(1020 450)">
        <rect x="0" y="0" width="5" height="180" fill="#b08a5a" />
        <path d="M5 6 H105 L92 52 L105 98 H5 Z" fill={`hsl(${red} 75% 45%)`} />
        <circle cx="52" cy="52" r="20" fill="none" stroke="hsl(42 90% 60%)" strokeWidth="5" />
      </g>
    </svg>
  );
}

/** Netflix-style hero for the flagship war series. Server component. */
export function WarBanner({ b, t, locale, compact = false }: { b: Banner; t: Dict; locale: Locale; compact?: boolean }) {
  const w = t.war;
  const [A, B] = b.factions;
  const total = Math.max(1, A.members + B.members);
  const member = b.factions.find((f) => f.id === b.memberFactionId);
  return (
    <section className={compact ? "relative h-[78svh] min-h-[520px] w-full overflow-hidden md:h-[62vh] md:max-h-[640px]" : "relative h-[82svh] min-h-[560px] w-full overflow-hidden md:h-[88vh] md:max-h-[860px]"}>
      <KeyArt blue={A.hue} red={B.hue} />
      {b.trailer && <video src="/api/war/trailer" autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" />}
      {/* snow on the left, embers on the right */}
      <div aria-hidden className="pointer-events-none absolute inset-0 motion-reduce:hidden">
        {Array.from({ length: 18 }, (_, i) => (
          <span
            key={i}
            className="absolute top-[-4%] block rounded-full animate-[war-fall_linear_infinite]"
            style={{
              left: `${(i * 53) % 100}%`,
              width: i % 3 ? 3 : 5,
              height: i % 3 ? 3 : 5,
              background: (i * 53) % 100 < 50 ? "rgba(225,236,255,.75)" : "hsl(30 100% 62%)",
              animationDuration: `${7 + (i % 5) * 2}s`,
              animationDelay: `${-(i * 0.9)}s`,
            }}
          />
        ))}
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/35 to-bg/5" />
      <div className="absolute inset-0 hidden bg-gradient-to-r from-bg/90 via-bg/35 to-transparent md:block" />

      <div className="absolute inset-x-0 bottom-0 px-4 pb-12 md:bottom-[10%] md:max-w-[min(760px,60vw)] md:px-10 md:pb-0">
        <p className="mb-3 flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[.2em]">
          <span className="rounded-md bg-accent px-2 py-1 text-white">{w.banner.badge}</span>
          <span className="text-white/70">{fmt(w.banner.season, { n: b.week })}</span>
        </p>
        <h1 className="font-display text-[44px] font-bold uppercase leading-[.95] tracking-tight drop-shadow-[0_6px_30px_rgba(0,0,0,.6)] md:text-[88px]">
          {pick(b.season, "title", locale)}
        </h1>
        <p className="mt-3 max-w-xl text-[15px] text-white/85 md:mt-4 md:text-xl">{w.banner.tagline}</p>

        {/* who is winning the crowd */}
        <div className="mt-5 max-w-md">
          <div className="flex justify-between text-xs font-semibold">
            <span style={{ color: `hsl(${A.hue} 90% 75%)` }}>
              {pick(A, "name", locale)} · {formatNumber(A.members, locale)}
            </span>
            <span style={{ color: `hsl(${B.hue} 90% 72%)` }}>
              {formatNumber(B.members, locale)} · {pick(B, "name", locale)}
            </span>
          </div>
          <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-white/10" role="img" aria-label={fmt(w.provinces, { a: b.season.frontA, total: WAR_PROVINCES })}>
            <div style={{ width: `${(A.members / total) * 100}%`, background: `hsl(${A.hue} 85% 58%)` }} />
            <div className="flex-1" style={{ background: `hsl(${B.hue} 85% 55%)` }} />
          </div>
          <p className="mt-2 text-xs text-white/60">
            {fmt(w.banner.enlisted, { n: formatNumber(A.members + B.members, locale) })}
            {b.voteLeft && <> · {fmt(w.banner.closesIn, { d: b.voteLeft.days, h: b.voteLeft.hours })}</>}
          </p>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {member ? (
            <>
              {b.lastEpisode && (
                <Link href={`/war/watch/${b.lastEpisode.id}`} className={btn("secondary", "lg")}>
                  <Play size={20} fill="currentColor" /> {fmt(w.banner.watchWeek, { n: b.lastEpisode.turnNumber })}
                </Link>
              )}
              <Link href="/war/hq" className={btn("glass", "lg")}>
                <Swords size={19} /> {w.banner.vote}
              </Link>
            </>
          ) : (
            <>
              <Link href="/war" className={btn("secondary", "lg")}>
                <Swords size={20} /> {w.chooseSide}
              </Link>
              <Link href="/war#how" className={btn("glass", "lg")}>
                <Info size={19} /> {w.howTitle}
              </Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
