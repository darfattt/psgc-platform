"use client";
/** DESIGN.md primitives: flat tiles (zero shadow, hairline borders), pill buttons, chips. */
import type { InsightCard } from "@/lib/types";

export function Tile({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="bg-cloud rounded-tile px-4 py-3">
      <div className="text-xs text-mute font-medium">{label}</div>
      <div className="text-[28px] font-semibold leading-tight tracking-tight">{value}</div>
      {sub != null && <div className="text-xs text-mute mt-0.5">{sub}</div>}
    </div>
  );
}

export function PillButton({
  children,
  onClick,
  variant = "primary",
  disabled,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "danger-ghost";
  disabled?: boolean;
  className?: string;
}) {
  const styles =
    variant === "primary"
      ? "bg-ink text-canvas hover:bg-charcoal"
      : variant === "secondary"
        ? "bg-cloud text-ink hover:bg-hairline-soft"
        : "bg-canvas text-sale border border-hairline hover:border-sale";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`rounded-pill px-5 py-2.5 text-[15px] font-medium transition-colors disabled:opacity-40 disabled:pointer-events-none ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function Chip({
  children,
  active,
  onClick,
}: {
  children: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-pill px-3.5 py-1.5 text-[13px] font-medium border transition-colors ${
        active ? "bg-ink text-canvas border-ink" : "bg-canvas text-ink border-hairline hover:border-ink"
      }`}
    >
      {children}
    </button>
  );
}

/** The module-level pill tab strip (dashboard, cv, platform views). */
export function TabBar<T extends string>({
  tabs,
  active,
  onSelect,
  right,
}: {
  tabs: [T, string][];
  active: T;
  onSelect: (t: T) => void;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex gap-2 flex-wrap items-center">
      {tabs.map(([t, label]) => (
        <button
          key={t}
          onClick={() => onSelect(t)}
          className={`rounded-pill px-4 py-2 text-sm font-medium transition-colors ${
            active === t ? "bg-ink text-canvas" : "bg-cloud text-mute hover:text-ink"
          }`}
        >
          {label}
        </button>
      ))}
      {right != null && <span className="ml-auto self-center">{right}</span>}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between mt-8 mb-3">
      <h2 className="text-[22px] font-semibold tracking-tight uppercase">{children}</h2>
      {right}
    </div>
  );
}

export function Kicker({ children }: { children: React.ReactNode }) {
  return <div className="text-[11px] font-semibold uppercase tracking-wide text-stone mt-4 mb-1">{children}</div>;
}

export function Insight({ card }: { card: InsightCard }) {
  const accent = card.kind === "warn" ? "border-l-sale" : card.kind === "good" ? "border-l-success" : "border-l-hairline";
  return (
    <div className={`border-l-2 ${accent} bg-cloud rounded-r-card px-3.5 py-2.5 text-sm`}>
      <span className="inline-block text-[11px] font-semibold uppercase tracking-wide text-mute mr-2">{card.tag}</span>
      {card.txt}
    </div>
  );
}

export function StatLine({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-hairline-soft text-sm">
      <span className="text-mute">{label}</span>
      <b>{value}</b>
    </div>
  );
}

/** Us-vs-them proportional bar (board + match report). */
export function VsRow({ metric, us, them, opp }: { metric: string; us: number; them: number; opp: string }) {
  const tot = us + them || 1;
  return (
    <div className="py-1.5">
      <div className="flex justify-between text-[13px] mb-1">
        <span>
          PSGC <b>{us}</b>
        </span>
        <span className="text-mute">{metric}</span>
        <span>
          <b>{them}</b> {opp}
        </span>
      </div>
      <div className="flex h-1.5 rounded-pill overflow-hidden bg-hairline-soft">
        <div className="bg-ink" style={{ width: `${(us / tot) * 100}%` }} />
        <div className="bg-stone" style={{ width: `${(them / tot) * 100}%` }} />
      </div>
    </div>
  );
}
