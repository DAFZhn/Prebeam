import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, ActionButton } from "../../components/ui";
import { cn } from "../../utils/cn";
import type { AashtoInputs, AashtoResult } from "./engine";
import { ERECTION, LONG_TERM, type CheckState, type Extras } from "./extras";
import { f2 } from "./format";

const axis = { fontSize: 10, fill: "#68705f", fontFamily: "IBM Plex Mono" };
const tipStyle = { borderRadius: 8, border: "1px solid #111310", background: "#fffffc", fontSize: 11, boxShadow: "4px 4px 0 #c7f36b" };
const INK = "#111310";

function Head({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dfe2d7] px-4 py-3">
    <div><h3 className="text-xs font-extrabold uppercase tracking-[.05em]">{title}</h3>{sub && <p className="mt-1 text-[10px] text-slate-500">{sub}</p>}</div>{right}
  </div>;
}
const Foot = ({ children }: { children: ReactNode }) => <p className="border-t border-[#dfe2d7] bg-[#f4f5ee] px-4 py-2 font-mono text-[9px] leading-relaxed text-slate-500">{children}</p>;
const Cellv = ({ label, v, u, tone }: { label: string; v: string; u?: string; tone?: "bad" | "good" }) => <div className="border-b border-r border-[#e3e6db] p-3">
  <div className="text-[8px] font-bold uppercase tracking-wide text-slate-400">{label}</div>
  <div className={cn("mt-2 font-mono text-sm font-semibold", tone === "bad" && "text-[#b52e0d]", tone === "good" && "text-[#34622e]")}>{v}{u && <span className="ml-1 text-[8px] font-normal text-slate-400">{u}</span>}</div>
</div>;
const stTone = (s: CheckState) => (s === "ok" ? "green" : s === "fail" ? "red" : s === "warn" ? "amber" : "slate") as "green" | "red" | "amber" | "slate";
const stText = (s: CheckState) => (s === "ok" ? "Cumple" : s === "fail" ? "No cumple" : s === "warn" ? "Revisar" : "No aplica");

/* ------------------------------------------------------------------ */
/*  Resumen de verificaciones complementarias                          */
/* ------------------------------------------------------------------ */
export function ExtraSummary({ ex }: { ex: Extras }) {
  return <div className="card overflow-hidden">
    <Head title="Resumen de verificaciones complementarias" sub="Operaciones de la hoja de Excel que no forman parte del estado global del diseño (Resistencia I, Servicio, Fatiga y cortante)."
      right={<div className="flex gap-2"><Badge tone={ex.failCount ? "red" : "green"}>{ex.failCount ? `${ex.failCount} no cumple${ex.failCount > 1 ? "n" : ""}` : "Sin incumplimientos"}</Badge>{ex.warnCount > 0 && <Badge tone="amber">{ex.warnCount} por revisar</Badge>}</div>} />
    <div className="grid sm:grid-cols-2 xl:grid-cols-4">
      {ex.checks.map((c) => <div key={c.id} className="flex flex-col gap-2 border-b border-r border-[#e3e6db] p-3">
        <div className="flex items-start justify-between gap-2"><span className="text-[10px] font-extrabold uppercase leading-tight tracking-wide text-slate-600">{c.label}</span><Badge tone={stTone(c.state)}>{stText(c.state)}</Badge></div>
        <span className="text-[10px] leading-relaxed text-slate-500">{c.note}</span>
      </div>)}
    </div>
  </div>;
}

/* ------------------------------------------------------------------ */
/*  Pérdidas de presfuerzo                                             */
/* ------------------------------------------------------------------ */
export function LossesCard({ inp, ex, set }: { inp: AashtoInputs; ex: Extras; set: (p: Partial<AashtoInputs>) => void }) {
  const l = ex.losses;
  const data = [
    { name: "Calculadas", ES: l.ES, SH: l.SH, CRc: l.CRc, CRs: l.CRs, Supuestas: 0 },
    { name: "Supuestas", ES: 0, SH: 0, CRc: 0, CRs: 0, Supuestas: inp.lossTot },
  ];
  const same = Math.abs(inp.lossT - l.ES) < 0.05 && Math.abs(inp.lossTot - l.total) < 0.05;
  const fpyOk = l.fpeCalc <= 0.8 * 0.9 * inp.fpu + 1e-9;
  const rows: [string, string, string, string][] = [
    ["Acortamiento elástico ES", f2(l.ES, 2), "ksi", `Ep/Eci·fcir · fcir = ${f2(l.fcir, 3)} ksi (Pi/A + Pi·e²/I − Mg·e/I con Pi = Aps·fpj)`],
    ["Contracción SH", f2(l.SH, 2), "ksi", `17 − 0.15·RH = 17 − 0.15·${f2(inp.rh, 0)} (pretensado, RH en %)`],
    ["Flujo plástico CRc", f2(l.CRc, 2), "ksi", `12·fcir − 7·fcds = 12(${f2(l.fcir, 3)}) − 7(${f2(l.fcds, 3)})`],
    ["Relajación CRs", f2(l.CRs, 2), "ksi", inp.relax === "pci" ? `PCI baja relajación: (5 − 0.04(SH+CRc+ES))·0.66 (C para fpi/fpu = 0.75)` : "AASHTO baja relajación: 0.3·[20 − 0.4·ES − 0.2·(SH + CRc)]"],
  ];
  return <div className="card overflow-hidden">
    <Head title="Pérdidas de presfuerzo por componentes" sub="Estimadas a mitad de luz con las cargas y la sección del modelo · se comparan con las pérdidas ingresadas (suma global)."
      right={<div className="flex gap-2"><Badge tone={same ? "green" : "amber"}>{same ? "Coinciden con las supuestas" : "Difieren de las supuestas"}</Badge></div>} />
    <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
      <div className="scroll-thin overflow-auto"><table className="data-table font-mono">
        <thead><tr><th className="text-left">Componente</th><th className="text-right">Valor</th><th>Unidad</th><th className="text-left">Expresión</th></tr></thead>
        <tbody>{rows.map(([a, b, c, d]) => <tr key={a}><td className="font-sans font-semibold">{a}</td><td className="text-right">{b}</td><td>{c}</td><td className="font-sans text-[10px] text-slate-500">{d}</td></tr>)}
          <tr className="row-critical"><td className="font-sans font-bold">Pérdidas en transferencia (ES)</td><td className="text-right font-bold">{f2(l.ES, 2)}</td><td>ksi</td><td className="font-sans text-[10px] text-slate-500">{f2(l.pctT * 100, 2)} % de fpj · ingresadas: {f2(inp.lossT, 2)} ksi</td></tr>
          <tr className="row-critical"><td className="font-sans font-bold">Pérdidas totales</td><td className="text-right font-bold">{f2(l.total, 2)}</td><td>ksi</td><td className="font-sans text-[10px] text-slate-500">{f2(l.pctTot * 100, 2)} % de fpj · ingresadas: {f2(inp.lossTot, 2)} ksi</td></tr>
          <tr><td className="font-sans font-semibold">fpe calculado</td><td className="text-right">{f2(l.fpeCalc, 1)}</td><td>ksi</td><td className={cn("font-sans text-[10px]", fpyOk ? "text-slate-500" : "font-bold text-[#b52e0d]")}>{fpyOk ? "≤ 0.8·fpy" : "supera 0.8·fpy"}</td></tr>
        </tbody></table>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ActionButton variant="primary" disabled={same} onClick={() => set({ lossT: +l.ES.toFixed(2), lossTot: +l.total.toFixed(2) })}>Usar pérdidas calculadas en el diseño</ActionButton>
          <span className="text-[10px] text-slate-500">Reemplaza «Pérd. transfer.» y «Pérd. totales» del panel. Itere hasta que coincidan.</span>
        </div>
      </div>
      <div className="h-[230px]"><ResponsiveContainer><BarChart data={data} layout="vertical" margin={{ top: 6, right: 16, left: 12, bottom: 4 }}>
        <CartesianGrid stroke="#dfe2d7" strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" tick={axis} label={{ value: "ksi", position: "insideBottomRight", offset: -2, style: axis }} /><YAxis type="category" dataKey="name" tick={axis} width={80} />
        <Tooltip formatter={(v) => (typeof v === "number" ? f2(v) : String(v))} contentStyle={tipStyle} /><Legend wrapperStyle={{ fontSize: 10 }} />
        <Bar dataKey="ES" stackId="a" name="ES" fill="#ff6038" isAnimationActive={false} /><Bar dataKey="SH" stackId="a" name="SH" fill="#d3a509" isAnimationActive={false} />
        <Bar dataKey="CRc" stackId="a" name="CRc" fill="#766593" isAnimationActive={false} /><Bar dataKey="CRs" stackId="a" name="CRs" fill="#2b6cb0" isAnimationActive={false} />
        <Bar dataKey="Supuestas" stackId="a" name="Total supuesto" fill="#a5cd52" isAnimationActive={false} />
      </BarChart></ResponsiveContainer></div>
    </div>
    <Foot>Según la hoja: ES con Pi = Aps·fpj y momentos a mitad de luz; fcds por losa + diafragma sobre la sección simple y cargas sobreimpuestas sobre la compuesta. Relajación PCI usa C = 0.66 (solo válida con fpj ≈ 0.75·fpu).</Foot>
  </div>;
}

/* ------------------------------------------------------------------ */
/*  Número de torones requerido                                        */
/* ------------------------------------------------------------------ */
export function StrandsCard({ ex, res }: { ex: Extras; res: AashtoResult }) {
  const s = ex.strands;
  return <div className="card overflow-hidden">
    <Head title="Número de torones requerido" sub="Precompresión necesaria en la fibra inferior a mitad de luz para no superar la tracción de Servicio III."
      right={<Badge tone={s.ok ? "green" : "red"}>{s.ok ? "Cumple" : "Insuficiente"}</Badge>} />
    <div className="grid grid-cols-2 sm:grid-cols-4">
      <Cellv label="Tracción por cargas (fib. inf.)" v={f2(s.fbLoad, 3)} u="ksi" />
      <Cellv label="Pe requerida" v={f2(s.PeReq, 0)} u="kip" />
      <Cellv label="Pe provista" v={f2(res.mat.Pe, 0)} u="kip" tone={s.ok ? "good" : "bad"} />
      <Cellv label="Área por torón" v={f2(s.area1, 3)} u="in²" />
      <Cellv label="Torones requeridos" v={String(s.nReq)} u="" />
      <Cellv label="Torones provistos" v={String(s.nProv)} u="" tone={s.ok ? "good" : "bad"} />
      <Cellv label="fpe por torón" v={f2(res.mat.fpe * s.area1, 2)} u="kip" />
      <Cellv label="Excentricidad ec" v={f2(ex.camber.ec, 2)} u="in" />
    </div>
    <Foot>Pe,req = Pe + (−ft,lím − f_inf,III)/(1/A + e/Sb) con la excentricidad actual, redondeado al torón entero. Más torones también cambian la excentricidad: verifique de nuevo con el análisis completo.</Foot>
  </div>;
}

/* ------------------------------------------------------------------ */
/*  Contraflecha y deflexiones                                         */
/* ------------------------------------------------------------------ */
export function CamberCard({ ex, res }: { ex: Extras; res: AashtoResult }) {
  const c = ex.camber;
  const stages = [
    { name: "En transferencia", v: c.CI + c.DPP }, { name: "En montaje", v: c.erection }, { name: "Tras construcción", v: c.afterConstruction }, { name: "Largo plazo", v: c.longTerm },
  ];
  const rows: [string, number, string, number | null][] = [
    ["Contraflecha por pretensado CI", c.CI, `Pi·[ec·L²/8${c.a > 0 ? " − (ec−ee)·a²/6" : ""}]/(Eci·Ig)`, LONG_TERM.camber],
    ["Peso propio DPP", c.DPP, "−5·w·L⁴/(384·Eci·Ig)", LONG_TERM.pp],
    ["Losa y diafragma DL", c.DL, "−5·w·L⁴/(384·Ec·Ig) − P·L³/(48·Ec·Ig)", LONG_TERM.slab],
    ["Sobreimpuestas DSI", c.DSI, "−5·w·L⁴/(384·Ec·Ic)", LONG_TERM.si],
  ];
  const lt: Record<string, number> = { "Contraflecha por pretensado CI": c.ltCamber, "Peso propio DPP": c.ltPP, "Losa y diafragma DL": c.ltSlab, "Sobreimpuestas DSI": c.ltSI };
  return <div className="card overflow-hidden">
    <Head title="Contraflecha y deflexiones de largo plazo" sub="Positivo = hacia arriba · multiplicadores PCI de la hoja · la deflexión por carga viva está en «Armado»."
      right={<Badge tone={c.longTerm >= 0 ? "green" : "amber"}>Neta a largo plazo {f2(c.longTerm, 2)} in</Badge>} />
    <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
      <div className="scroll-thin overflow-auto"><table className="data-table font-mono">
        <thead><tr><th className="text-left">Efecto</th><th className="text-right">Corto plazo (in)</th><th className="text-right">Multiplicador</th><th className="text-right">Largo plazo (in)</th><th className="text-left">Expresión</th></tr></thead>
        <tbody>{rows.map(([a, v, e, m]) => <tr key={a}><td className="font-sans font-semibold">{a}</td><td className="text-right">{f2(v, 3)}</td><td className="text-right">{m ? `× ${f2(m, 1)}` : "—"}</td><td className="text-right">{f2(lt[a], 3)}</td><td className="font-sans text-[10px] text-slate-500">{e}</td></tr>)}
          <tr className="row-critical"><td className="font-sans font-bold">En montaje</td><td className="text-right font-bold">{f2(c.erection, 3)}</td><td className="text-right">—</td><td className="text-right">—</td><td className="font-sans text-[10px] text-slate-500">{ERECTION.camber}·CI + {ERECTION.pp}·DPP</td></tr>
          <tr className="row-critical"><td className="font-sans font-bold">Tras construcción</td><td className="text-right font-bold">{f2(c.afterConstruction, 3)}</td><td className="text-right">—</td><td className="text-right font-bold">{f2(c.longTerm, 3)}</td><td className="font-sans text-[10px] text-slate-500">montaje + DL + DSI · largo plazo = suma de columnas</td></tr>
        </tbody></table>
        <p className="mt-2 text-[10px] text-slate-500">Pi = {f2(c.Pi, 0)} kip · ec = {f2(c.ec, 2)} in · ee = {f2(c.ee, 2)} in · Eci = {f2(res.mat.Eci, 0)} ksi · Ec = {f2(res.mat.Eg, 0)} ksi.</p>
      </div>
      <div className="h-[240px]"><ResponsiveContainer><BarChart data={stages} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
        <CartesianGrid stroke="#dfe2d7" strokeDasharray="3 3" /><XAxis dataKey="name" tick={{ ...axis, fontSize: 9 }} interval={0} /><YAxis tick={axis} label={{ value: "in (↑ contraflecha)", angle: -90, position: "insideLeft", style: axis }} />
        <ReferenceLine y={0} stroke={INK} /><Tooltip formatter={(v) => (typeof v === "number" ? `${f2(v, 3)} in` : String(v))} contentStyle={tipStyle} />
        <Bar dataKey="v" name="Deflexión" isAnimationActive={false}>{stages.map((s, i) => <Cell key={i} fill={s.v >= 0 ? "#a5cd52" : "#ff9a7e"} stroke={INK} strokeWidth={1} />)}</Bar>
      </BarChart></ResponsiveContainer></div>
    </div>
    <Foot>La losa y el diafragma usan Ec de la viga con la sección simple; las cargas sobreimpuestas, la sección compuesta ({f2(res.sec.Ic, 0)} in⁴). Un valor neto negativo indica que la viga termina con flecha hacia abajo.</Foot>
  </div>;
}

/* ------------------------------------------------------------------ */
/*  Diagrama de esfuerzos a mitad de luz                               */
/* ------------------------------------------------------------------ */
export function StressDiagrams({ ex }: { ex: Extras }) {
  const st = ex.stress;
  const all = st.stages.flatMap((s) => s.pts.map((p) => p[1]));
  const m = Math.max(0.5, Math.abs(Math.min(...all, -st.limits.tens)), Math.max(...all, st.limits.comp * 0.4));
  const pw = 270, gap = 36, x0 = 56, top = 44, hpx = 300, sy = hpx / st.H;
  const Y = (y: number) => top + hpx - y * sy;
  const stages = st.stages;
  return <div className="card overflow-hidden">
    <Head title="Diagramas de esfuerzos a mitad de luz" sub="Compresión a la derecha del eje (+), tracción a la izquierda (−) · ksi · fibras de la viga y de la losa (transformada)." />
    <div className="scroll-thin overflow-x-auto p-4">
      <svg viewBox={`0 0 ${x0 + stages.length * (pw + gap)} ${top + hpx + 58}`} className="w-full min-w-[760px]" role="img" aria-label="Diagramas de esfuerzos por etapa a mitad de luz">
        {stages.map((s, k) => {
          const ox = x0 + k * (pw + gap), cx = ox + pw / 2, sx = (pw / 2 - 14) / m;
          const pts = s.pts.map(([y, v]) => `${(cx + v * sx).toFixed(1)},${Y(y).toFixed(1)}`).join(" ");
          const first = s.pts[0], last = s.pts[s.pts.length - 1];
          const topGirder = s.pts.find((p) => Math.abs(p[0] - st.h) < 1e-3);
          return <g key={s.name}>
            <text x={cx} y={20} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={INK}>{s.name}</text>
            <rect x={ox} y={Y(st.h)} width={pw} height={st.h * sy} fill="#fafbf5" stroke="#c9cdc0" />
            {st.H > st.h && <rect x={ox} y={Y(st.H)} width={pw} height={(st.H - st.h) * sy} fill="#eef0e6" stroke="#c9cdc0" />}
            <line x1={cx} y1={top - 6} x2={cx} y2={top + hpx + 6} stroke={INK} strokeWidth={1.2} />
            <polyline points={pts} fill="none" stroke={k === 0 ? "#2b6cb0" : "#718e31"} strokeWidth={2.4} />
            <polygon points={`${cx},${Y(first[0])} ${pts} ${cx},${Y(last[0])}`} fill={k === 0 ? "#2b6cb0" : "#a5cd52"} opacity={0.2} />
            {s.name.startsWith("Servicio III") && <><line x1={cx - st.limits.tens * sx} y1={top} x2={cx - st.limits.tens * sx} y2={top + hpx} stroke="#a83215" strokeDasharray="4 3" /><text x={cx - st.limits.tens * sx} y={top + hpx + 14} textAnchor="middle" fontSize="8.5" fill="#a83215">−{f2(st.limits.tens, 2)}</text></>}
            <text x={cx + (first[1] < 0 ? -6 : 6)} y={Y(first[0]) + 14} textAnchor={first[1] < 0 ? "end" : "start"} fontSize="9.5" fontWeight="700" fill={INK} fontFamily="IBM Plex Mono, monospace">{f2(first[1], 3)}</text>
            {topGirder && <text x={cx + (topGirder[1] < 0 ? -6 : 6)} y={Y(st.h) - 4} textAnchor={topGirder[1] < 0 ? "end" : "start"} fontSize="9.5" fontWeight="700" fill={INK} fontFamily="IBM Plex Mono, monospace">{f2(topGirder[1], 3)}</text>}
            {st.H > st.h && <text x={cx + (last[1] < 0 ? -6 : 6)} y={Y(st.H) - 4} textAnchor={last[1] < 0 ? "end" : "start"} fontSize="9.5" fontWeight="700" fill="#455c18" fontFamily="IBM Plex Mono, monospace">{f2(last[1], 3)}</text>}
            <text x={ox + 4} y={top + hpx + 36} fontSize="9" fill="#68705f">{k === 0 ? "Pi + peso de la viga" : k === 1 ? "Pe + DC + DW (compuesta)" : "Pe + DC + DW + 0.8·LL"}</text>
          </g>;
        })}
        <text x={6} y={Y(0) + 3} fontSize="9" fill="#68705f" fontFamily="IBM Plex Mono, monospace">y = 0</text>
        <text x={6} y={Y(st.h) + 3} fontSize="9" fill="#68705f" fontFamily="IBM Plex Mono, monospace">h</text>
        {st.H > st.h && <text x={6} y={Y(st.H) + 3} fontSize="9" fill="#68705f" fontFamily="IBM Plex Mono, monospace">H</text>}
      </svg>
    </div>
  </div>;
}

/* ------------------------------------------------------------------ */
/*  Cortante de interfaz losa–viga                                     */
/* ------------------------------------------------------------------ */
export function InterfaceCard({ ex, inp }: { ex: Extras; inp: AashtoInputs }) {
  const i = ex.iface;
  const tone = i.status === "ok" ? "green" : i.status === "extra" ? "amber" : "red";
  return <div className="card overflow-hidden">
    <Head title="Cortante de interfaz losa–viga" sub={`${i.coef.label} · c = ${f2(i.coef.c, 3)} ksi · μ = ${f2(i.coef.mu, 2)} · K1 = ${f2(i.coef.K1, 2)} · K2 = ${f2(i.coef.K2, 2)} ksi`}
      right={<Badge tone={tone}>{i.status === "ok" ? "Cumple con los estribos" : i.status === "extra" ? "Requiere refuerzo adicional" : "No cumple"}</Badge>} />
    <div className="grid grid-cols-2 sm:grid-cols-4">
      <Cellv label="Vu1 (sobreimpuestas) en dv" v={f2(i.Vu1)} u="kip" /><Cellv label="dv" v={f2(i.dv)} u="in" />
      <Cellv label="Vui = Vu1/dv" v={f2(i.Vui, 3)} u="kip/in" /><Cellv label="Vn requerido = Vui/φ" v={f2(i.VnReq, 3)} u="kip/in" />
      <Cellv label="Acv (ancho de contacto)" v={f2(i.Acv, 2)} u="in²/in" /><Cellv label="Avf requerido" v={f2(i.AvfReq * 12, 3)} u="in²/ft" />
      <Cellv label="Avf provisto (estribos)" v={f2(i.AvfProv * 12, 3)} u="in²/ft" tone={i.status === "ok" ? "good" : undefined} /><Cellv label="Avf mínimo 0.05·Acv/fy" v={f2(i.AvfMin * 12, 3)} u="in²/ft" />
      <Cellv label="Refuerzo adicional" v={f2(i.AvfExtra, 3)} u="in²/ft" tone={i.AvfExtra > 0 ? "bad" : "good"} /><Cellv label="Ramales #4 adicionales" v={`${i.legsExtra} / ft`} />
      <Cellv label={`Límite K1·f'c·Acv (f'c = ${f2(i.fcUsed, 1)})`} v={f2(i.VnMaxK1, 2)} u="kip/in" /><Cellv label="Límite K2·Acv" v={f2(i.VnMaxK2, 2)} u="kip/in" tone={i.VnReq > i.VnLimit ? "bad" : undefined} />
    </div>
    <Foot>Vn = c·Acv + μ·(Avf·fy + Pc) con Pc = 0 · Vu1 con γDC·DC3 + γDW·DW + γLL·LL+IM{inp.eta !== 1 ? ` y η = ${f2(inp.eta, 2)}` : ""} (solo cargas sobre la sección compuesta) · se supone que los estribos de cortante se prolongan en la losa y se evalúa en la sección crítica.</Foot>
  </div>;
}

/* ------------------------------------------------------------------ */
/*  Carga peatonal                                                     */
/* ------------------------------------------------------------------ */
export function PedestrianCard({ ex, inp }: { ex: Extras; inp: AashtoInputs }) {
  const p = ex.ped;
  if (!p.active) {
    return <div className="card overflow-hidden"><Head title="Carga peatonal" sub="Revisión de la viga con la sobrecarga peatonal combinada con HL-93." right={<Badge>No considerada</Badge>} />
      <p className="p-4 text-xs leading-relaxed text-slate-600">Defina la carga peatonal (psf) y el <b>ancho efectivo de acera</b> que carga a esta viga en «Carga peatonal» del panel de entrada para activar la revisión de Mu y de esfuerzos de servicio con esta carga.</p></div>;
  }
  const data = p.rows.map((r) => ({ x: r.x, Mu: r.MuTot - inp.eta * inp.gLL * r.Mp, MuTot: r.MuTot, phiMn: r.phiMn }));
  return <div className="card overflow-hidden">
    <Head title="Carga peatonal" sub={`${f2(inp.pedP, 0)} psf × ${f2(inp.pedW, 2)} ft = ${f2(p.wp, 3)} kip/ft · combinada con HL-93 (conservador) · γ = ${f2(inp.gLL, 2)} en Resistencia I`}
      right={<Badge tone={p.ok ? "green" : "red"}>{p.ok ? "Cumple" : "No cumple"}</Badge>} />
    <div className="grid grid-cols-2 sm:grid-cols-4">
      <Cellv label="Mp (mitad de luz)" v={f2(p.MpMid, 1)} u="kip·ft" /><Cellv label="Mu + peatonal" v={f2(p.MuTotMid, 0)} u="kip·ft" />
      <Cellv label="φMn" v={f2(p.phiMnMid, 0)} u="kip·ft" /><Cellv label="Mu total / φMn (máx.)" v={f2(p.dcMax, 3)} tone={p.dcMax > 1.0001 ? "bad" : "good"} />
      <Cellv label="Fib. inferior · Serv. III + peatonal" v={f2(p.botTotal, 3)} u="ksi" tone={p.botOk ? "good" : "bad"} /><Cellv label="Fib. superior · total + peatonal" v={f2(p.topTotal, 3)} u="ksi" tone={p.topOk ? "good" : "bad"} />
    </div>
    <div className="h-[260px] p-2"><ResponsiveContainer><ComposedChart data={data} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
      <CartesianGrid stroke="#dfe2d7" strokeDasharray="3 3" /><XAxis dataKey="x" type="number" domain={[0, inp.L / 2]} tick={axis} tickFormatter={(v) => String(Math.round(v))} label={{ value: "x (ft)", position: "insideBottomRight", offset: -2, style: axis }} />
      <YAxis tick={axis} label={{ value: "M (kip·ft)", angle: -90, position: "insideLeft", style: axis }} /><Tooltip formatter={(v) => (typeof v === "number" ? f2(v, 1) : String(v))} labelFormatter={(l) => `x = ${Number(l).toFixed(2)} ft`} contentStyle={tipStyle} /><Legend wrapperStyle={{ fontSize: 11 }} />
      <Line type="monotone" dataKey="Mu" name="Mu · HL-93" stroke="#718e31" strokeWidth={2} dot={false} isAnimationActive={false} />
      <Line type="monotone" dataKey="MuTot" name="Mu + peatonal" stroke="#a83215" strokeWidth={2.4} dot={false} isAnimationActive={false} />
      <Line type="monotone" dataKey="phiMn" name="φMn" stroke="#ff6038" strokeWidth={2.4} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
    </ComposedChart></ResponsiveContainer></div>
    <Foot>AASHTO §3.6.1.6 normalmente no combina la carga peatonal con el camión; la hoja de Excel sí lo hace, por lo que aquí se mantiene como verificación conservadora. Mp(x) = w·x·(L − x)/2.</Foot>
  </div>;
}

/* ------------------------------------------------------------------ */
/*  Fatiga de los torones y refuerzo máximo                            */
/* ------------------------------------------------------------------ */
export function FatigueCard({ ex, inp }: { ex: Extras; inp: AashtoInputs }) {
  const f = ex.fat, c = ex.cde;
  return <div className="card overflow-hidden">
    <Head title="Fatiga: rango de esfuerzo en los torones" sub="Camión de fatiga a mitad de luz con sección sin fisurar · se compara con el umbral de §5.5.3.3."
      right={<div className="flex gap-2"><Badge tone={f.ok ? "green" : "red"}>{f.ok ? "Cumple" : "No cumple"}</Badge>{f.cracked && <Badge tone="amber">Sección agrietada</Badge>}</div>} />
    <div className="grid grid-cols-2 sm:grid-cols-4">
      <Cellv label="M fatiga (por viga, +IM 15 %)" v={f2(f.Mfat, 1)} u="kip·ft" /><Cellv label="Δfp = (Ep/Ec)·Mf·(ybc − ȳps)/Ic" v={f2(f.dF, 3)} u="ksi" />
      <Cellv label={`γ·Δfp (γ = ${f2(inp.gFat, 2)})`} v={f2(f.dFfac, 3)} u="ksi" tone={f.ok ? "good" : "bad"} /><Cellv label={f.straightOnly ? "Umbral (torones rectos)" : "Umbral (con harpeo)"} v={f2(f.limit, 0)} u="ksi" />
      <Cellv label="Esfuerzo neto fib. inf. (perm. + fatiga)" v={f2(f.netBot, 3)} u="ksi" /><Cellv label="Límite de tracción 0.095√f'c" v={f2(f.crackLimit, 3)} u="ksi" tone={f.cracked ? "bad" : "good"} />
      <Cellv label="c / de (mitad de luz)" v={f2(c.ratio, 3)} tone={c.ok ? "good" : "bad"} /><Cellv label="c · de" v={`${f2(c.c, 2)} · ${f2(c.de, 2)}`} u="in" />
    </div>
    <Foot>El umbral usa 18 ksi para torones rectos y 10 ksi si hay torones harpeados (radio de curvatura pequeño). Si el esfuerzo neto supera 0.095√f'c la sección se considera agrietada y Δfp debe calcularse con la sección fisurada. c/de ≤ 0.42 es el límite de acero máximo de AASHTO LRFD-98, que las ediciones actuales reemplazan por φ según la deformación.</Foot>
  </div>;
}

/* ------------------------------------------------------------------ */
/*  Extremos de viga: esfuerzos, acero pasivo y desadherencia          */
/* ------------------------------------------------------------------ */
export function EndsCard({ ex, inp, res }: { ex: Extras; inp: AashtoInputs; res: AashtoResult }) {
  const e = ex.ends;
  const lastIdx = e.rows.reduce((m, r, i) => (r.nDebond > 0 ? i : m), -1);
  const shown = e.rows.slice(0, Math.max(3, Math.min(e.rows.length, lastIdx + 2)));
  return <div className="card overflow-hidden">
    <Head title="Extremo de la viga: esfuerzos con la fuerza completa y desadherencia" sub="Sin reducción por longitud de transferencia (criterio conservador de la hoja) · M = peso de la viga en cada sección."
      right={<Badge tone={e.ok ? "green" : "amber"}>{e.ok ? "Dentro de límites" : e.maxDebond > 0 ? `Desadherir hasta ${e.maxDebond} torones` : "Excede límites"}</Badge>} />
    <div className="grid grid-cols-2 sm:grid-cols-4">
      <Cellv label="Esfuerzo superior en el apoyo" v={f2(e.ftop, 3)} u="ksi" tone={e.topOk ? "good" : "bad"} />
      <Cellv label="Esfuerzo inferior en el apoyo" v={f2(e.fbot, 3)} u="ksi" tone={e.botOk ? "good" : "bad"} />
      <Cellv label="Tracción permitida" v={`−${f2(res.limits.relTens, 3)}`} u="ksi" />
      <Cellv label="Compresión permitida" v={f2(res.limits.relComp, 3)} u="ksi" />
      <Cellv label="Zona traccionada c" v={f2(e.c, 2)} u="in" /><Cellv label="Tracción T" v={f2(e.T, 1)} u="kip" />
      <Cellv label={`As pasivo (fs = ${f2(e.fs, 0)} ksi)`} v={f2(e.AsReq, 2)} u="in²" tone={e.AsReq > 0 ? "bad" : "good"} />
      <Cellv label="Torones totales" v={String(e.nTot)} />
    </div>
    <div className="scroll-thin max-h-[300px] overflow-auto"><table className="data-table font-mono">
      <thead><tr><th>x (ft)</th><th>Pmáx (kip)</th><th>Σ sup. (ksi)</th><th>Σ inf. (ksi)</th><th>Adheridos máx.</th><th>A desadherir</th></tr></thead>
      <tbody>{shown.map((r) => <tr key={r.x} className={r.nDebond > 0 ? "row-fail" : ""}><td>{f2(r.x, 2)}</td><td>{isFinite(r.Pmax) ? f2(r.Pmax, 0) : "∞"}</td><td>{f2(r.ftop, 3)}</td><td>{f2(r.fbot, 3)}</td><td>{r.nBondedMax}</td><td className="font-bold">{r.nDebond}</td></tr>)}</tbody></table></div>
    <Foot>Σ en compresión (+). Pmáx = fuerza que cumple tracción y compresión de transferencia en esa sección; los torones a desadherir se estiman suponiendo que el centroide del acero no cambia. T = ½·|ft|·c·bt y As = T/fs con fs = mín(0.5·fy, 30 ksi). Base: Pi = {f2(res.mat.Pi, 0)} kip, ye = {f2(inp.yb - res.dense[0].ybs, 2)} in.</Foot>
  </div>;
}

/* ------------------------------------------------------------------ */
/*  Cantidades                                                         */
/* ------------------------------------------------------------------ */
export function QuantitiesCard({ ex }: { ex: Extras }) {
  const q = ex.qty;
  return <div className="card overflow-hidden">
    <Head title="Cantidades por viga" sub="Concreto, peso y torón de una viga (sección constante)." />
    <div className="grid grid-cols-2 sm:grid-cols-4">
      <Cellv label="Concreto de la viga" v={f2(q.Vgirder, 1)} u="ft³" /><Cellv label="Concreto de la viga" v={f2(q.VgirderM3, 2)} u="m³" />
      <Cellv label="Concreto de la losa (ancho tributario)" v={f2(q.Vslab, 1)} u="ft³" /><Cellv label="Peso de la viga" v={f2(q.weight, 1)} u="kip" />
      <Cellv label="Torón total" v={f2(q.strandLen, 0)} u="ft" /><Cellv label="Torón por metro de viga" v={f2(q.strandLenPerM, 2)} u="ft/m" />
      <Cellv label="Estribos por viga" v={String(q.stirrups)} u="u" />
    </div>
    <Foot>No incluye costos: la sección de costos de la hoja depende de precios unitarios propios y de referencias rotas (#REF!).</Foot>
  </div>;
}
