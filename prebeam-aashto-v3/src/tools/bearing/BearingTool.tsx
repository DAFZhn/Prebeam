import "./bearing.css";
import ToolFrame, { Pill } from "../../components/ToolFrame";
import ToolActions from "../../components/ToolActions";
import { useHistory,reviveInto } from "../../lib/history";
import Equation from "./Equation";
import { useEffect, useMemo, useState } from "react";
import { Badge, DcBar, NumField, Section, SelectField, Stat, TextField, Toggle, f } from "./ui";
import { cn } from "../../utils/cn";
import BearingSchematic from "./BearingSchematic";
import { ANCHOR_GRADES, DEFAULT_BEARING, HARDNESS, analyzeBearing, blankBearing, fracIn, type AnchorGrade, type BearingInputs, type Hardness } from "./engine";
import { DEFAULT_DESIGN_OPTIONS, designBearing, type Candidate, type DesignOutcome } from "./design";
import { bearingInputsFromAashto } from "./fromAashto";
import { calculateAashto } from "../aashto/engine";
import { buildBearingSheets } from "./exportXlsx";
import { ActionButton } from "../../components/ui";
import { Import } from "lucide-react";
import { buildXlsx, downloadXlsx } from "../../lib/xlsx";
import { bearingCsv, buildMemoria } from "./memoria";

const sections = [{id:"check",label:"Verificación"},{id:"design",label:"Diseño automático"},{id:"memo",label:"Memoria de cálculo"}];


function download(name: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export default function BearingTool() {
  const history = useHistory(()=>DEFAULT_BEARING,{storageKey:"prebeam.bearing.v1",revive:raw=>reviveInto(raw,DEFAULT_BEARING)});
  const inp = history.state;
  const [tab, setTab] = useState("check");
  const [notes, setNotes] = useState<string[] | null>(null);
  const [design, setDesign] = useState<DesignOutcome | null>(null);
  const [dOpt, setDOpt] = useState({ ...DEFAULT_DESIGN_OPTIONS });

  useEffect(()=>{setDesign(null);},[inp,dOpt]);
  const set = <K extends keyof BearingInputs>(k: K,v:BearingInputs[K]) => history.set({[k]:v} as Partial<BearingInputs>);
  const replace = history.replace;
  const out = useMemo(() => analyzeBearing(inp), [inp]);
  const res = out.ok ? out : null;
  const memo = useMemo(() => (res ? buildMemoria(res) : []), [res]);

  const loadFromBeam = () => {
    let beam;
    try {
      const saved = localStorage.getItem(document.documentElement.dataset.account + ":prebeam-aashto-v1");
      if (saved) beam = calculateAashto(JSON.parse(saved));
    } catch { /* Se mantiene el apoyo actual si la viga es inválida. */ }
    if (!beam?.ok) {setNotes(["Abre y calcula una viga AASHTO válida en esta cuenta y navegador antes de importarla."]);return;}
    const r = bearingInputsFromAashto(beam, { project: inp.project, element: inp.element, author: inp.author });
    replace(r.inputs);
    setNotes(r.notes);
  };

  const runDesign = () => {
    if (!res) return;
    setDesign(designBearing(inp, dOpt));
  };
  const apply = (c: Candidate) => {
    replace({ ...inp, method: c.method, L: c.L, W: c.W, hri: c.hri, hre: c.hre, hs: c.hs, nInt: c.nInt });
    setTab("check");
  };

  const grouped = useMemo(() => {
    if (!res) return [];
    const m = new Map<string, typeof res.checks>();
    res.checks.forEach((c) => m.set(c.group, [...(m.get(c.group) ?? []), c]));
    return Array.from(m.entries());
  }, [res]);

  const exportExcel=()=>{

    if (!res) return;
    downloadXlsx(buildXlsx(buildBearingSheets(res,design)), "apoyo-elastomerico.xlsx");
  };

  return (
    <ToolFrame navClassName="bearing-nav" calculation={history.state} nav={sections} selectedSection={tab} onSelectSection={setTab}
      actions={<><ActionButton onClick={loadFromBeam} title="Importar de viga AASHTO guardada" aria-label="Importar de viga AASHTO guardada"><Import className="h-4 w-4"/> <span className="hidden xl:inline">Importar viga</span></ActionButton><ToolActions history={history} onExample={()=>replace(DEFAULT_BEARING)}
        onReset={()=>replace(blankBearing(inp.author))} onExcel={exportExcel}
        onCsv={()=>res && download("apoyo-elastomerico.csv",bearingCsv(res),"text/csv")} exportDisabled={!res} /></>}
      badges={<><Pill>AASHTO LRFD §14.7</Pill><Pill>Método {inp.method}</Pill>
        <Pill>{inp.fixity==="fixed"?"Apoyo fijo":"Apoyo móvil"}</Pill><Pill>Sistema inglés</Pill></>}
      aside={<div className="space-y-3">


        {notes && (
          <div className="rounded-lg border border-lime-dark/50 bg-lime/20 p-3 text-[11.5px] leading-snug">
            <div className="mb-1 font-bold uppercase tracking-wide">Datos recibidos de la viga</div>
            <ul className="list-disc space-y-1 pl-4 text-neutral-800">{notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
          </div>
        )}

        <Section title="Proyecto" defaultOpen={false}>
          <div className="col-span-2"><TextField label="Proyecto" value={inp.project} onChange={(v) => set("project", v)} /></div>
          <TextField label="Elemento" value={inp.element} onChange={(v) => set("element", v)} />
          <TextField label="Calculó" value={inp.author} onChange={(v) => set("author", v)} />
        </Section>

        <Section title="Reacciones por apoyo" tag="kip · sin factorizar">
          <NumField label="PDC" unit="kip" value={inp.PDC} onChange={(v) => set("PDC", v)} hint="VDC de la viga AASHTO en x = 0" />
          <NumField label="PDW" unit="kip" value={inp.PDW} onChange={(v) => set("PDW", v)} hint="VDW en x = 0" />
          <NumField label="PLL (con IM)" unit="kip" value={inp.PLL} onChange={(v) => set("PLL", v)} hint="VLL en x = 0: HL-93 con IM y factor de distribución" />
          <NumField label="PLL sin IM" unit="kip" value={inp.PLLnoIM} onChange={(v) => set("PLLnoIM", v)} hint="Opcional; 0 = usar PLL con IM" />
          <NumField label="Pmin" unit="kip" value={inp.Pmin} onChange={(v) => set("Pmin", v)} hint="0 = usar PDC" />
          <div />
          <NumField label="γDC" value={inp.gDC} onChange={(v) => set("gDC", v)} />
          <NumField label="γDW" value={inp.gDW} onChange={(v) => set("gDW", v)} />
          <NumField label="γLL" value={inp.gLL} onChange={(v) => set("gLL", v)} />
        </Section>

        <Section title="Método y elastómero" tag="§14.7.5 · §14.7.6">
          <SelectField label="Método" value={inp.method} onChange={(v) => set("method", v)} options={[{ value: "B", label: "B · §14.7.5 (deformación combinada)" }, { value: "A", label: "A · §14.7.6 (límites de esfuerzo)" }]} />
          <SelectField label="Apoyo" value={inp.fixity} onChange={(v) => set("fixity", v)} options={[{ value: "free", label: "Móvil (permite cortante)" }, { value: "fixed", label: "Fijo contra traslación" }]} />
          <SelectField label="Dureza Shore A" value={inp.hardness} onChange={(v) => set("hardness", v as Hardness)} options={([50, 60, 70] as Hardness[]).map((h) => ({ value: h, label: `${h} · G ${HARDNESS[h].Gmin}–${HARDNESS[h].Gmax} ksi` }))} />
          <NumField label="G especificado" unit="ksi" value={inp.G} onChange={(v) => set("G", v)} hint="0 = tomar el límite del rango de dureza" />
          <NumField label="Tolerancia de G" unit="%" value={inp.Gtol} onChange={(v) => set("Gtol", v)} hint="M251: ±15 %. Gmin para capacidad, Gmax para fuerzas" />
          <NumField label="Factor ε (modelo)" value={inp.epsFactor} onChange={(v) => set("epsFactor", v)} hint="No linealidad del modelo de deformación axial" />
          <NumField label="ε total (curva)" value={inp.epsTL} onChange={(v) => set("epsTL", v)} hint="Deformación unitaria por carga total de la curva AASHTO C14.7.5.3.3; 0 = modelo" />
          <NumField label="ε carga viva (curva)" value={inp.epsLL} onChange={(v) => set("epsLL", v)} />
          <div className="col-span-2"><Toggle label="Hay juntas de tablero sobre el apoyo (verificar deflexión por carga viva)" checked={inp.deckJoints} onChange={(v) => set("deckJoints", v)} /></div>
        </Section>

        <Section title="Dimensiones y capas" tag="in">
          <NumField label="L (paralela a la viga)" unit="in" value={inp.L} onChange={(v) => set("L", v)} />
          <NumField label="W (transversal)" unit="in" value={inp.W} onChange={(v) => set("W", v)} />
          <NumField label="hri · capa interna" unit="in" value={inp.hri} onChange={(v) => set("hri", v)} />
          <NumField label="Capas internas n" value={inp.nInt} onChange={(v) => set("nInt", Math.round(v))} step="1" />
          <NumField label="hre · cubierta" unit="in" value={inp.hre} onChange={(v) => set("hre", v)} />
          <NumField label="hs · placa de acero" unit="in" value={inp.hs} onChange={(v) => set("hs", v)} />
          <NumField label="Fy placas" unit="ksi" value={inp.Fy} onChange={(v) => set("Fy", v)} />
          <div />
          <NumField label="L máx. disponible" unit="in" value={inp.Lmax} onChange={(v) => set("Lmax", v)} hint="Ancho del asiento / apoyo en la viga. 0 = sin límite" />
          <NumField label="W máx. disponible" unit="in" value={inp.Wmax} onChange={(v) => set("Wmax", v)} hint="Ancho del ala inferior menos chaflanes y holguras" />
        </Section>

        <Section title="Temperatura y movimientos" tag="§3.12.2 · §14.7.5.3.4" defaultOpen={false}>
          <NumField label="Lexp (al punto fijo)" unit="ft" value={inp.Lexp} onChange={(v) => set("Lexp", v)} />
          <NumField label="α concreto" unit="×10⁻⁶/°F" value={inp.alpha} onChange={(v) => set("alpha", v)} />
          <NumField label="T máxima" unit="°F" value={inp.Tmax} onChange={(v) => set("Tmax", v)} />
          <NumField label="T mínima" unit="°F" value={inp.Tmin} onChange={(v) => set("Tmin", v)} />
          <NumField label="T de instalación" unit="°F" value={inp.Tset} onChange={(v) => set("Tset", v)} />
          <NumField label="εcs fluencia+retr." unit="in/in" value={inp.epsCS} onChange={(v) => set("epsCS", v)} hint="Acortamiento posterior a la instalación; PCI ≈ 0.0003" />
          <NumField label="γTU" value={inp.gTU} onChange={(v) => set("gTU", v)} />
          <NumField label="Factor subestructura" value={inp.subFactor} onChange={(v) => set("subFactor", v)} hint="≤ 1: flexibilidad de columna/estribo" />
          <NumField label="Δ constructivo" unit="in" value={inp.dExtra} onChange={(v) => set("dExtra", v)} />
          <NumField label="Δ transversal" unit="in" value={inp.dTrans} onChange={(v) => set("dTrans", v)} />
          <NumField label="Frenado Hbr" unit="kip" value={inp.Hbr} onChange={(v) => set("Hbr", v)} hint="Componente cíclica longitudinal por apoyo" />
        </Section>

        <Section title="Rotaciones" tag="rad · C14.4.2" defaultOpen={false}>
          <NumField label="θ permanente (eje transv.)" unit="rad" value={inp.thPerm} onChange={(v) => set("thPerm", v)} step="0.0001" hint="Neta, con signo" />
          <NumField label="θ carga viva (eje transv.)" unit="rad" value={inp.thLL} onChange={(v) => set("thLL", v)} step="0.0001" />
          <NumField label="θ incertidumbre" unit="rad" value={inp.thTol} onChange={(v) => set("thTol", v)} step="0.0005" hint="AASHTO: 0.005 rad" />
          <NumField label="Asiento fuera de nivel" unit="%" value={inp.slopePct} onChange={(v) => set("slopePct", v)} />
          <NumField label="θ perm. (eje long.)" unit="rad" value={inp.thPermZ} onChange={(v) => set("thPermZ", v)} step="0.0001" />
          <NumField label="θ viva (eje long.)" unit="rad" value={inp.thLLZ} onChange={(v) => set("thLLZ", v)} step="0.0001" />
          <NumField label="θ incert. (eje long.)" unit="rad" value={inp.thTolZ} onChange={(v) => set("thTolZ", v)} step="0.0005" hint="Aplique 0.005 aquí si el proyecto lo exige también para el giro transversal" />
          <div />
          <div className="col-span-2"><Toggle label="Placa de asiento biselada (el apoyo queda horizontal)" checked={inp.bevel} onChange={(v) => set("bevel", v)} /></div>
        </Section>

        <Section title="Anclaje" tag="§14.8.3" defaultOpen={false}>
          <NumField label="Hext de diseño" unit="kip" value={inp.Hext} onChange={(v) => set("Hext", v)} hint="Sismo, viento o frenado que debe resistir el anclaje" />
          <SelectField label="Material" value={inp.anchorGrade} onChange={(v) => set("anchorGrade", v as AnchorGrade)} options={(Object.keys(ANCHOR_GRADES) as AnchorGrade[]).map((g) => ({ value: g, label: ANCHOR_GRADES[g].label }))} />
          <NumField label="Diámetro Ø" unit="in" value={inp.anchorDia} onChange={(v) => set("anchorDia", v)} />
          <NumField label="Cantidad" value={inp.anchorQty} onChange={(v) => set("anchorQty", Math.round(v))} step="1" />
          <div className="col-span-2"><Toggle label="Rosca en el plano de corte (0.38 en vez de 0.48)" checked={inp.threadsInShear} onChange={(v) => set("threadsInShear", v)} /></div>
        </Section>
      </div>}>
      <div id={tab} className="min-w-0 scroll-mt-32 space-y-4">
        {!out.ok && (
          <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900">
            <div className="mb-1 font-bold">Revise los datos de entrada</div>
            <ul className="list-disc pl-5">{out.errors.map((e) => <li key={e}>{e}</li>)}</ul>
          </div>
        )}

        {res && tab === "check" && (
          <>
            <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-lg px-5 py-4", res.allOk ? "bg-ink text-bone" : "bg-red-700 text-white")}>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-widest opacity-70">Método {res.method} · {inp.fixity === "fixed" ? "apoyo fijo" : "apoyo móvil"}</div>
                <div className="text-2xl font-extrabold tracking-tight">{res.allOk ? "EL APOYO CUMPLE" : "EL APOYO NO CUMPLE"}</div>
              </div>
              <div className="text-right font-mono text-sm">
                <div className="text-lg font-semibold text-lime">{res.geom.label}</div>
                <div className="opacity-80">D/C máx. {f(res.util)} · {res.governing ? res.governing.label : "—"}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Esfuerzo σs" value={f(res.loads.sTL, 3)} unit="ksi" sub={`σL = ${f(res.loads.sL, 3)} · PTL = ${f(res.loads.PTL, 1)} kip`} tone="slate" />
              <Stat label="Factor de forma S" value={f(res.geom.S, 2)} sub={`A = ${f(res.geom.A, 0)} in² · n = ${f(res.geom.nEff, 1)}`} tone="slate" />
              <Stat label="Δs · hrt" value={f(res.movement.dS, 2)} unit="in" sub={`hrt = ${f(res.geom.hrt, 3)} · 2Δs = ${f(2 * res.movement.dS, 2)}`} tone={res.geom.hrt >= 2 * res.movement.dS ? "green" : "red"} />
              <Stat label="Fuerza horizontal H" value={f(res.movement.H, 2)} unit="kip" sub={`0.2·Pmin = ${f(res.anchor.slipLimit, 2)} kip`} tone="amber" />
              <Stat label="Rotación total" value={f(res.rotation.thx, 4)} unit="rad" sub={`θz = ${f(res.rotation.thz, 4)}`} tone="slate" />
              <Stat label={res.method === "B" ? "γ combinada" : "S²/n"} value={res.method === "B" ? f(res.combined.total, 2) : f(res.geom.S ** 2 / inp.nInt, 1)} sub={res.method === "B" ? "límite 5.0" : `límite ${inp.nInt <= 2 ? 22 : 20}`} tone="slate" />
              <Stat label="Estabilidad" value={res.stab.stable ? "Estable" : `${f(res.stab.limit, 2)}`} unit={res.stab.stable ? "" : "ksi"} sub={res.method === "B" ? `A = ${f(res.stab.A, 3)} · B = ${f(res.stab.B, 3)}` : `H = ${f(res.geom.H, 2)} ≤ ${f(Math.min(inp.L, inp.W) / 3, 2)} in`} tone="slate" />
              <Stat label="Anclaje" value={res.anchor.required ? "Requerido" : "No requerido"} sub={res.anchor.required ? `Hd = ${f(res.anchor.Hd, 2)} kip · mín. ${res.anchor.nReq} Ø${fracIn(inp.anchorDia)}` : "retenido por fricción"} tone={res.anchor.required ? (res.checks.find((c) => c.id === "anchor")?.ok ? "green" : "red") : "lime"} />
            </div>

            {res.warnings.length > 0 && (
              <div className="space-y-1.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-[12.5px] text-amber-950">
                {res.warnings.map((w) => <div key={w} className="flex gap-2"><span>▲</span><span>{w}</span></div>)}
              </div>
            )}

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
              <div className="bearing-checks overflow-hidden rounded-lg border border-neutral-300 bg-white">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="bg-ink text-[10px] uppercase tracking-wider text-bone">
                    <tr><th className="px-3 py-2">Verificación</th><th className="px-2 py-2">Demanda</th><th className="px-2 py-2">Capacidad</th><th className="w-24 px-2 py-2">D/C</th><th className="px-2 py-2">Estado</th></tr>
                  </thead>
                  <tbody>
                    {grouped.map(([g, list]) => (
                      <GroupRows key={g} group={g} list={list} />
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="space-y-3">
                <div className="rounded-lg border border-neutral-300 bg-white p-3"><BearingSchematic res={res} /></div>
                <div className="rounded-lg border border-neutral-300 bg-white p-3.5 font-mono text-[11.5px] leading-relaxed">
                  <div className="mb-1 font-sans text-[11px] font-bold uppercase tracking-wide text-neutral-600">Especificación</div>
                  <div>Apoyo laminado {res.geom.label}</div>
                  <div>2 cubiertas de {fracIn(inp.hre)}" + {inp.nInt} capas de {fracIn(inp.hri)}"</div>
                  <div>{res.geom.nShims} placas de acero {inp.hs.toFixed(4)}" (Fy {inp.Fy} ksi)</div>
                  <div>Shore A {inp.hardness} · G = {inp.G > 0 ? inp.G.toFixed(3) : `${res.G.min.toFixed(3)}–${res.G.max.toFixed(3)}`} ksi ± {inp.Gtol} %</div>
                  <div>hrt = {f(res.geom.hrt, 3)} in · H = {f(res.geom.H, 3)} in</div>
                  <div>Pu = {f(res.loads.Pu, 1)} kip (Resistencia I)</div>
                  <div>Método {res.method} · {inp.fixity === "fixed" ? "fijo" : "móvil"}</div>
                  <div className="mt-1 text-neutral-500">Δs = {f(res.movement.dS, 3)} in · γTU = {inp.gTU}</div>
                </div>
              </div>
            </div>
          </>
        )}

        {res && tab === "design" && (
          <div className="space-y-4">
            <div className="rounded-lg border border-neutral-300 bg-white p-4">
              <div className="mb-3 text-[13px] font-bold uppercase tracking-wide">Búsqueda de dimensiones y capas</div>
              <p className="mb-3 text-[13px] text-neutral-600">
                Explora L, W, hri, número de capas y calibre de placa con las reacciones, movimientos y rotaciones actuales, dentro de L ≤ {inp.Lmax || 16} in y W ≤ {inp.Wmax || 36} in.
                Devuelve las combinaciones que cumplen todas las verificaciones con el menor volumen de elastómero y acero.
              </p>
              <div className="grid gap-3 sm:grid-cols-4">
                <Toggle label="Método B" checked={dOpt.methods.includes("B")} onChange={(v) => setDOpt({ ...dOpt, methods: v ? Array.from(new Set([...dOpt.methods, "B" as const])) : dOpt.methods.filter((m) => m !== "B") })} />
                <Toggle label="Método A" checked={dOpt.methods.includes("A")} onChange={(v) => setDOpt({ ...dOpt, methods: v ? Array.from(new Set([...dOpt.methods, "A" as const])) : dOpt.methods.filter((m) => m !== "A") })} />
                <NumField label="D/C máximo" value={dOpt.maxUtil} onChange={(v) => setDOpt({ ...dOpt, maxUtil: Math.min(1, Math.max(0.3, v)) })} step="0.05" />
                <NumField label="Paso L, W" unit="in" value={dOpt.step} onChange={(v) => setDOpt({ ...dOpt, step: Math.max(0.25, v) })} step="0.25" />
              </div>
              <button onClick={runDesign} disabled={!dOpt.methods.length} className="mt-4 rounded-md bg-ink px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-lime hover:bg-ink-2 disabled:opacity-40">Dimensionar apoyo</button>
              {design && <span className="ml-3 font-mono text-xs text-neutral-500">{design.evaluated} combinaciones evaluadas · {design.candidates.length} válidas</span>}
            </div>
            {design?.messages.map((m) => <div key={m} className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-[12.5px] text-amber-950">{m}</div>)}
            {design && design.candidates.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-neutral-300 bg-white">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="bg-ink text-[10px] uppercase tracking-wider text-bone">
                    <tr><th className="px-3 py-2">#</th><th className="px-2 py-2">Método</th><th className="px-2 py-2">L × W × H (in)</th><th className="px-2 py-2">Capas</th><th className="px-2 py-2">Placas</th><th className="px-2 py-2">σs</th><th className="px-2 py-2">D/C</th><th className="px-2 py-2">Gobierna</th><th className="px-2 py-2" /></tr>
                  </thead>
                  <tbody>
                    {design.candidates.map((c, i) => (
                      <tr key={i} className="border-t border-neutral-200 hover:bg-bone">
                        <td className="px-3 py-2 font-mono">{i + 1}</td>
                        <td className="px-2 py-2 font-mono font-semibold">{c.method}</td>
                        <td className="px-2 py-2 font-mono">{fracIn(c.L)} × {fracIn(c.W)} × {fracIn(c.H)}</td>
                        <td className="px-2 py-2 font-mono">2×{fracIn(c.hre)} + {c.nInt}×{fracIn(c.hri)}</td>
                        <td className="px-2 py-2 font-mono">{c.nInt + 1} × {c.hs.toFixed(4)}</td>
                        <td className="px-2 py-2 font-mono">{f(c.result.loads.sTL, 3)} ksi</td>
                        <td className="px-2 py-2 font-mono">{f(c.util, 2)}</td>
                        <td className="px-2 py-2 text-[11.5px] text-neutral-600">{c.result.governing?.label}</td>
                        <td className="px-2 py-2"><button onClick={() => apply(c)} className="rounded border border-ink px-2.5 py-1 text-[11px] font-semibold uppercase hover:bg-lime">Aplicar</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {res && tab === "memo" && (
          <div className="space-y-5">
            <div className="hidden print:block">
              <h1 className="text-xl font-bold">Memoria de cálculo · Apoyo elastomérico · AASHTO LRFD §14.7</h1>
              <p className="text-sm">{inp.project} — {inp.element} — {inp.author}</p>
            </div>
            {memo.map((s) => (
              <section key={s.title} className="break-inside-avoid rounded-lg border border-neutral-300 bg-white">
                <h3 className="bg-ink px-4 py-2 text-[12px] font-bold uppercase tracking-wider text-bone">{s.title}</h3>
                <div className="divide-y divide-neutral-200">
                  {s.steps.map((st) => (
                    <div key={st.title} className="grid gap-1 px-4 py-3 md:grid-cols-[200px_1fr]">
                      <div>
                        <div className="text-[13px] font-semibold">{st.title}</div>
                        <div className="font-mono text-[10px] text-neutral-500">AASHTO {st.clause}</div>
                      </div>
                      <dl className="min-w-0 grid gap-3">
                        {([["Ecuación",st.eq],["Sustitución",st.sub],["Resultado",st.res]] as const).map(([label,value])=><div key={label} className={label==="Resultado"?"rounded bg-bone-2 p-2":"px-2"}>
                          <dt className="text-[10px] uppercase tracking-widest text-neutral-600">{label}</dt>
                          <dd className="font-serif text-base leading-relaxed break-words">{label==="Ecuación" ? <Equation source={value}/> : value.split(/\s*;\s*|\s+·\s+(?=[^·=]{1,14} =)/).map((line,i)=><div key={i}>{line}</div>)}</dd>
                        </div>)}
                      </dl>
                    </div>
                  ))}
                </div>
              </section>
            ))}
            <p className="rounded-lg border border-neutral-300 bg-bone-2 p-3 text-[12px] text-neutral-700">
              Herramienta de apoyo. Los resultados deben ser revisados por el ingeniero responsable según la edición de AASHTO LRFD vigente en el proyecto.
            </p>
          </div>
        )}
      </div>
    </ToolFrame>
  );
}

function GroupRows({ group, list }: { group: string; list: import("./engine").Check[] }) {
  return (
    <>
      <tr className="bg-bone-2"><td colSpan={5} className="px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-neutral-600">{group}</td></tr>
      {list.map((c) => (
        <tr key={c.id} className="check-row border-t border-neutral-200 align-top">
          <td className="px-3 py-2">
            <div className="font-medium leading-tight">{c.label} {c.estimated && <span className="ml-1 rounded bg-amber-100 px-1 font-mono text-[9px] text-amber-800">estimado</span>} {c.advisory && <span className="ml-1 rounded bg-neutral-200 px-1 font-mono text-[9px] text-neutral-700">informativo</span>}</div>
            <div className="font-mono text-[10.5px] text-neutral-500">§{c.clause} · {c.expr}</div>
            {c.note && <div className="text-[10.5px] text-neutral-500">{c.note}</div>}
          </td>
          <td data-label="Demanda" className="px-2 py-2 font-mono">{f(c.demand, 3)} <span className="text-neutral-400">{c.unit}</span></td>
          <td data-label="Capacidad" className="px-2 py-2 font-mono">{f(c.capacity, 3)} <span className="text-neutral-400">{c.unit}</span></td>
          <td data-label="D/C" className="check-ratio px-2 py-2"><div className="font-mono text-[11px]">{f(c.dc, 2)}</div><DcBar dc={c.dc} /></td>
          <td data-label="Estado" className="px-2 py-2"><Badge ok={c.ok} /></td>
        </tr>
      ))}
    </>
  );
}
