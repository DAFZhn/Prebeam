import "./bearing.css";
import ToolFrame, { Pill } from "../../components/ToolFrame";
import ToolActions from "../../components/ToolActions";
import { useHistory,reviveInto } from "../../lib/history";
import Equation from "./Equation";
import { useEffect, useMemo, useState } from "react";
import { Badge, DcBar, NumField, Section, SelectField, Stat, TextField, Toggle, f } from "./ui";
import { cn } from "../../utils/cn";
import BearingSchematic from "./BearingSchematic";
import { connectionNote, horizontalDefaults, bearingEdit, checkStatus, editionOf, referenceNote, ANCHOR_GRADES, DEFAULT_BEARING, HARDNESS, analyzeBearing, blankBearing, fracIn, type AnchorGrade, type BearingInputs, type Hardness } from "./engine";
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
  const set = <K extends keyof BearingInputs>(k: K,v:BearingInputs[K]) => {
    const {patch,reset}=bearingEdit(inp,k,v);
    if(reset)setNotes(["Se borraron los valores de curva por un cambio de cargas, material o geometría. Puedes deshacer el cambio o ingresar los valores actualizados."]);
    if(!reset)setNotes(null);
    history.set(patch);
  };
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
    replace({...r.inputs,edition:inp.edition});
    setNotes(r.notes);
  };

  const runDesign = () => {
    if (!res) return;
    setDesign(designBearing(inp, dOpt));
  };
  const apply = (c: Candidate) => {
    replace(c.inputs);
    setTab("check");
  };

  const grouped = useMemo(() => {
    if (!res) return [];
    const m = new Map<string, typeof res.checks>();
    for(const c of res.checks.filter(c=>!c.supplemental))m.set(c.group,[...(m.get(c.group)??[]),c]);
    m.set("Controles complementarios",res.checks.filter(c=>c.supplemental));
    return Array.from(m.entries());
  }, [res]);

  const applicability=res?.checks.find(c=>c.id==="A-applic");
  const guide=res?.checks.find(c=>c.id==="A-guide");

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
            <div className="mb-1 font-bold uppercase tracking-wide">Notas de los datos de entrada</div>
            <ul className="list-disc space-y-1 pl-4 text-neutral-800">{notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
          </div>
        )}

        <Section title="Proyecto" defaultOpen={false}>
          <div className="col-span-2"><TextField label="Proyecto" value={inp.project} onChange={(v) => set("project", v)} /></div>
          <div className="col-span-2"><TextField label="Edición contractual · referencia" value={inp.edition??""} onChange={v=>set("edition",v)} /></div>
          <TextField label="Elemento" value={inp.element} onChange={(v) => set("element", v)} />
          <TextField label="Calculó" value={inp.author} onChange={(v) => set("author", v)} />
        </Section>

        <Section title="Reacciones por apoyo" tag="kip · sin factorizar">
          <NumField label="PDC" unit="kip" value={inp.PDC} onChange={(v) => set("PDC", v)} hint="VDC de la viga AASHTO en x = 0" />
          <NumField label="PDW" unit="kip" value={inp.PDW} onChange={(v) => set("PDW", v)} hint="VDW en x = 0" />
          <NumField label="PLL (con IM)" unit="kip" value={inp.PLL} onChange={(v) => set("PLL", v)} hint="VLL en x = 0: HL-93 con IM y factor de distribución" />
          <NumField label="PLL sin IM" unit="kip" value={inp.PLLnoIM} onChange={(v) => set("PLLnoIM", v)} hint="Opcional; 0 = usar PLL con IM" />
          <NumField label="Pmin" unit="kip" value={inp.Pmin} onChange={(v) => set("Pmin", v)} hint="Mínima permanente antes del levantamiento. 0 usa PDC." />
          <NumField label="P ascendente" unit="kip" value={inp.upliftService??0} onChange={v=>set("upliftService",v)} />
          <p className="col-span-2 text-xs leading-relaxed">Con Pmin en cero se usa PDC. La reacción ascendente de servicio se resta una sola vez. No incluyas tráfico descendente.</p>
          <NumField label="γDC" value={inp.gDC} onChange={(v) => set("gDC", v)} />
          <NumField label="γDW" value={inp.gDW} onChange={(v) => set("gDW", v)} />
          <NumField label="γLL" value={inp.gLL} onChange={(v) => set("gLL", v)} />
        </Section>

        <Section title="Método y elastómero" tag="§14.7.5 · §14.7.6">
          <SelectField label="Método" value={inp.method} onChange={(v) => set("method", v)} options={[{ value: "B", label: "B · §14.7.5" }, { value: "A", label: "A · §14.7.6" }]} />
          <SelectField label="Apoyo" value={inp.fixity} onChange={(v) => set("fixity", v)} options={[{ value: "free", label: "Móvil" }, { value: "fixed", label: "Fijo" }]} />
          <SelectField label="Dureza Shore A" value={inp.hardness} onChange={(v) => set("hardness", v as Hardness)} options={([50, 60, 70] as Hardness[]).map((h) => ({ value: h, label: `${h} · G ${HARDNESS[h].Gmin}–${HARDNESS[h].Gmax} ksi` }))} />
          <NumField label="G especificado" unit="ksi" value={inp.G} onChange={(v) => set("G", v)} hint="0 = tomar el límite del rango de dureza" />
          {inp.G>0?<NumField label="Tolerancia de G" unit="%" value={inp.Gtol} onChange={(v) => set("Gtol", v)} hint="Referencia ±15 %. Gmin para deformaciones, Gmax para fuerzas" />:<p className="self-center text-xs">Se usa el intervalo por dureza.</p>}
          <NumField label="Factor ε (modelo)" value={inp.epsFactor} onChange={(v) => set("epsFactor", v)} hint="No linealidad del modelo de deformación axial" />

          <div className="col-span-2"><Toggle label="Hay juntas de tablero sobre el apoyo (verificar deflexión por carga viva)" checked={inp.deckJoints} onChange={(v) => set("deckJoints", v)} /></div>
        </Section>

        <Section title="Curvas del elastómero" tag="in/in" defaultOpen={false}>
          <p className="col-span-2 text-xs leading-relaxed">Ingresa la deformación unitaria para cada capa y carga. Un cero usa el modelo. Por ejemplo, 0.02 equivale a 2 %.</p>
          {([["Permanente","epsD","epsDcover"],["Viva con IM · juntas","epsLL","epsLLcover"],
            [inp.method==="A" && inp.PLLnoIM>0?"Total sin IM":"Total con IM","epsTL","epsTLcover"]] as const).map(([label,internal,cover])=>
            <div key={internal} className="col-span-2 grid grid-cols-2 gap-2">
              <strong className="col-span-2 text-xs">{label}</strong>
              <NumField label="ε interna" value={inp[internal]??0} onChange={v=>set(internal,v)} />
              <NumField label="ε cubierta" value={inp[cover]??0} onChange={v=>set(cover,v)} />
            </div>)}
          <p className="col-span-2 text-xs leading-relaxed">Al modificar cargas de servicio, método, dimensiones o material se restablecen las curvas.</p>
        </Section>

        <Section title="Dimensiones y capas" tag="in">
          <NumField label="L (paralela a la viga)" unit="in" value={inp.L} onChange={(v) => set("L", v)} />
          <NumField label="W (transversal)" unit="in" value={inp.W} onChange={(v) => set("W", v)} />
          <NumField label="hri · capa interna" unit="in" value={inp.hri} onChange={(v) => set("hri", v)} />
          <NumField label="Capas internas n" value={inp.nInt} onChange={(v) => set("nInt", Math.round(v))} step="1" />
          <NumField label="hre · cubierta" unit="in" value={inp.hre} onChange={(v) => set("hre", v)} />
          <NumField label="hs · placa de acero" unit="in" value={inp.hs} onChange={(v) => set("hs", v)} />
          <NumField label="Fy placas" unit="ksi" value={inp.Fy} onChange={(v) => set("Fy", v)} />
          <NumField label="Ancho neto / bruto" value={inp.plateNetRatio??1} onChange={v=>set("plateNetRatio",v)} hint="1 para placa maciza. Usa la menor relación para perforaciones solo en acero." />
          {inp.method==="A" && <div className="col-span-2 space-y-2">
            <Toggle label="Contar las dos medias cubiertas en S²/n si hre ≥ hri/2" checked={!!inp.creditCoversA} onChange={v=>set("creditCoversA",v)} />
            <Toggle label="Planta casi cuadrada · revisar S²/n desde 16" checked={!!inp.nearlySquareA} onChange={v=>set("nearlySquareA",v)} />
          </div>}
          <NumField label="L máx. disponible" unit="in" value={inp.Lmax} onChange={(v) => set("Lmax", v)} hint="Ancho del asiento / apoyo en la viga. 0 = sin límite" />
          <NumField label="W máx. disponible" unit="in" value={inp.Wmax} onChange={(v) => set("Wmax", v)} hint="Ancho del ala inferior menos chaflanes y holguras" />
        </Section>

        <Section title="Temperatura y movimientos" tag="§3.12.2 · §14.7" defaultOpen={false}>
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
          <p className="col-span-2 text-xs text-slate-600">Admite giros con signo. Se revisan ambos bordes con y sin carga viva. Las incertidumbres son magnitudes positivas o cero.</p>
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

        <Section title="Fricción" tag="Servicio" defaultOpen={false}>
          <NumField label="Fricción μ" value={inp.friction??horizontalDefaults.friction} onChange={v=>set("friction",v)} />
          <NumField label="Hs externa" unit="kip" value={inp.Hservice??0} onChange={v=>set("Hservice",v)} />
          <p className="col-span-2 text-xs leading-relaxed">Usa la interfaz más desfavorable. μ = 0.20 presupone superficies aptas. Con cero se exige restricción mecánica.</p>
          <p className="col-span-2 text-xs leading-relaxed">Hs externa es la envolvente completa de servicio para deslizamiento. Se toma la mayor entre esta y la calculada con movimiento y frenado. Ingresa los desplazamientos asociados en Movimientos.</p>
        </Section>
        <Section title="Anclaje" tag="Acero a corte" defaultOpen={false}>
          <p className="col-span-2 text-xs leading-relaxed">Hext es la envolvente factorizada de resistencia por apoyo. Incluye las fuerzas de restricción. No descuentes la fricción. Verifica este dato en proyectos anteriores.</p>
          <NumField label="Hext de diseño" unit="kip" value={inp.Hext} onChange={v=>set("Hext",v)} />
          <NumField label="φ resistencia" value={inp.anchorPhi??horizontalDefaults.anchorPhi} onChange={v=>set("anchorPhi",v)} />
          <NumField label="H extrema" unit="kip" value={inp.Hextreme??0} onChange={v=>set("Hextreme",v)} />
          <NumField label="φ extrema" value={inp.extremePhi??0} onChange={v=>set("extremePhi",v)} />
          <p className="col-span-2 text-xs leading-relaxed">Para evento extremo, indica la demanda factorizada y su φ contractual. Dejar la fuerza en cero omite esa comprobación.</p>
          <div className="col-span-2"><NumField label="Factor de reparto entre pernos" value={inp.anchorEfficiency??horizontalDefaults.anchorEfficiency} onChange={v=>set("anchorEfficiency",v)} /></div>
          <div className="col-span-2"><SelectField label="Material del anclaje" value={inp.anchorGrade} onChange={(v) => set("anchorGrade", v as AnchorGrade)} options={(Object.keys(ANCHOR_GRADES) as AnchorGrade[]).map((g) => ({ value: g, label: ANCHOR_GRADES[g].label }))} /></div>
          <NumField label="Diámetro Ø" unit="in" value={inp.anchorDia} onChange={(v) => set("anchorDia", v)} />
          <NumField label="Cantidad" value={inp.anchorQty} onChange={(v) => set("anchorQty", v)} step="1" />
          <div className="col-span-2"><Toggle label="Rosca en el plano de corte" checked={inp.threadsInShear} onChange={(v) => set("threadsInShear", v)} /></div>
          <p className="col-span-2 text-xs leading-relaxed">Se conserva C = 0.48 aunque se excluya la rosca. El factor de reparto considera la posible participación desigual de los pernos.</p>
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
            <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-lg px-5 py-4", res.allOk ? "bg-ink text-bone" : res.status==="Requiere revisión" ? "bg-amber-950 text-white" : "bg-red-800 text-white")}>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-widest opacity-70">Método {res.method} · {inp.fixity === "fixed" ? "apoyo fijo" : "apoyo móvil"}</div>
                <div className="text-2xl font-extrabold tracking-tight">{res.status.toUpperCase()}</div>
              </div>
              <div className="text-right font-mono text-sm">
                <div className="text-lg font-semibold text-lime">{res.geom.label}</div>
                <div className="opacity-80">D/C {res.governing?.supplemental?"complementaria":"de cálculo"} {f(res.util)} · {res.governing ? res.governing.label : "—"}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Esfuerzo σs" value={f(res.loads.sTL, 3)} unit="ksi" sub={`σL = ${f(res.loads.sL, 3)} · PTL = ${f(res.loads.PTL, 1)} kip`} tone="slate" />
              <Stat label="Factor de forma S" value={f(res.geom.S, 2)} sub={`A = ${f(res.geom.A, 0)} in² · ${inp.nInt} internas`} tone="slate" />
              <Stat label="Δs · hrt" value={f(res.movement.dS, 2)} unit="in" sub={`hrt = ${f(res.geom.hrt, 3)} · 2Δs = ${f(2 * res.movement.dS, 2)}`} tone={res.geom.hrt >= 2 * res.movement.dS ? "green" : "red"} />
              <Stat label="Horizontal · servicio" value={f(res.anchor.Hslip,2)} unit="kip" sub={`Fricción μN = ${f(res.anchor.slipLimit,2)} kip`} tone={res.anchor.normal===0?"red":"amber"} />
              <Stat label="Rotación total" value={f(res.rotation.thx, 4)} unit="rad" sub={`θz = ${f(res.rotation.thz, 4)}`} tone="slate" />
              <Stat label={res.method === "B" ? "γ combinada" : "S²/n"} value={res.method === "B" ? f(Math.max(...res.axes.map(a=>a.total)), 2) : f(applicability!.demand, 2)} sub={res.method === "B" ? res.axes.map(a=>a.axis+" "+f(a.total)).join(" · ") : `< 22${guide?" · revisar desde "+guide.capacity:""}`} tone="slate" />
              <Stat label="Estabilidad" value={res.method==="A"?(res.checks.find(c=>c.id==="A-stab")?.ok?"Estable":"No cumple"):res.stab.stable ? "Estable" : f(res.stab.limit)} unit={res.method==="A" || res.stab.stable ? "" : "ksi"} sub={res.method === "B" ? `A = ${f(res.stab.A, 3)} · B = ${f(res.stab.B, 3)}` : `H = ${f(res.geom.H, 2)} ≤ ${f(Math.min(inp.L, inp.W) / 3, 2)} in`} tone="slate" />
              <Stat label="Anclaje" value={res.anchor.required ? "Requerido" : "No requerido"}
                sub={res.anchor.issues || (res.anchor.required ? res.anchor.nReq===null?"Falta diámetro":"Corte · mín. "+res.anchor.nReq+" Ø"+inp.anchorDia+" in" : "Según los datos de servicio")}
                tone={res.parts.anchor==="No cumple"?"red":res.anchor.pending?"amber":"slate"} />
            </div>

            <section className="rounded-lg border border-neutral-300 bg-white p-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-3">
                {[["Elastómero",res.parts.elastomer],["Placas de acero",res.parts.plates],["Anclaje · corte",res.parts.anchor]].map(([label,status])=>
                  <div key={label} className="flex flex-wrap justify-between gap-1 sm:flex-col">
                    <span className="font-semibold text-slate-600">{label}</span>
                    <strong className={status==="No cumple"?"text-red-800":status==="Requiere revisión"?"text-amber-900":"text-ink"}>{status}</strong>
                  </div>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-neutral-200 pt-3">
                <span>Controles principales · <strong>{res.primaryStatus}</strong></span>
                <span>Complementarios · <strong>{res.supplementalStatus}</strong></span>
              </div>
              <div className="mt-3 border-t border-neutral-200 pt-3 leading-relaxed">
                <strong>Fricción en servicio · {res.anchor.slipStatus}</strong>
                <p>N = {f(res.anchor.normal)} kip · μ = {res.anchor.mu} · Hs = {f(res.anchor.Hslip)} kip · μN = {f(res.anchor.slipLimit)} kip</p>
                <p>Restricción · {res.anchor.reason}</p>
                {res.anchor.required && <>
                  <p className="mt-2 font-semibold">Conexión completa · revisión externa</p>
                  <p>{connectionNote}</p>
                </>}
              </div>
              {!res.anchor.event && <p className="mt-1">Evento extremo sin evaluar.</p>}
              {res.restraint && <div className="mt-3 border-t border-neutral-200 pt-3 leading-relaxed">
                <strong>Restricción por giro · {res.restraint.required?"Requerida":"No requerida"}</strong>
                <p>Servicio combinado {f(res.restraint.combined,3)} · Permanente {f(res.restraint.permanent,3)} · Se requiere desde 1.000.</p>
              </div>}
              <p className="mt-3 break-words border-t border-neutral-200 pt-3 leading-relaxed text-slate-600">Edición · {editionOf(inp)}. {referenceNote}</p>
            </section>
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
                  <div>G mín. {f(res.G.min,4)} · máx. {f(res.G.max,4)} ksi</div>
                  <div>Shore A {inp.hardness} · G = {inp.G > 0 ? `${inp.G.toFixed(3)} ksi ± ${inp.Gtol} %` : `${res.G.min.toFixed(3)}–${res.G.max.toFixed(3)} ksi`}</div>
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
                Ordena por volumen las alternativas dentro de los límites del modelo, incluido el corte del acero cuando se requiere. Revisa la conexión completa y confirma las deformaciones con el fabricante.
              </p>
              <div className="grid gap-3 sm:grid-cols-4">
                <Toggle label="Método B" checked={dOpt.methods.includes("B")} onChange={(v) => setDOpt({ ...dOpt, methods: v ? Array.from(new Set([...dOpt.methods, "B" as const])) : dOpt.methods.filter((m) => m !== "B") })} />
                <Toggle label="Método A" checked={dOpt.methods.includes("A")} onChange={(v) => setDOpt({ ...dOpt, methods: v ? Array.from(new Set([...dOpt.methods, "A" as const])) : dOpt.methods.filter((m) => m !== "A") })} />
                <NumField label="D/C máximo" value={dOpt.maxUtil} onChange={(v) => setDOpt({ ...dOpt, maxUtil: Math.min(1, Math.max(0.3, v)) })} step="0.05" />
                <NumField label="Paso L, W" unit="in" value={dOpt.step} onChange={(v) => setDOpt({ ...dOpt, step: Math.max(0.25, v) })} step="0.25" />
              </div>
              <button onClick={runDesign} disabled={!dOpt.methods.length} className="mt-4 rounded-md bg-ink px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-lime hover:bg-ink-2 disabled:opacity-40">Dimensionar apoyo</button>
              {design && <span className="ml-3 font-mono text-xs text-neutral-500">{design.evaluated} combinaciones evaluadas · {design.candidates.length} alternativas</span>}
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
                        <div className="font-mono text-[10px] text-neutral-500">{st.clause}</div>
                      </div>
                      <dl className="min-w-0 grid gap-3">
                        {([[st.title==="Alcance del cálculo"?"Criterio":"Ecuación",st.eq],[st.title==="Alcance del cálculo"?"Referencia":"Sustitución",st.sub],["Resultado",st.res]] as const).map(([label,value])=><div key={label} className={label==="Resultado"?"rounded bg-bone-2 p-2":"px-2"}>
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
            <div className="font-medium leading-tight">{c.label} {c.estimated && <span className="ml-1 rounded bg-amber-100 px-1 font-mono text-[9px] text-amber-800">estimado</span>}</div>
            <div className="font-mono text-[10.5px] text-neutral-500">{c.clause} · {c.expr}</div>
            {c.note && <div className="text-[10.5px] text-neutral-500">{c.note}</div>}
          </td>
          <td data-label="Demanda" className="px-2 py-2 font-mono">{c.pending && !c.demand ? "Pendiente" : f(c.demand, c.unit==="rad"?5:3)} <span className="text-neutral-400">{c.unit}</span></td>
          <td data-label="Capacidad" className="px-2 py-2 font-mono">{c.unavailable?"—":f(c.capacity, c.unit==="rad"?5:3)} <span className="text-neutral-400">{c.unit}</span></td>
          <td data-label="D/C" className="check-ratio px-2 py-2">{c.unavailable || (c.pending && !c.demand)?"—":<><div className="font-mono text-[11px]">{f(c.dc, 2)}</div><DcBar dc={c.dc} /></>}</td>
          <td data-label="Estado" className="px-2 py-2">{checkStatus(c)==="Requiere revisión"?<span className="rounded bg-amber-100 px-1.5 py-1 font-bold text-amber-950">Revisar</span>:<Badge ok={c.ok} />}</td>
        </tr>
      ))}
    </>
  );
}
