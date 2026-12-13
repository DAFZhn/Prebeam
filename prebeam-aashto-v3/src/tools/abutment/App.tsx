import { useMemo } from "react";
import { analyze, DEFAULT_INPUT, isResult, type AbutmentInput, type AbutmentResult } from "./engine/abutment";
import { Badge, Kpi, fmt } from "./components/ui";
import { Charts } from "./components/Charts";
import { InputScreen } from "./screens/InputScreen";
import { DesignScreen, GeometryScreen, LoadsScreen, StabilityScreen } from "./screens/ResultScreens";
import { MemoryScreen } from "./screens/MemoryScreen";
import ToolFrame,{Pill} from "../../components/ToolFrame";
import ToolActions from "../../components/ToolActions";
import { reviveInto,useHistory } from "../../lib/history";
import { exportAbutment } from "./exportXlsx";

const KEY = "estribo-prebeam-v1";
const TABS = [
  { id: "resumen", label: "Resumen" },
  { id: "geometria", label: "Geometría" },
  { id: "cargas", label: "Cargas" },
  { id: "estabilidad", label: "Estabilidad" },
  { id: "diseno", label: "Diseño" },
  { id: "graficas", label: "Gráficas" },
  { id: "memoria", label: "Memoria" },
];
const SUMMARY_NAV = TABS.slice(0, 1);


function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

function toCsv(i: AbutmentInput, r: AbutmentResult) {
  const rows: (string | number)[][] = [["Proyecto", i.projectName], [], ["Combinación", "Verificación", "Demanda", "Capacidad", "Razón", "Estado"]];
  r.combos.forEach((c) => {
    rows.push([c.def.name, "Excentricidad e (m)", c.e.toFixed(3), c.eLim.toFixed(3), (Math.abs(c.e) / c.eLim).toFixed(3), c.eOk ? "Cumple" : "No cumple"]);
    rows.push([c.def.name, "Deslizamiento (kN/m)", c.H.toFixed(2), c.slideCap.toFixed(2), c.slideRatio.toFixed(3), c.slideOk ? "Cumple" : "No cumple"]);
    rows.push([c.def.name, "Capacidad portante (kPa)", (c.def.kind === "service" ? c.qmax : c.qeq).toFixed(2), c.qLimit.toFixed(2), c.bearingRatio.toFixed(3), c.bearingOk ? "Cumple" : "No cumple"]);
  });
  rows.push([], ["Sección", "Mu (kN·m/m)", "Vu (kN/m)", "As req (mm2/m)", "Armado", "As prov (mm2/m)", "phiMn", "phiVc"]);
  [r.stem, r.heel, ...(i.Lt>0?[r.toe]:[])].forEach((s) => rows.push([s.label, Math.abs(s.Mu).toFixed(2), Math.abs(s.Vu).toFixed(2), s.AsReq.toFixed(0), `Ø${s.db}@${(s.s / 1000).toFixed(3)}`, s.AsProv.toFixed(0), s.phiMn.toFixed(2), s.phiVc.toFixed(2)]));
  return rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
}

export default function App() {
  const history=useHistory(()=>DEFAULT_INPUT,{storageKey:KEY,revive:raw=>reviveInto(raw,DEFAULT_INPUT)});
  const {state:input,set}=history;
  const raw = useMemo(() => analyze(input), [input]);
  const result = isResult(raw) ? raw : null;

  const gov = result ? result.combos : [];
  const eOk = gov.every((c) => c.eOk);
  const sOk = gov.every((c) => c.slideOk);
  const bOk = gov.every((c) => c.bearingOk);
  const mOk = result ? [result.stem, result.heel, ...(input.Lt > 0 ? [result.toe] : [])].every((s) => s.flexOk && s.shearOk && s.crackOk) : false;

  return (
    <ToolFrame calculation={history.state} nav={result ? TABS : SUMMARY_NAV}
      aside={<InputScreen input={input} set={set} />}
      actions={<ToolActions history={history} onExample={()=>history.replace({...DEFAULT_INPUT})}
          onReset={()=>history.replace(Object.fromEntries(Object.entries(DEFAULT_INPUT).map(([k,v])=>[k,typeof v==="number"?0:typeof v==="boolean"?false:k==="method"?v:""])) as unknown as AbutmentInput)}
          onExcel={()=>result && exportAbutment(input,result)} onCsv={()=>result && download("estribo-resultados.csv",toCsv(input,result),"text/csv;charset=utf-8")} exportDisabled={!result}/>}
      badges={<><Pill>AASHTO LRFD</Pill><Pill>Estribo en voladizo</Pill><Pill>{input.method}</Pill><Pill>Sistema internacional</Pill></>}>
      <section id="resumen" className="scroll-mt-32 space-y-5 print:hidden">
        <h2 className="text-2xl font-bold">Resumen del estribo</h2>
        {!result && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800">
            <b>Datos pendientes o inconsistentes:</b>
            <ul className="mt-2 list-disc pl-5">{(raw.errors ?? []).map((e) => <li key={e}>{e}</li>)}</ul>
          </div>
        )}

        {result && (
          <div className="no-print grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
            <Kpi label="Volcamiento / e" value={eOk ? "Cumple" : "No cumple"} ok={eOk} />
            <Kpi label="Deslizamiento" value={sOk ? "Cumple" : "No cumple"} ok={sOk} />
            <Kpi label="Capacidad portante" value={bOk ? "Cumple" : "No cumple"} ok={bOk} />
            <Kpi label="Diseño estructural" value={mOk ? "Cumple" : "Revisar"} ok={mOk} />
            <Kpi label="Vástago base" value={`Ø${result.stem.db}@${fmt(result.stem.s / 1000, 3)}`} unit="m" sub={`As = ${fmt(result.stem.AsProv, 0)} mm²/m`} />
          </div>
        )}
        {result && result.warnings.length > 0 && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <Badge ok="info">Avisos</Badge>
            <ul className="mt-1 list-disc pl-5">{result.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          </div>
        )}

      </section>
      {result && <>
        <section id="geometria" className="scroll-mt-32 print:hidden"><GeometryScreen input={input} result={result} /></section>
        <section id="cargas" className="scroll-mt-32 print:hidden"><LoadsScreen input={input} result={result} /></section>
        <section id="estabilidad" className="scroll-mt-32 print:hidden"><StabilityScreen input={input} result={result} /></section>
        <section id="diseno" className="scroll-mt-32 print:hidden"><DesignScreen input={input} result={result} /></section>
        <section id="graficas" className="scroll-mt-32 print:hidden"><Charts input={input} result={result} /></section>
        <section id="memoria" className="scroll-mt-32"><MemoryScreen input={input} result={result} /></section>
      </>}
    </ToolFrame>
  );
}
