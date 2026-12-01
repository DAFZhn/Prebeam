import { useMemo, type ReactNode } from "react";
import { Area, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AashtoResult } from "./engine";
import { f2 } from "./format";

const axis = { fontSize: 10, fill: "#68705f", fontFamily: "IBM Plex Mono" };
const tip = (v: unknown) => (typeof v === "number" ? f2(v) : String(v));
function Frame({ title, desc, children, h = 340 }: { title: string; desc?: string; children: ReactNode; h?: number }) {
  return <div className="card overflow-hidden"><div className="border-b border-[#e0e3d8] px-4 py-3"><h3 className="text-xs font-extrabold uppercase tracking-[.04em]">{title}</h3>{desc && <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{desc}</p>}</div><div className="w-full p-2" style={{ height: h }}>{children}</div></div>;
}

export default function AashtoCharts({ res }: { res: AashtoResult }) {
  const inp = res.inp, half = inp.L / 2;
  const data = useMemo(() => res.dense.map((r) => ({
    x: Math.round(r.x * 1000) / 1000,
    Mu: r.Mu, phiMn: r.phiMn, Mmin: r.Mmin, MsI: r.MsI,
    dc1: r.MDC1, dc2: r.MDC2, dc3: r.MDC3, dw: r.MDW, ll: r.MLL,
    Vu: r.shear.Vu, phiVn: r.shear.phiVn, phiVnMax: r.shear.phiVnMax, Vc: inp.phiV * r.shear.Vc,
    sReal: r.shear.sReal > 0 ? r.shear.sReal : null, sMax: r.shear.sMax, sTheo: r.shear.sTheo > 0 ? Math.min(r.shear.sTheo, 60) : null,
    relTop: r.stress.relTop, relBot: r.stress.relBot, topPerm: r.stress.topPerm, topTot: r.stress.topTot, botIII: r.stress.botIII, deckTot: r.stress.deckTot,
    dcM: r.dcM, dcV: r.shear.dc, dcS: r.stress.dc, dcL: isFinite(r.shear.longDc) ? Math.min(r.shear.longDc, 2) : 2, dcMin: r.dcMin,
    theta: r.shear.theta, beta: r.shear.beta,
  })), [res, inp.phiV]);
  const ticks = useMemo(() => { const step = half <= 20 ? 2 : half <= 40 ? 5 : 10, t: number[] = []; for (let v = 0; v <= half + 1e-6; v += step) t.push(v); if (Math.abs(t[t.length - 1] - half) > 1e-6) t.push(half); return t; }, [half]);
  const xAxis = <XAxis dataKey="x" type="number" domain={[0, half]} ticks={ticks} tickFormatter={(v) => (Number.isInteger(v) ? String(v) : v.toFixed(1))} tick={axis} label={{ value: "Distancia desde el eje del apoyo (ft)", position: "insideBottom", offset: -4, style: { ...axis, fontWeight: 600 } }} height={44} />;
  const common = { data, margin: { top: 10, right: 16, left: 4, bottom: 4 } };
  const tooltip = <Tooltip formatter={tip} labelFormatter={(l) => `x = ${Number(l).toFixed(2)} ft`} contentStyle={{ borderRadius: 8, border: "1px solid #111310", background: "#fffffc", fontSize: 11, boxShadow: "4px 4px 0 #c7f36b" }} />;
  const crit = res.xCrit > 0 && res.xCrit < half && <ReferenceLine x={res.xCrit} stroke="#d3a509" strokeDasharray="4 3" label={{ value: "dv", position: "top", fill: "#765b08", fontSize: 9 }} />;
  const grid = <CartesianGrid stroke="#dfe2d7" strokeDasharray="3 3" />;
  const legend = <Legend verticalAlign="top" height={30} wrapperStyle={{ fontSize: 11 }} />;
  const lim = (y: number, label: string, color: string) => <ReferenceLine y={y} stroke={color} strokeDasharray="5 4" label={{ value: label, position: "insideTopRight", fill: color, fontSize: 9 }} />;
  const yl = (value: string) => ({ value, angle: -90, position: "insideLeft" as const, style: axis });
  const L = res.limits;
  const ratioMax = Math.max(1.05, ...data.map((d) => Math.max(d.dcM, d.dcV, d.dcS, d.dcL)));

  return <div className="grid gap-4 xl:grid-cols-2">
    <div className="xl:col-span-2"><Frame title="Flexión · momento último Mu vs. resistencia φMn" desc="Resistencia I. La curva φMn disminuye hacia los apoyos por la longitud de desarrollo del torón (§5.11.4.2). Mmín = mín(1.33·Mu, Mcr)."><ResponsiveContainer><ComposedChart {...common}>
      {grid}{xAxis}<YAxis tick={axis} label={yl("M (kip·ft)")} />{tooltip}{legend}
      <Area type="monotone" dataKey="Mu" name="Mu · Resistencia I" stroke="#718e31" strokeWidth={2.5} fill="#c7f36b" fillOpacity={0.22} isAnimationActive={false} />
      <Line type="monotone" dataKey="phiMn" name="φMn" stroke="#ff6038" strokeWidth={2.5} dot={false} isAnimationActive={false} />
      <Line type="monotone" dataKey="Mmin" name="Mmín (§5.6.3.3)" stroke="#766593" strokeWidth={1.6} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
      <Line type="monotone" dataKey="MsI" name="M Servicio I" stroke="#111310" strokeWidth={1.4} strokeDasharray="2 3" dot={false} isAnimationActive={false} />{crit}
    </ComposedChart></ResponsiveContainer></Frame></div>

    <Frame title="Momentos sin factorar por etapa" desc="Acumulado por viga: peso de la viga (DC1), losa y diafragma (DC2), barreras (DC3), superficie de rodadura (DW) y HL-93 con IM y factor de distribución."><ResponsiveContainer><ComposedChart {...common}>
      {grid}{xAxis}<YAxis tick={axis} label={yl("M (kip·ft)")} />{tooltip}{legend}
      <Area type="monotone" stackId="m" dataKey="dc1" name="DC1 viga" stroke="#7c8175" fill="#b9bdae" fillOpacity={0.8} isAnimationActive={false} />
      <Area type="monotone" stackId="m" dataKey="dc2" name="DC2 losa + diafragma" stroke="#4c8050" fill="#a9cfa3" fillOpacity={0.8} isAnimationActive={false} />
      <Area type="monotone" stackId="m" dataKey="dc3" name="DC3 barreras" stroke="#766593" fill="#cfc4e2" fillOpacity={0.8} isAnimationActive={false} />
      <Area type="monotone" stackId="m" dataKey="dw" name="DW superficie" stroke="#d3a509" fill="#f0dc8c" fillOpacity={0.8} isAnimationActive={false} />
      <Area type="monotone" stackId="m" dataKey="ll" name="LL+IM (HL-93)" stroke="#ff6038" fill="#ff9a7e" fillOpacity={0.7} isAnimationActive={false} />
    </ComposedChart></ResponsiveContainer></Frame>

    <Frame title="Cortante · demanda Vu vs. resistencia φVn" desc="Vu se mantiene constante entre el apoyo y la sección crítica a dv. φVn,máx = φ(0.25·f'c·bv·dv + Vp)."><ResponsiveContainer><ComposedChart {...common}>
      {grid}{xAxis}<YAxis tick={axis} label={yl("V (kip)")} />{tooltip}{legend}
      <Area type="linear" dataKey="Vu" name="Vu" stroke="#718e31" strokeWidth={2.5} fill="#c7f36b" fillOpacity={0.2} isAnimationActive={false} />
      <Line type="linear" dataKey="phiVn" name="φVn provisto" stroke="#ff6038" strokeWidth={2.5} dot={false} isAnimationActive={false} />
      <Line type="linear" dataKey="Vc" name="φVc" stroke="#4c8050" strokeWidth={1.6} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
      <Line type="linear" dataKey="phiVnMax" name="φVn,máx" stroke="#766593" strokeWidth={1.4} strokeDasharray="2 3" dot={false} isAnimationActive={false} />{crit}
    </ComposedChart></ResponsiveContainer></Frame>

    <Frame title="Esfuerzos en transferencia (liberación)" desc={`Compresión positiva. Límites: compresión ${f2(L.relComp, 2)} ksi (0.65·f'ci), tracción −${f2(L.relTens, 3)} ksi. Fuerza de pretensado reducida dentro de la longitud de transferencia.`}><ResponsiveContainer><ComposedChart {...common}>
      {grid}{xAxis}<YAxis tick={axis} label={yl("σ (ksi)")} />{tooltip}{legend}
      <ReferenceLine y={0} stroke="#111310" />{lim(L.relComp, "0.65 f'ci", "#a83215")}{lim(-L.relTens, "−0.24√f'ci", "#a83215")}
      <Line type="monotone" dataKey="relTop" name="Fibra superior" stroke="#718e31" strokeWidth={2.2} dot={false} isAnimationActive={false} />
      <Line type="monotone" dataKey="relBot" name="Fibra inferior" stroke="#2b6cb0" strokeWidth={2.2} dot={false} isAnimationActive={false} />
    </ComposedChart></ResponsiveContainer></Frame>

    <Frame title="Esfuerzos en servicio (Servicio I y III)" desc={`Compresión: ${f2(L.compPerm, 2)} ksi (cargas permanentes) y ${f2(L.compTot, 2)} ksi (totales). Tracción Servicio III: −${f2(L.tensIII, 3)} ksi.`}><ResponsiveContainer><ComposedChart {...common}>
      {grid}{xAxis}<YAxis tick={axis} label={yl("σ (ksi)")} />{tooltip}{legend}
      <ReferenceLine y={0} stroke="#111310" />{lim(L.compTot, "0.60 f'c", "#a83215")}{lim(L.compPerm, "0.45 f'c", "#d3a509")}{L.tensIII > 0 ? lim(-L.tensIII, "tracción Serv. III", "#a83215") : null}
      <Line type="monotone" dataKey="topPerm" name="Sup. viga · permanentes" stroke="#4c8050" strokeWidth={1.8} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
      <Line type="monotone" dataKey="topTot" name="Sup. viga · totales" stroke="#718e31" strokeWidth={2.4} dot={false} isAnimationActive={false} />
      <Line type="monotone" dataKey="botIII" name="Inf. viga · Serv. III" stroke="#2b6cb0" strokeWidth={2.4} dot={false} isAnimationActive={false} />
      <Line type="monotone" dataKey="deckTot" name="Sup. losa · totales" stroke="#ff6038" strokeWidth={1.8} dot={false} isAnimationActive={false} />
    </ComposedChart></ResponsiveContainer></Frame>

    <Frame title="Separación de estribos" desc="s teórica por resistencia (limitada a 60 in en la gráfica), s máx de §5.7.2.6 y la separación real colocada."><ResponsiveContainer><ComposedChart {...common}>
      {grid}{xAxis}<YAxis tick={axis} domain={[0, (max: number) => Math.ceil(Math.min(max, 60) / 5) * 5 + 5]} allowDataOverflow label={yl("s (in)")} />{tooltip}{legend}
      <Line type="monotone" dataKey="sTheo" name="s teórica" stroke="#718e31" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
      <Line type="linear" dataKey="sMax" name="s máx" stroke="#ff6038" strokeWidth={1.8} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
      <Line type="stepAfter" dataKey="sReal" name="s real" stroke="#111310" strokeWidth={2.5} dot={{ r: 3, fill: "#c7f36b", stroke: "#111310", strokeWidth: 1 }} connectNulls isAnimationActive={false} />{crit}
    </ComposedChart></ResponsiveContainer></Frame>

    <Frame title="Parámetros del método general (MCFT)" desc="Ángulo θ de las fisuras diagonales (°) y factor β de transmisión de tracción (§5.7.3.4.2). Dependen de la deformación longitudinal εs."><ResponsiveContainer><ComposedChart {...common}>
      {grid}{xAxis}<YAxis yAxisId="l" tick={axis} label={yl("θ (°)")} /><YAxis yAxisId="r" orientation="right" tick={axis} />{tooltip}{legend}
      <Line yAxisId="l" type="monotone" dataKey="theta" name="θ (°)" stroke="#766593" strokeWidth={2.3} dot={false} isAnimationActive={false} />
      <Line yAxisId="r" type="monotone" dataKey="beta" name="β" stroke="#d3a509" strokeWidth={2.3} dot={false} isAnimationActive={false} />{crit}
    </ComposedChart></ResponsiveContainer></Frame>

    <div className="xl:col-span-2"><Frame title="Relaciones demanda / capacidad a lo largo de la viga" desc="D/C ≤ 1.00 en todas las verificaciones: flexión, refuerzo mínimo, cortante, refuerzo longitudinal por cortante (§5.7.3.5) y esfuerzos." h={320}><ResponsiveContainer><ComposedChart {...common}>
      {grid}{xAxis}<YAxis tick={axis} domain={[0, Math.ceil(ratioMax * 10) / 10]} label={yl("D / C")} />{tooltip}{legend}
      <ReferenceLine y={1} stroke="#a83215" strokeDasharray="5 4" label={{ value: "D/C = 1", position: "insideTopRight", fill: "#a83215", fontSize: 9 }} />
      <Line type="monotone" dataKey="dcM" name="Flexión Mu/φMn" stroke="#718e31" strokeWidth={2.2} dot={false} isAnimationActive={false} />
      <Line type="monotone" dataKey="dcMin" name="Mín. flexión" stroke="#766593" strokeWidth={1.5} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
      <Line type="linear" dataKey="dcV" name="Cortante Vu/φVn" stroke="#ff6038" strokeWidth={2.2} dot={false} isAnimationActive={false} />
      <Line type="linear" dataKey="dcL" name="Longitudinal §5.7.3.5" stroke="#d3a509" strokeWidth={1.8} dot={false} isAnimationActive={false} />
      <Line type="monotone" dataKey="dcS" name="Esfuerzos" stroke="#2b6cb0" strokeWidth={2} dot={false} isAnimationActive={false} />{crit}
    </ComposedChart></ResponsiveContainer></Frame></div>
  </div>;
}
