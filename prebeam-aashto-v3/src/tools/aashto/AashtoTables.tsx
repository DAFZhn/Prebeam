import type { ReactNode } from "react";
import { Badge } from "../../components/ui";
import { StatusBadge } from "../../components/ResultsTable";
import { cn } from "../../utils/cn";
import type { AashtoResult, AashtoRow, FlexStatus } from "./engine";
import { f2, kindName } from "./format";

interface Col<T> { h: string; get: (r: T, i: number) => ReactNode; cls?: (r: T) => string; align?: "l" | "r" | "c"; title?: string }
function Grid<T extends AashtoRow>({ cols, rows, rowCls, maxH = 640 }: { cols: Col<T>[]; rows: T[]; rowCls?: (r: T) => string; maxH?: number }) {
  return <div className="scroll-thin overflow-auto" style={{ maxHeight: maxH }}><table className="data-table font-mono">
    <thead><tr>{cols.map((c, i) => <th key={c.h} title={c.title ?? c.h} className={cn(i === 0 && "sticky left-0 z-30 bg-[#191c16] text-left", c.align === "r" && "text-right", c.align === "c" && "text-center")}>{c.h}</th>)}</tr></thead>
    <tbody>{rows.map((r, k) => <tr key={k} className={rowCls?.(r)}>{cols.map((c, i) => <td key={c.h} className={cn(i === 0 && "sticky left-0 z-10 border-r border-[#dfe2d7] bg-inherit text-left font-semibold", c.align === "r" && "text-right", c.align === "c" && "text-center font-sans", c.cls?.(r))}>{c.get(r, k)}</td>)}</tr>)}</tbody>
  </table></div>;
}
function Head({ title, sub, right, dark }: { title: string; sub?: string; right?: ReactNode; dark?: boolean }) {
  return <div className={cn("flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3", dark ? "border-[#111310] bg-[#191c16] text-white" : "border-[#dfe2d7]")}>
    <div><h3 className="text-xs font-extrabold uppercase tracking-[.05em]">{title}</h3>{sub && <p className={cn("mt-1 text-[10px]", dark ? "font-mono text-[9px] text-white/45" : "text-slate-500")}>{sub}</p>}</div>{right}
  </div>;
}
const Foot = ({ children }: { children: ReactNode }) => <p className="border-t border-[#dfe2d7] bg-[#f4f5ee] px-4 py-2 font-mono text-[9px] leading-relaxed text-slate-500">{children}</p>;
const tag = (r: AashtoRow) => r.isSupport ? "APOYO" : r.isCritical ? "dv" : r.isMid ? "CL" : "";
const XCell = (r: AashtoRow) => <>{f2(r.x)} <span className="font-sans text-[8px] font-bold text-slate-400">{tag(r)}</span></>;

function FlexBadge({ s }: { s: FlexStatus }) { return <Badge tone={s === "fail" ? "red" : s === "ok" ? "green" : "slate"}>{s === "fail" ? "No cumple" : s === "ok" ? "Cumple" : "Sin demanda"}</Badge>; }
const dcCls = (v: number) => (v > 1.0001 ? "font-bold text-[#b52e0d]" : v > 0.9 ? "text-[#896507]" : "");

/* ---------- factores de distribución ---------- */
export function DistributionTable({ res }: { res: AashtoResult }) {
  const d = res.df, inp = res.inp;
  const items: [string, string, string, string][] = [
    ["Momento · un carril", f2(d.int.m1, 3), f2(d.ext.lever, 3), "int.: 0.06 + (S/14)^0.4 (S/L)^0.3 (Kg/12Lts³)^0.1 · ext.: regla de la palanca × 1.2"],
    ["Momento · dos o más carriles", f2(d.int.m2, 3), f2(d.ext.m2, 3), "int.: 0.075 + (S/9.5)^0.6 (S/L)^0.2 (Kg/12Lts³)^0.1 · ext.: e·g, e = 0.77 + de/9.1"],
    ["Momento · cuerpo rígido", "—", d.ext.rigid > 0 ? f2(d.ext.rigid, 3) : "omitido", "C4.6.2.2.2d: NL/Nb + Xext·Σe/Σx²"],
    ["Cortante · un carril", f2(d.int.v1, 3), f2(d.ext.v1, 3), "int.: 0.36 + S/25 · ext.: regla de la palanca × 1.2"],
    ["Cortante · dos o más carriles", f2(d.int.v2, 3), f2(d.ext.v2, 3), "int.: 0.2 + S/12 − (S/35)² · ext.: e·g, e = 0.6 + de/10"],
  ];
  return <div className="card overflow-hidden">
    <Head title="Factores de distribución de carga viva" sub={`Vigas prefabricadas con losa colada en sitio (tipo k) · ${d.nLanes} carril(es) de diseño · Kg = ${f2(d.Kg, 0)} in⁴`}
      right={<div className="flex gap-2"><Badge tone="blue">Rige: viga {kindName(res.kind)}</Badge>{inp.skew > 0 && <Badge tone="amber">Esviaje {inp.skew}°</Badge>}</div>} />
    <div className="scroll-thin overflow-auto"><table className="data-table font-mono"><thead><tr><th className="text-left">Caso</th><th className="text-right">Interior</th><th className="text-right">Exterior</th><th className="text-left">Expresión (AASHTO LRFD)</th></tr></thead>
      <tbody>{items.map(([a, b, c, e]) => <tr key={a}><td className="font-sans font-semibold">{a}</td><td className="text-right">{b}</td><td className="text-right">{c}</td><td className="font-sans text-[10px] text-slate-500">{e}</td></tr>)}
        <tr className="row-critical"><td className="font-sans font-bold">g momento · gobernante</td><td className="text-right font-bold">{f2(d.int.mGov, 3)}</td><td className="text-right font-bold">{f2(d.ext.mGov, 3)}</td><td className="font-sans text-[10px] text-slate-500">int.: {d.int.mGovLabel} · ext.: {d.ext.mGovLabel}</td></tr>
        <tr className="row-critical"><td className="font-sans font-bold">g cortante · gobernante</td><td className="text-right font-bold">{f2(d.int.vGov, 3)}</td><td className="text-right font-bold">{f2(d.ext.vGov, 3)}</td><td className="font-sans text-[10px] text-slate-500">int.: {d.int.vGovLabel} · ext.: {d.ext.vGovLabel}</td></tr>
        <tr><td className="font-sans font-semibold">g fatiga (un carril, sin 1.2)</td><td className="text-right">{f2(d.int.fat, 3)}</td><td className="text-right">{f2(d.ext.fat, 3)}</td><td className="font-sans text-[10px] text-slate-500">§3.6.1.4.3b</td></tr>
      </tbody></table></div>
    <Foot>S = {f2(inp.S, 2)} ft · L = {f2(inp.L, 1)} ft · ts = {f2(inp.ts, 1)} in · n = {f2(d.n, 3)} · eg = {f2(d.eg, 2)} in · de = {f2(d.de, 2)} ft · factor de esviaje: momento {f2(d.skewM, 3)}, cortante {f2(d.skewV, 3)}.
      {res.compare.length > 1 && <> Utilización · {res.compare.map((c) => `${kindName(c.kind)}: ${f2(c.util, 2)}`).join(" · ")}.</>}</Foot>
  </div>;
}

/* ---------- propiedades ---------- */
export function PropertiesCard({ res }: { res: AashtoResult }) {
  const s = res.sec, m = res.mat, l = res.loads, inp = res.inp;
  const cell = (label: string, v: string, u: string) => <div key={label} className="border-b border-r border-[#e3e6db] p-3"><div className="text-[8px] font-bold uppercase tracking-wide text-slate-400">{label}</div><div className="mt-2 font-mono text-sm font-semibold">{v}<span className="ml-1 text-[8px] font-normal text-slate-400">{u}</span></div></div>;
  const groups: [string, ReactNode[]][] = [
    ["Materiales y pretensado", [cell("Ec viga", f2(m.Eg, 0), "ksi"), cell("Ec losa", f2(m.Ed, 0), "ksi"), cell("n = Ed/Ec", f2(m.n, 3), "—"), cell("fr = 0.24√f'c", f2(m.fr, 3), "ksi"),
      cell("fpi", f2(m.fpi, 1), "ksi"), cell("fpe", f2(m.fpe, 1), "ksi"), cell("Pe", f2(m.Pe, 0), "kip"), cell("Longitud transf.", f2(m.lt, 1), "in")]],
    ["Sección simple (viga)", [cell("Ag", f2(s.Ag, 0), "in²"), cell("Ig", f2(s.Ig, 0), "in⁴"), cell("yb", f2(s.yb, 2), "in"), cell("yt", f2(s.yt, 2), "in"), cell("Sb", f2(s.Sb, 0), "in³"), cell("St", f2(s.St, 0), "in³")]],
    [`Sección compuesta · viga ${kindName(res.kind)}`, [cell("b efectivo", f2(s.bEff, 1), "in"), cell("b transformado", f2(s.bTr, 1), "in"), cell("Ac", f2(s.Ac, 0), "in²"), cell("Ic", f2(s.Ic, 0), "in⁴"), cell("ybc", f2(s.ybc, 2), "in"), cell("Sbc", f2(s.Sbc, 0), "in³"), cell("H total", f2(s.H, 1), "in")]],
    ["Cargas permanentes por viga", [cell("Viga DC1", f2(l.wGirder, 3), "k/ft"), cell("Losa", f2(l.wSlab, 3), "k/ft"), cell("Acartelamiento", f2(l.wHaunch, 3), "k/ft"), cell("Barreras DC3", f2(l.wBarrier, 3), "k/ft"), cell("Superficie DW", f2(l.wDW, 3), "k/ft"), cell("Diafragma", f2(l.Pdia, 2), "kip"), cell("Ancho tributario", f2(l.slabTrib, 2), "ft"), cell("IM", `${f2(inp.IM, 0)}`, "%")]],
  ];
  return <div className="card overflow-hidden"><Head title="Propiedades y cargas por viga" sub="Valores base de la viga de diseño usados en todas las verificaciones." />
    {groups.map(([t, cells]) => <div key={t}><div className="border-b border-[#e3e6db] bg-[#f4f5ee] px-4 py-1.5 text-[9px] font-extrabold uppercase tracking-[.1em] text-[#455c18]">{t}</div><div className="grid grid-cols-2 sm:grid-cols-4">{cells}</div></div>)}
  </div>;
}

/* ---------- solicitaciones ---------- */
export function ActionsTable({ res }: { res: AashtoResult }) {
  const cols: Col<AashtoRow>[] = [
    { h: "x (ft)", get: XCell },
    { h: "M DC1", get: (r) => f2(r.MDC1), align: "r" }, { h: "M DC2", get: (r) => f2(r.MDC2), align: "r" }, { h: "M DC3", get: (r) => f2(r.MDC3), align: "r" }, { h: "M DW", get: (r) => f2(r.MDW), align: "r" },
    { h: "M LL+IM", get: (r) => f2(r.MLL), align: "r", cls: () => "text-[#a83215]" },
    { h: "M Serv. I", get: (r) => f2(r.MsI), align: "r" }, { h: "M Serv. III", get: (r) => f2(r.MsIII), align: "r" },
    { h: "Mu Res. I", get: (r) => f2(r.Mu), align: "r", cls: () => "font-semibold" },
    { h: "V DC", get: (r) => f2(r.VDC), align: "r" }, { h: "V DW", get: (r) => f2(r.VDW), align: "r" }, { h: "V LL+IM", get: (r) => f2(r.VLL), align: "r", cls: () => "text-[#a83215]" },
    { h: "Vu Res. I", get: (r) => f2(r.Vu), align: "r", cls: () => "font-semibold" },
  ];
  return <div className="card overflow-hidden"><Head dark title="Solicitaciones por viga · envolventes HL-93" sub={`Semi-luz · ${res.rows.length} estaciones · momentos en kip·ft, cortantes en kip · viga ${kindName(res.kind)}`}
    right={<div className="flex gap-2"><Badge tone="blue">γDC {res.inp.gDC} · γDW {res.inp.gDW} · γLL {res.inp.gLL}</Badge></div>} />
    <Grid cols={cols} rows={res.rows} rowCls={(r) => cn((r.isCritical || r.isSupport) && "row-critical")} />
    <Foot>LL+IM = g·[(1+IM)·máx(camión, tándem) + carril] con posición exacta de ejes en cada sección. DC1 viga · DC2 losa + acartelamiento + diafragma · DC3 barreras. La fila x = 0 da la reacción en el apoyo.</Foot></div>;
}

/* ---------- flexión ---------- */
export function FlexTable({ res }: { res: AashtoResult }) {
  const cols: Col<AashtoRow>[] = [
    { h: "x (ft)", get: XCell },
    { h: "ȳps", get: (r) => f2(r.ybs), align: "r", title: "Centroide de torones desde la fibra inferior (in)" }, { h: "dp", get: (r) => f2(r.dp), align: "r" },
    { h: "c", get: (r) => f2(r.c), align: "r" }, { h: "a", get: (r) => f2(r.a), align: "r" },
    { h: "fps", get: (r) => f2(r.fps, 1), align: "r" }, { h: "fpx", get: (r) => f2(r.fpx, 1), align: "r", title: "Esfuerzo del torón con desarrollo", cls: (r) => (r.fpx < r.fps - 0.05 ? "text-[#896507]" : "") },
    { h: "εt", get: (r) => f2(r.epsT, 4), align: "r" }, { h: "φ", get: (r) => f2(r.phi, 3), align: "r" },
    { h: "Mn", get: (r) => f2(r.Mn, 0), align: "r" }, { h: "φMn", get: (r) => f2(r.phiMn, 0), align: "r", cls: () => "font-semibold" },
    { h: "Mu", get: (r) => f2(r.Mu, 0), align: "r", cls: () => "font-semibold text-[#a83215]" },
    { h: "Mu/φMn", get: (r) => (r.Mu > 1e-6 ? f2(r.dcM) : "—"), align: "r", cls: (r) => dcCls(r.dcM) },
    { h: "Mcr", get: (r) => f2(r.Mcr, 0), align: "r" }, { h: "mín(1.33Mu, Mcr)", get: (r) => f2(r.Mmin, 0), align: "r" },
    { h: "Mmín/φMn", get: (r) => (r.Mu > 1e-6 ? f2(r.dcMin) : "—"), align: "r", cls: (r) => dcCls(r.dcMin) },
    { h: "Estado", get: (r) => <FlexBadge s={r.flexStatus} />, align: "c" },
  ];
  const f = res.flex;
  return <div className="card overflow-hidden"><Head dark title="Resistencia a flexión · §5.6.3" sub={`Sección compuesta con f'c de la losa · ${f.rectMid ? "bloque rectangular" : "sección T"} a mitad de luz · fps = fpu(1 − k·c/dp)`}
    right={<div className="flex gap-2"><Badge tone={res.failFlex + res.failMin ? "red" : "green"}>{res.failFlex + res.failMin ? "No cumple" : "Cumple"}</Badge></div>} />
    <Grid cols={cols} rows={res.rows} rowCls={(r) => cn((r.isCritical || r.isSupport) && "row-critical", r.flexStatus === "fail" && "row-fail")} />
    <Foot>kip, in, kip·ft · fpx = esfuerzo del torón dentro de la longitud de desarrollo (§5.11.4.2) · φ por deformación (εt: 0.002 → φ = 0.75; 0.005 → φ = φmáx) · Mcr = (γ1·fr + γ2·fcpe)·Sc − Mdnc·(Sc/Snc − 1), γ1 = 1.6, γ2 = 1.1, γ3 = 1.0.</Foot></div>;
}

/* ---------- esfuerzos ---------- */
export function StressTable({ res }: { res: AashtoResult }) {
  const L = res.limits;
  const v = (s: number, d: number) => <span className={cn(d > 1.0001 && "font-bold text-[#b52e0d]")}>{f2(s, 3)}</span>;
  const cols: Col<AashtoRow>[] = [
    { h: "x (ft)", get: XCell },
    { h: "Transf. sup.", get: (r) => v(r.stress.relTop, r.stress.dcRelTop), align: "r" }, { h: "Transf. inf.", get: (r) => v(r.stress.relBot, r.stress.dcRelBot), align: "r" },
    { h: "Sup. perm.", get: (r) => v(r.stress.topPerm, r.stress.dcTopPerm), align: "r" }, { h: "Sup. total", get: (r) => v(r.stress.topTot, r.stress.dcTopTot), align: "r" },
    { h: "Inf. Serv. III", get: (r) => v(r.stress.botIII, r.stress.dcBotIII), align: "r" },
    { h: "Losa perm.", get: (r) => v(r.stress.deckPerm, r.stress.dcDeckPerm), align: "r" }, { h: "Losa total", get: (r) => v(r.stress.deckTot, r.stress.dcDeckTot), align: "r" },
    { h: "Fatiga sup.", get: (r) => v(r.stress.fatTop, r.stress.dcFat), align: "r" },
    { h: "D/C máx", get: (r) => f2(r.stress.dc), align: "r", cls: (r) => dcCls(r.stress.dc) },
    { h: "Estado", get: (r) => <Badge tone={r.stress.ok ? "green" : "red"}>{r.stress.ok ? "Cumple" : "No cumple"}</Badge>, align: "c" },
  ];
  return <div className="card overflow-hidden"><Head dark title="Esfuerzos en transferencia y servicio · §5.9.2" sub="Compresión positiva (+) · tracción negativa (−) · ksi · fibra superior e inferior de la viga y fibra superior de la losa"
    right={<Badge tone={res.failStress ? "red" : "green"}>{res.failStress ? `${res.failStress} sección(es) fallan` : "Cumple"}</Badge>} />
    <Grid cols={cols} rows={res.rows} rowCls={(r) => cn((r.isCritical || r.isSupport) && "row-critical", !r.stress.ok && "row-fail")} />
    <Foot>Límites · transferencia: compresión {f2(L.relComp, 3)} · tracción −{f2(L.relTens, 3)} · servicio: compresión permanente {f2(L.compPerm, 3)}, total {f2(L.compTot, 3)}, tracción III −{f2(L.tensIII, 3)} · losa {f2(L.deckPerm, 2)} / {f2(L.deckTot, 2)} · fatiga (Fatiga I + ½ permanentes) {f2(L.fat, 3)} ksi.</Foot></div>;
}

/* ---------- cortante ---------- */
export function ShearTable({ res }: { res: AashtoResult }) {
  const cols: Col<AashtoRow>[] = [
    { h: "x (ft)", get: XCell },
    { h: "x diseño", get: (r) => <span className={r.clamped ? "text-[#896507]" : ""}>{f2(r.xe)}{r.clamped ? " *" : ""}</span>, align: "r" },
    { h: "Vu", get: (r) => f2(r.shear.Vu), align: "r", cls: () => "font-semibold text-[#a83215]" }, { h: "Mu conc.", get: (r) => f2(r.shear.Mu, 0), align: "r" },
    { h: "dv", get: (r) => f2(r.shear.dv), align: "r" }, { h: "εs ×10³", get: (r) => f2(r.shear.eps * 1000, 3), align: "r" },
    { h: "θ (°)", get: (r) => f2(r.shear.theta, 1), align: "r" }, { h: "β", get: (r) => f2(r.shear.beta), align: "r" },
    { h: "Vc", get: (r) => f2(r.shear.Vc), align: "r" }, { h: "Vp", get: (r) => f2(r.shear.Vp), align: "r" },
    { h: "Vs req.", get: (r) => f2(Math.max(0, r.shear.VsReq)), align: "r", cls: (r) => (r.shear.VsReq > 0 ? "font-semibold text-[#34622e]" : "text-slate-400") },
    { h: "s teór.", get: (r) => (r.shear.sTheo > 0 ? f2(r.shear.sTheo) : "—"), align: "r" }, { h: "s máx", get: (r) => f2(r.shear.sMax), align: "r" },
    { h: "s real", get: (r) => r.shear.sReal > 0 ? <span className="rounded bg-[#c7f36b] px-2 py-1 font-bold text-[#111310] ring-1 ring-[#111310]">{f2(r.shear.sReal, r.shear.sReal % 1 ? 1 : 0)}</span> : "—", align: "r" },
    { h: "φVn", get: (r) => f2(r.shear.phiVn), align: "r" },
    { h: "D/C", get: (r) => f2(r.shear.dc), align: "r", cls: (r) => dcCls(r.shear.dc) },
    { h: "D/C long.", get: (r) => f2(r.shear.longDc), align: "r", cls: (r) => dcCls(r.shear.longDc), title: "Refuerzo longitudinal §5.7.3.5" },
    { h: "Estado", get: (r) => <StatusBadge s={r.shear.status} />, align: "c" },
  ];
  return <div className="card overflow-hidden"><Head dark title="Cortante · método general (MCFT simplificado) · §5.7.3" sub={`Sección crítica a dv = ${f2(res.dvCrit, 2)} in desde la cara interior del apoyo → x = ${f2(res.xCrit, 2)} ft`}
    right={<div className="flex gap-2"><Badge tone="blue">φv = {res.inp.phiV}</Badge><Badge tone={res.failShear + res.failLong ? "red" : "green"}>{res.failShear + res.failLong ? "No cumple" : "Cumple"}</Badge></div>} />
    <Grid cols={cols} rows={res.rows} rowCls={(r) => cn((r.isCritical || r.isSupport) && "row-critical", (r.shear.status === "fail" || !r.shear.longOk) && "row-fail")} />
    <Foot>* Entre el eje del apoyo y la sección crítica se adopta el cortante evaluado en x diseño · εs = (|Mu|/dv + |Vu−Vp| − Aps·fpo)/(Es·As + Ep·Aps), fpo = 0.7·fpu · β = 4.8/(1+750εs) · θ = 29 + 3500εs · Vc = 0.0316·β·λ√f'c·bv·dv · kip, in.</Foot></div>;
}

export function ZonesTable({ res }: { res: AashtoResult }) {
  return <div className="card overflow-hidden"><Head title="Zonas de armado transversal" sub="En cada intervalo rige la separación del extremo más cercano al apoyo." right={<Badge tone="blue">{res.stirrupsTotal} estribos totales</Badge>} />
    <div className="scroll-thin max-h-[420px] overflow-auto"><table className="data-table font-mono"><thead><tr>{["Zona", "Desde (ft)", "Hasta (ft)", "Longitud", "Armado", "Cantidad", "Estado"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{res.zones.map((z, i) => <tr key={i} className={z.status === "fail" ? "row-fail" : ""}><td className="font-sans font-bold">Z{i + 1}</td><td>{f2(z.from)}</td><td>{f2(z.to)}</td><td>{f2(z.to - z.from)}</td>
        <td>{z.s > 0 ? <span className="rounded bg-[#c7f36b] px-2 py-1 font-bold ring-1 ring-[#111310]">{z.bar} @ {f2(z.s, z.s % 1 ? 1 : 0)} in</span> : "Sin estribos"}</td><td>{z.count}</td><td className="font-sans"><StatusBadge s={z.status} /></td></tr>)}</tbody></table></div>
    <Foot>{res.inp.legs} ramales · Av = {Array.from(new Set(res.zones.map((z) => `${z.bar}: ${f2(z.Av, 2)}`))).join(" / ")} in² · fy = {f2(res.inp.fyv, 0)} ksi · la viga es simétrica: {res.stirrupsHalf} estribos por semi-luz.</Foot></div>;
}
