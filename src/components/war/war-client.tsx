"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Check, Crown, Eye, Flame, Handshake, Loader2, Package, Shield, Sparkles, Swords, Upload } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/shared";
import { btn, inputCls } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  buyPassAction,
  donateAction,
  enlistAction,
  joinFactionAction,
  moderateEnlistAction,
  openTurnAction,
  resolveTurnAction,
  startSeasonAction,
  unlockChronicleAction,
  setEpisodeVideoAction,
  voteAction,
  type WarResult,
} from "@/app/actions/war";

function useWarAction() {
  const { t } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (fn: () => Promise<WarResult<object>>, okText?: string, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) {
        if (r.error === "auth") {
          router.push(`/login?next=${encodeURIComponent(location.pathname)}`);
          return;
        }
        toast(t.war.errors[r.error as keyof typeof t.war.errors] ?? t.war.errors.unknown, "error");
        return;
      }
      if (okText) toast(okText);
      after?.();
      router.refresh();
    });
  return { go, pending, t };
}

export function JoinButton({ seasonId, factionKey, label, hue }: { seasonId: string; factionKey: "A" | "B"; label: string; hue: number }) {
  const { go, pending, t } = useWarAction();
  const router = useRouter();
  return (
    <button
      disabled={pending}
      onClick={() => go(() => joinFactionAction(seasonId, factionKey), t.war.toast.joined, () => router.push("/war/hq"))}
      className={btn("primary", "lg", "w-full")}
      style={{ background: `hsl(${hue} 80% 50%)`, boxShadow: `0 10px 40px -10px hsl(${hue} 90% 55% / .7)` }}
    >
      {pending ? <Loader2 className="animate-spin" size={18} /> : <Swords size={18} />} {label}
    </button>
  );
}

export const ACTION_ICONS = { ATTACK: Swords, DEFEND: Shield, RAID: Flame, SCOUT: Eye, RESUPPLY: Package, DIPLOMACY: Handshake, INTRIGUE: Sparkles } as const;

export function VoteOptions({
  options,
  chosen,
  hue,
  disabled,
}: {
  options: { id: string; label: string; action: string }[];
  chosen: string | null;
  hue: number;
  disabled: boolean;
}) {
  const { go, pending, t } = useWarAction();
  const [mine, setMine] = useState(chosen);
  return (
    <div className="grid gap-2">
      {options.map((o) => {
        const Icon = ACTION_ICONS[o.action as keyof typeof ACTION_ICONS] ?? Crown;
        const on = mine === o.id;
        return (
          <button
            key={o.id}
            disabled={pending || disabled}
            onClick={() => go(() => voteAction(o.id), t.war.toast.voted, () => setMine(o.id))}
            className={clsx(
              "flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition active:scale-[.99] disabled:opacity-60",
              on ? "border-transparent bg-white/10" : "border-line bg-surface-2 hover:bg-white/6",
            )}
            style={on ? { boxShadow: `inset 0 0 0 2px hsl(${hue} 85% 60%)` } : undefined}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: `hsl(${hue} 70% 45% / .18)`, color: `hsl(${hue} 90% 70%)` }}>
              <Icon size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{o.label}</span>
              {o.action && (
                <span className="block text-xs text-muted">
                  {t.war.actions[o.action as keyof typeof t.war.actions]} · {t.war.actionHints[o.action as keyof typeof t.war.actionHints]}
                </span>
              )}
            </span>
            {on && <Check size={18} style={{ color: `hsl(${hue} 90% 70%)` }} />}
          </button>
        );
      })}
    </div>
  );
}

export function DonateForm({ seasonId }: { seasonId: string }) {
  const { go, pending, t } = useWarAction();
  const [amount, setAmount] = useState(100);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {[50, 100, 500].map((n) => (
        <button key={n} onClick={() => setAmount(n)} className={btn(amount === n ? "coin" : "glass", "sm")}>
          {n}
        </button>
      ))}
      <input
        type="number"
        min={10}
        max={5000}
        value={amount}
        onChange={(e) => setAmount(Number(e.target.value))}
        className={clsx(inputCls, "h-9 w-24 rounded-xl px-3 text-sm")}
        aria-label={t.war.donate}
      />
      <button disabled={pending} onClick={() => go(() => donateAction(seasonId, amount), t.war.toast.donated)} className={btn("coin", "sm")}>
        {pending && <Loader2 className="animate-spin" size={15} />} {t.war.donate}
      </button>
    </div>
  );
}

export function EnlistForm({ seasonId, price }: { seasonId: string; price: number }) {
  const { go, pending, t } = useWarAction();
  const [name, setName] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        go(() => enlistAction(seasonId, name), t.war.toast.enlisted, () => setName(""));
      }}
      className="flex gap-2"
    >
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder={t.war.enlistPlaceholder} className={clsx(inputCls, "h-11")} />
      <button disabled={pending || !name.trim()} className={btn("primary", "md")}>
        {fmt(t.war.enlistCta, { price })}
      </button>
    </form>
  );
}

export function UnlockChronicleButton({ episodeId, price }: { episodeId: string; price: number }) {
  const { go, pending, t } = useWarAction();
  return (
    <button disabled={pending} onClick={() => go(() => unlockChronicleAction(episodeId), t.war.toast.unlocked)} className={btn("coin", "sm")}>
      {fmt(t.war.unlockFor, { price })}
    </button>
  );
}

export function BuyPassButton({ seasonId, price }: { seasonId: string; price: number }) {
  const { go, pending, t } = useWarAction();
  return (
    <button disabled={pending} onClick={() => go(() => buyPassAction(seasonId), t.war.toast.pass)} className={btn("vip", "md")}>
      <Crown size={17} /> {fmt(t.war.buyPass, { price })}
    </button>
  );
}

// ---------------------------------------------------------------- admin

export function AdminWarButton({ kind, id, label }: { kind: "start" | "resolve" | "open"; id: string; label: string }) {
  const { go, pending, t } = useWarAction();
  const fn = kind === "start" ? startSeasonAction : kind === "resolve" ? resolveTurnAction : openTurnAction;
  return (
    <div>
      <button disabled={pending} onClick={() => go(() => fn(id))} className={btn(kind === "resolve" ? "danger" : "primary", "md")}>
        {pending && <Loader2 className="animate-spin" size={16} />} {label}
      </button>
      {pending && kind !== "open" && <p className="mt-2 text-xs text-muted">{t.war.admin.resolving}</p>}
    </div>
  );
}

export function EnlistModeration({ id }: { id: string }) {
  const { go, pending, t } = useWarAction();
  return (
    <span className="flex gap-2">
      <button disabled={pending} onClick={() => go(() => moderateEnlistAction(id, true))} className={btn("glass", "sm")}>
        {t.war.admin.approve}
      </button>
      <button disabled={pending} onClick={() => go(() => moderateEnlistAction(id, false))} className={btn("danger", "sm")}>
        {t.war.admin.reject}
      </button>
    </span>
  );
}

export function VideoUpload({ episodeId }: { episodeId: string }) {
  const { go, pending, t } = useWarAction();
  return (
    <label className={btn("glass", "sm", "cursor-pointer")}>
      {pending ? <Loader2 className="animate-spin" size={15} /> : <Upload size={15} />} {t.war.admin.upload}
      <input
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const v = document.createElement("video");
          v.preload = "metadata";
          v.onloadedmetadata = () => {
            const duration = Math.round(v.duration || 0);
            URL.revokeObjectURL(v.src);
            go(async () => {
              const fd = new FormData();
              fd.set("kind", "video");
              fd.set("file", file);
              const res = await fetch("/api/studio/upload", { method: "POST", body: fd });
              const j = (await res.json().catch(() => ({}))) as { ref?: string };
              if (!j.ref) return { ok: false, error: "unknown" };
              return setEpisodeVideoAction(episodeId, j.ref, duration);
            });
          };
          v.src = URL.createObjectURL(file);
        }}
      />
    </label>
  );
}
