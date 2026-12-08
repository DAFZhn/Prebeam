import type { ReactNode } from "react";
import { cn } from "../../../utils/cn";

export const fmt = (n: number, d = 2) => (Number.isFinite(n) ? n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");

export function Card({ title, subtitle, right, children, className }: { title?: string; subtitle?: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-slate-200 bg-white shadow-sm", className)}>
      {(title || right) && (
        <header className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl bg-ink px-5 py-3 text-white">
          <div>
            {title && <h3 className="text-sm font-bold uppercase tracking-wide text-white">{title}</h3>}
            {subtitle && <p className="mt-1 text-xs text-slate-300">{subtitle}</p>}
          </div>
          {right}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Badge({ ok, children }: { ok: boolean | "info"; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide",
      ok === "info" ? "bg-slate-100 text-slate-600" : ok ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700")}>
      {children}
    </span>
  );
}

export function Kpi({ label, value, unit, sub, ok }: { label: string; value: string; unit?: string; sub?: string; ok?: boolean }) {
  return (
    <div className={cn("rounded-xl border bg-white p-4 shadow-sm", ok === undefined ? "border-slate-200" : ok ? "border-emerald-300" : "border-red-300")}>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="font-mono text-2xl font-bold text-slate-900">{value}</span>
        {unit && <span className="text-xs text-slate-500">{unit}</span>}
      </div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export function Field({ label, unit, value, onChange, step = 0.01, min, hint }: { label: string; unit?: string; value: number; onChange: (v: number) => void; step?: number; min?: number; hint?: string }) {
  return (
    <label className="block" title={hint}>
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      <span className="flex overflow-hidden rounded-lg border border-slate-300 bg-white focus-within:border-lime-dark focus-within:ring-2 focus-within:ring-lime/40">
        <input
          type="number" inputMode="decimal" step={step} min={min} value={Number.isFinite(value) ? value : ""}
          onChange={(e) => onChange(e.target.value === "" ? 0 : parseFloat(e.target.value))}
          className="w-full min-w-0 bg-transparent px-3 py-2 font-mono text-sm outline-none"
        />
        {unit && <span className="flex items-center bg-slate-50 px-2.5 text-xs text-slate-500">{unit}</span>}
      </span>
    </label>
  );
}

export function TextField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200" />
    </label>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-amber-500" />
      {label}
    </label>
  );
}

export function Grid({ cols = 3, children }: { cols?: 2 | 3 | 4; children: ReactNode }) {
  return <div className={cn("grid gap-4", cols === 2 ? "sm:grid-cols-2" : cols === 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4")}>{children}</div>;
}

export function Table({ head, rows, className }: { head: string[]; rows: ReactNode[][]; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-lg border border-slate-200", className)}>
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
          <tr>{head.map((h, i) => <th key={i} className={cn("px-3 py-2 font-semibold", i > 0 && "text-right")}>{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r, i) => (
            <tr key={i} className="hover:bg-slate-50/70">
              {r.map((c, j) => <td key={j} className={cn("px-3 py-1.5", j > 0 && "text-right font-mono")}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
