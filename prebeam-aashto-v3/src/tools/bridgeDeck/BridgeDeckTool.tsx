import "./deck.css";
import { normalizeDeck, solveDeck } from "./engine";
import { DeckReview } from "./DeckReview";
import { downloadWorkbook } from "./workbook";
import { useState } from "react";
import { Activity, Layers, ClipboardList, Boxes, Calculator, FileSpreadsheet, Redo2, RotateCcw, Undo2 } from "lucide-react";
import { Kpi } from "../../components/Kpis";
import ToolFrame, { Pill } from "../../components/ToolFrame";
import { ActionButton, NumField, PanelGroup, SelectField, SectionTitle } from "../../components/ui";
import { useHistory } from "../../lib/history";
import BridgeDeckCharts from "./BridgeDeckCharts";
import { keyOf, readCell, sheets, type CellValue, type Edits, type Sheet, type Values } from "./model";

const groups = [
  { id: "losa", label: "Losa", sheets: [6, 7, 8, 9] },
  { id: "diafragma", label: "Diafragmas", sheets: [1, 2, 3] },
  { id: "barrera", label: "Barreras", sheets: [4] },
  { id: "baranda", label: "Barandas", sheets: [5] },
  { id: "auxiliar", label: "θ y β", sheets: [10] },
];
import { summary } from "./summary";
const format = new Intl.NumberFormat("es-HN", { maximumSignificantDigits: 9 });
const emptyEdits = (): Edits => ({});
function display(value: CellValue) {
  if (value === null) return "—";
  if (typeof value === "boolean") return value ? "Verdadero" : "Falso";
  return typeof value === "number" ? format.format(value) : value;
}

function SheetTable({ sheet, values }: { sheet: Sheet; values: Values }) {
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLocaleLowerCase("es");
  const cells = sheet.cells.filter((cell) => (cell.a + " " + cell.label + " " + cell.v).toLocaleLowerCase("es").includes(query));
  return <div className="card overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#111310] bg-[#191c16] px-4 py-3 text-white">
      <h3 className="text-xs font-extrabold uppercase tracking-[.05em]">{sheet.name}</h3>
      <input type="search" aria-label="Filtrar celdas" placeholder="Buscar por celda o concepto" value={filter} onChange={(e) => setFilter(e.target.value)}
        className="field-control bg-white px-3 py-1.5 text-xs text-[#111310]" />
    </div>
    <div className="scroll-thin max-h-[680px] overflow-auto">
      <table className="data-table font-mono text-left">
        <thead className="sticky top-0"><tr>{["Celda", "Concepto", "Valor", "Unidad", "Origen"].map((label) => <th className="px-3 py-2" key={label}>{label}</th>)}</tr></thead>
        <tbody>
          {cells.map((cell) => {
            const value = readCell(sheet.id, cell.a, values);
            return <tr key={cell.a} className="border-t border-slate-100">
              <td className="px-3 py-2 font-mono">{cell.a}</td>
              <td className="max-w-70 px-3 py-2">{cell.label === value ? "" : cell.label}</td>
              <td className="px-3 py-2 font-mono">{display(value)}</td>
              <td className="px-3 py-2">{cell.unit}</td>
              <td className="px-3 py-2">{cell.formula ? <details><summary className="cursor-pointer">Fórmula</summary><div className="w-60 whitespace-normal break-all py-2">{cell.formula}</div></details> : cell.edit ? "Entrada" : "Referencia"}</td>
            </tr>;
          })}
        </tbody>
      </table>
      {!cells.length && <p className="p-3 text-sm">Sin coincidencias.</p>}
    </div>
  </div>;
}

export default function BridgeDeckTool() {
  const history = useHistory(emptyEdits, { storageKey: "prebeam-bridge-deck-inputs-v1", revive: raw => normalizeDeck(raw as Edits) });
  const [sheetId, setSheetId] = useState(6);
  const [run, setRun] = useState<{ input: Edits; values: Values } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{input:Edits;message:string} | null>(null);
  const error = failure?.input === history.state ? failure.message : "";
  const group = groups.find((g) => g.sheets.includes(sheetId))!;
  const sheet = sheets.find((s) => s.id === sheetId)!;
  const edits = history.state;
  const current = run && run.input === edits ? run.values : null;
  const isExample = Object.keys(edits).length === 0;
  const canSee = !!current || isExample;
  const values: Values = current ?? {};
  const priority:Record<number,string[]> = {
    4:["E105","E114"], 5:["E165","E28","E291","E292"], 6:["C41","C45","E146"]
  };
  const first = priority[sheetId] ?? [];
  const fields = sheet.cells.filter(c=>c.edit && !(sheetId===7 && c.a==="F117"));
  const range=(start:number,end:number)=>Array.from({length:end-start+1},(_,n)=>"E"+(n+start));
  const panels:{title:string;hint:string;addresses:string[]}[]=[];
  const wall=sheetId===4;
  if(first.length)panels.push({
    title:sheetId===6?"Luz de distribución":"Impacto transversal",addresses:first,
    hint:sheetId===6?"Con 0 se usa provisionalmente la luz libre.":wall?"Usa Mb = 0 si no hay viga superior. Verifica las fuerzas del nivel seleccionado.":"Usa Mp conjunto y Pp de un poste a la altura de carga. Con 0 quedan pendientes."
  });
  if(wall || sheetId===5){
    const offset=wall?0:70;
    panels.push({
      title:wall?"Dovelas y transferencia":"Base y anclajes del poste",
      addresses:wall?["E288","E291","E90","E91","E264","E265","E270","E271"]:range(334,341),
      hint:wall?"Ingresa la proyección medida y la cola recta por separado. Los anchos reparten la fuerza longitudinal FL. Con 0 se espera el detalle.":"Reacciones por poste sin factorar según el reparto de FL y Fv. Usa resistencias de diseño en la dirección resultante. El cero deja la comprobación pendiente."
    },{
      title:"Acciones del voladizo",addresses:range(245+offset,251+offset),
      hint:"Magnitudes desfavorables por pie, sin factorar. DC y LL en cero dejan casos pendientes. DW y el acero inferior pueden ser cero. Verifica el armado en Losa M(−) Voladizo."
    },{
      title:"Factores de cálculo",addresses:[...range(235+offset,243+offset),...(wall?["E137","E138","E158","E161","E162","E266","E267","E268","E269"]:[])],
      hint:"Valores de referencia de esta hoja. Confirma cada factor antes de usar los resultados."
    });
  }
  const other=fields.filter(c=>!panels.some(p=>p.addresses.includes(c.a)));
  panels.push({title:"Entradas editables",addresses:other.map(c=>c.a),hint:"Las celdas indican la ubicación en Excel. Actualiza las acciones externas si cambia el modelo."});
  const spacing = Number(edits["7:F117"] ?? 0);
  const spacingValue = (address: string) => Number(edits[keyOf(7,address)] ?? readCell(7,address,values));
  const providedArea = spacing > 0 ? spacingValue("C118") * spacingValue("F118") : null;

  const selectSheet = (id: number) => setSheetId(id);

  function recalculate(){
    setFailure(null);
    try { setRun({input:edits,values:solveDeck(edits)}); }
    catch(e){ setRun(null);setFailure({input:edits,message:(e as Error).message}); }
  }

  async function exportCase(){
    setBusy(true);
    setFailure(null);
    try { await downloadWorkbook(current ?? solveDeck(edits)); }
    catch(e){setFailure({input:edits,message:(e as Error).message})}
    finally {setBusy(false)}
  }

  return <ToolFrame navClassName="deck-nav" calculation={edits} badges={<><Pill>{group.label}</Pill><Pill>{sheet.name}</Pill></>} nav={[{ id: "deck-summary", label: "Resumen" }, { id: "deck-charts", label: "Gráficas" }, { id: "deck-memory", label: "Memoria" }]}
    actions={<>
      <ActionButton onClick={history.undo} disabled={!history.canUndo} aria-label="Deshacer"><Undo2 size={16} /></ActionButton>
      <ActionButton onClick={history.redo} disabled={!history.canRedo} aria-label="Rehacer"><Redo2 size={16} /></ActionButton>
      <ActionButton aria-label="Cargar ejemplo" disabled={isExample} onClick={() => history.replace({})}><RotateCcw size={14} /><span className="hidden sm:inline">Ejemplo</span></ActionButton>
      <ActionButton variant="primary" onClick={recalculate} disabled={busy}><Calculator size={16} />Calcular</ActionButton>
      <ActionButton variant="dark" disabled={!canSee || busy} onClick={exportCase}>
        <FileSpreadsheet size={16} /> Excel
      </ActionButton>
    </>}
    aside={<div className="card overflow-hidden border-[#111310]">
      <div className="flex items-center gap-2 border-b border-[#111310] bg-[#191c16] px-4 py-4 text-white">
        <ClipboardList className="h-4 w-4 text-[#c7f36b]" />
        <h2 className="text-xs font-extrabold uppercase tracking-[.08em]">Modelo y datos</h2>
      </div>
      <PanelGroup title="Modelo" icon={<Boxes size={14} />} tone="slate">
        <SelectField label="Elemento" value={group.id} options={groups.map(g => ({value:g.id, label:g.label}))}
          onChange={id => selectSheet(groups.find(g => g.id === id)!.sheets[0])} />
        <SelectField label="Hoja de cálculo" value={String(sheetId)}
          options={group.sheets.map(id => ({value:String(id), label:sheets[id - 1].name}))}
          onChange={id => selectSheet(Number(id))} />
      </PanelGroup>
      {sheetId === 7 && <PanelGroup title="Refuerzo transversal" icon={<Layers size={14} />}>
        <NumField label="Separación S provista" hint="F117" unit="plg" value={spacing}
          onChange={value => { if (Number.isFinite(value) && value >= 0) history.set({ "7:F117": value }); }} />
        <dl className="space-y-2 rounded-lg border border-[#d3d7c9] bg-[#f5f6ef] p-3 text-xs">
          <div className="flex justify-between"><dt>Separación en cm</dt><dd>{format.format(spacing * 2.54)} cm</dd></div>
          <div className="flex justify-between"><dt>Av por separación</dt><dd>{providedArea === null ? "Pendiente" : format.format(providedArea) + " plg²"}</dd></div>
          {([["S, Av y resistencia", "F120"], ["Verificación del mínimo", "F124"]] as const).map(([label, address]) =>
            <div key={address} className="flex justify-between gap-2"><dt>{label}</dt>
              <dd>{spacing <= 0 ? "Pendiente" : canSee ? display(readCell(7,address,values)) : "Pulsa Calcular"}</dd></div>)}
        </dl>
      </PanelGroup>}
      {panels.map(({title,addresses,hint})=>{
        const inputs=addresses.flatMap(a=>fields.filter(c=>c.a===a));
        return <PanelGroup key={title} title={title} icon={<Layers size={14} />}>
      <p className="text-xs leading-relaxed text-slate-600">{hint}</p>
      {inputs.map((cell) => {
        const key = keyOf(sheet.id, cell.a);
        const value = edits[key] ?? cell.v;
        if (typeof cell.v === "string") return <label key={key} className="block text-xs">
          <span className="field-label">{cell.label || cell.a}</span>
          <select value={String(value)} className="field-control w-full p-2" onChange={(e) => history.set({ [key]: e.target.value })}>
            {[1,2,3,4,5,6].map((n) => <option key={n}>TL-{n}</option>)}
          </select>
        </label>;
        return <NumField key={key} label={cell.label || cell.a} hint={" · "+cell.a} unit={cell.unit}
          value={Number(value)} onChange={(v) => { if (Number.isFinite(v)) history.set({ [key]: v }); }} />;
      })}
      {!sheet.cells.some((cell) => cell.edit) && <p className="text-xs text-slate-600">Hoja de consulta.</p>}
      </PanelGroup>;
      })}
    </div>}>
    <section id="deck-summary" className="section-block scroll-mt-36">
      <SectionTitle eyebrow="01 · Resumen" title="Resultados generales" />
      {canSee && <div className="deck-kpis mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {summary[group.id].map(([label, id, address, unit]) => {
          const value=readCell(id,address,values);
          return <Kpi key={label} icon={<Activity size={16} />} label={label}
            value={typeof value==="number"?String(Number(value.toFixed(3))):display(value)}
            unit={typeof value==="number" ? unit : ""} sub={sheets[id - 1].name + " · " + address} />;
        })}
      </div>}
      {canSee && <DeckReview group={group.id} values={values} />}
      <div className="card p-4 text-xs leading-relaxed text-slate-600" aria-live="polite">
      {error ? <p role="alert" className="text-red-800">{error}</p> :
        <p>{busy ? "Preparando el archivo Excel." : current ? "Resultados del caso calculado." :
          isExample ? "Vista del caso de referencia." : "Hay cambios pendientes. Pulsa Calcular para actualizar la memoria y las gráficas."}</p>}
      <p className="mt-2 text-xs text-slate-600">Los resultados requieren revisión del ingeniero responsable.</p>
    </div>
    </section>
    <section id="deck-charts" className="section-block print-break scroll-mt-36">
      <SectionTitle eyebrow="02 · Gráficas" title={"Diagramas de " + group.label.toLowerCase()} />
      {canSee && <BridgeDeckCharts group={group.id} values={values} />}
    </section>
    <section id="deck-memory" className="section-block print-break scroll-mt-36">
      <SectionTitle eyebrow="03 · Memoria" title="Memoria de cálculo" />
      {canSee && <SheetTable key={sheetId} sheet={sheet} values={values} />}
    </section>
  </ToolFrame>;
}