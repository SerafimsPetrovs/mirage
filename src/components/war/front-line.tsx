import { WAR_PROVINCES } from "@/lib/war-rules";

/** The war at a glance: 8 provinces between two capitals; the front moves with every battle. */
export function FrontLine({
  a,
  b,
  frontA,
  label,
  provincesLabel,
}: {
  a: { name: string; hue: number };
  b: { name: string; hue: number };
  frontA: number;
  label: string;
  provincesLabel: string;
}) {
  return (
    <div className="rounded-3xl border border-line bg-surface/70 p-4 backdrop-blur md:p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold" style={{ color: `hsl(${a.hue} 90% 72%)` }}>
          {a.name}
        </span>
        <span className="text-xs uppercase tracking-widest text-muted">{label}</span>
        <span className="text-right font-semibold" style={{ color: `hsl(${b.hue} 90% 72%)` }}>
          {b.name}
        </span>
      </div>
      <div className="flex gap-1.5" role="img" aria-label={provincesLabel}>
        {Array.from({ length: WAR_PROVINCES }, (_, i) => {
          const ours = i < frontA;
          const hue = ours ? a.hue : b.hue;
          const edge = i === frontA - 1 || i === frontA;
          return (
            <div
              key={i}
              className="relative h-10 flex-1 rounded-lg transition-colors duration-500 first:rounded-l-2xl last:rounded-r-2xl"
              style={{ background: `linear-gradient(180deg, hsl(${hue} 75% 52%), hsl(${hue} 70% 32%))`, opacity: edge ? 1 : 0.75 }}
            >
              {(i === 0 || i === WAR_PROVINCES - 1) && <span className="absolute inset-0 flex items-center justify-center text-sm">♜</span>}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-center text-xs text-muted">{provincesLabel}</p>
    </div>
  );
}
