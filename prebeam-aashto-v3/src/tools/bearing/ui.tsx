import { useEffect, useState, type ReactNode } from "react";
import { cn } from "../../utils/cn";

/** Campo numérico que acepta texto intermedio ("0.", "-") sin perder el cursor */
export function NumField({
  label, unit, value, onChange, step = "any", hint, min, w = "w-full",
}: { label: string; unit?: string; value: number; onChange: (v: number) => void; step?: string; hint?: string; min?: number; w?: string }) {
  const [txt, setTxt] = useState(String(value));
  const [focus, setFocus] = useState(false);
  useEffect(() => { if (!focus) setTxt(Number.isFinite(value) ? String(value) : ""); }, [value, focus]);
  return (
    <label className={cn("block", w)} title={hint}>
      <span className="mb-1 flex items-baseline justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-600">
        <span className="truncate">{label}</span>
        {unit && <span className="font-mono text-[10px] font-normal normal-case text-neutral-400">{unit}</span>}
      </span>
      <input
        type="number" inputMode="decimal" step={step} min={min} value={txt}
        onFocus={() => setFocus(true)}
        onBlur={() => { setFocus(false); const n = parseFloat(txt); if (!Number.isFinite(n)) setTxt(String(value)); }}
        onChange={(e) => { setTxt(e.target.value); const n = parseFloat(e.target.value); if (Number.isFinite(n)) onChange(n); else if (e.target.value === "") onChange(0); }}
        className="h-9 w-full rounded-md border border-neutral-300 bg-white px-2.5 font-mono text-sm text-ink outline-none transition focus:border-ink focus:ring-2 focus:ring-lime/70"
      />
    </label>
  );
}

export function TextField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-neutral-600">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-full rounded-md border border-neutral-300 bg-white px-2.5 text-sm outline-none transition focus:border-ink focus:ring-2 focus:ring-lime/70" />
    </label>
  );
}

export function SelectField<T extends string | number>({
  label, value, onChange, options,
}: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-neutral-600">{label}</span>
      <select
        value={String(value)}
        onChange={(e) => { const o = options.find((x) => String(x.value) === e.target.value); if (o) onChange(o.value); }}
        className="h-9 w-full rounded-md border border-neutral-300 bg-white px-2 text-sm outline-none transition focus:border-ink focus:ring-2 focus:ring-lime/70"
      >
        {options.map((o) => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-neutral-300 bg-white px-2.5 py-2" title={hint}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#121412]" />
      <span className="text-[13px] leading-tight">{label}</span>
    </label>
  );
}

export function Section({ title, tag, children, defaultOpen = true }: { title: string; tag?: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="overflow-hidden rounded-lg border border-neutral-300 bg-bone-2/60">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between bg-ink px-3.5 py-2.5 text-left text-bone">
        <span className="flex items-center gap-2.5">
          <span className="h-2 w-2 rotate-45 bg-lime" />
          <span className="text-[13px] font-bold uppercase tracking-wider">{title}</span>
        </span>
        <span className="flex items-center gap-3">
          {tag && <span className="font-mono text-[10px] text-neutral-400">{tag}</span>}
          <span className={cn("font-mono text-xs text-lime transition", open ? "rotate-90" : "")}>▸</span>
        </span>
      </button>
      {open && <div className="grid grid-cols-2 gap-3 p-3.5">{children}</div>}
    </section>
  );
}

export function Stat({ label, value, unit, sub, tone = "slate" }: { label: string; value: string; unit?: string; sub?: string; tone?: "slate" | "green" | "red" | "amber" | "lime" }) {
  const bar = { slate: "bg-neutral-400", green: "bg-emerald-500", red: "bg-red-500", amber: "bg-amber-500", lime: "bg-lime" }[tone];
  return (
    <div className="relative overflow-hidden rounded-lg border border-neutral-300 bg-white p-3.5">
      <span className={cn("absolute inset-y-0 left-0 w-1", bar)} />
      <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">{label}</div>
      <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
        <span className={cn("font-mono font-semibold leading-tight break-words min-w-0",String(value).length>=7?"text-base sm:text-lg":"text-xl sm:text-2xl")}>{value}</span>
        {unit && <span className="font-mono text-xs text-neutral-500">{unit}</span>}
      </div>
      {sub && <div className="mt-1.5 font-mono text-[11px] leading-snug text-neutral-500">{sub}</div>}
    </div>
  );
}

export function Badge({ ok, children }: { ok: boolean; children?: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase", ok ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800")}>
      {children ?? (ok ? "Cumple" : "No cumple")}
    </span>
  );
}

export function DcBar({ dc }: { dc: number }) {
  const v = isFinite(dc) ? dc : 2;
  const pct = Math.min(100, (v / 1.25) * 100);
  const color = v > 1 ? "bg-red-500" : v > 0.9 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className="relative h-2 w-full min-w-[70px] overflow-hidden rounded-full bg-neutral-200">
      <div className={cn("h-full rounded-full", color)} style={{ width: `${pct}%` }} />
      <div className="absolute inset-y-0 w-px bg-ink/70" style={{ left: "80%" }} />
    </div>
  );
}

export const f = (v: number, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : v === Infinity ? "∞" : "—");
