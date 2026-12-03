import { useState } from "react";
import { Activity, Layers, ClipboardList, Boxes, Calculator, FileSpreadsheet, Redo2, RotateCcw, Undo2 } from "lucide-react";
import { Kpi } from "../../components/Kpis";
import ToolFrame, { Pill } from "../../components/ToolFrame";
import { ActionButton, NumField, PanelGroup, SelectField, SectionTitle } from "../../components/ui";
import { useHistory } from "../../lib/history";
import BridgeDeckCharts from "./BridgeDeckCharts";
import { calculateDeck, downloadWorkbook, keyOf, readCell, sheets, type CellValue, type DeckResult, type Edits, type Sheet, type Values } from "./model";

const groups = [
  { id: "losa", label: "Losa", sheets: [6, 7, 8, 9] },
  { id: "diafragma", label: "Diafragmas", sheets: [1, 2, 3] },
  { id: "barrera", label: "Barreras", sheets: [4] },
  { id: "baranda", label: "Barandas", sheets: [5] },
  { id: "auxiliar", label: "θ y β", sheets: [10] },
];
const summary: Record<string, [string, number, string, string][]> = {
  losa: [["Mu voladizo",7,"C6","kip·ft"], ["Mu apoyo",8,"C6","kip·ft"], ["Mu claro",9,"C6","kip·ft"]],
  diafragma: [["Momento negativo · magnitud",1,"C82","kip·ft"], ["Momento positivo",1,"C83","kip·ft"], ["Cortante último",2,"F63","kip"]],
  barrera: [["Carga transversal Ft",4,"E121","kip"], ["Resistencia Rw",4,"E120","kip"], ["Longitud crítica",4,"E116","ft"]],
  baranda: [["Carga transversal Ft",5,"E191","kip"], ["Resistencia Rw",5,"E190","kip"], ["Longitud crítica",5,"E186","ft"]],
  auxiliar: [["θ · viga interna",10,"N32","°"], ["β · viga interna",10,"O32",""]],
};
const format = new Intl.NumberFormat("es-HN", { maximumSignificantDigits: 9 });
const emptyEdits = (): Edits => ({});
const exampleErrors = sheets.flatMap((sheet) =>
  sheet.cells.filter((cell) => cell.e).map((cell) => sheet.name + " · " + cell.a + " · " + cell.v),
);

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
              <td className="px-3 py-2">{cell.f ? "Fórmula" : cell.edit ? "Entrada" : "Referencia"}</td>
            </tr>;
          })}
        </tbody>
      </table>
      {!cells.length && <p className="p-3 text-sm">Sin coincidencias.</p>}
    </div>
  </div>;
}

export default function BridgeDeckTool() {
  const history = useHistory(emptyEdits, { storageKey: "prebeam-bridge-deck-inputs-v1" });
  const [sheetId, setSheetId] = useState(6);
  const [run, setRun] = useState<{ input: Edits; result: DeckResult } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const group = groups.find((g) => g.sheets.includes(sheetId))!;
  const sheet = sheets.find((s) => s.id === sheetId)!;
  const edits = history.state;
  const current = run && run.input === edits ? run.result : null;
  const isExample = Object.keys(edits).length === 0;
  const canSee = !!current || isExample;
  const values: Values = current ? { ...current.values, ...edits } : {};
  const spacing = Number(edits["7:F117"] ?? 0);
  const spacingValue = (address: string) => Number(edits[keyOf(7,address)] ?? readCell(7,address,values));
  const providedArea = spacing > 0 ? spacingValue("C118") * spacingValue("F118") * 12 / spacing : null;
  const errors = current?.errors ?? (canSee ? exampleErrors : []);
  const selectSheet = (id: number) => setSheetId(id);

  async function recalculate() {
    setBusy(true);
    setError("");
    try {
      setRun({ input: edits, result: await calculateDeck(edits) });
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo calcular el caso.");
    } finally {
      setBusy(false);
    }
  }

  return <ToolFrame badges={<><Pill>{group.label}</Pill><Pill>{sheet.name}</Pill></>} nav={[{ id: "deck-summary", label: "Resumen" }, { id: "deck-charts", label: "Gráficas" }, { id: "deck-memory", label: "Memoria" }]}
    actions={<>
      <ActionButton onClick={history.undo} disabled={!history.canUndo} aria-label="Deshacer"><Undo2 size={16} /></ActionButton>
      <ActionButton onClick={history.redo} disabled={!history.canRedo} aria-label="Rehacer"><Redo2 size={16} /></ActionButton>
      <ActionButton disabled={isExample} onClick={() => history.replace({})}><RotateCcw size={14} /> Ejemplo</ActionButton>
      <ActionButton variant="primary" onClick={recalculate} disabled={busy}><Calculator size={16} />{busy ? "Calculando…" : "Calcular"}</ActionButton>
      <ActionButton variant="dark" disabled={!current || busy} onClick={() => { if (current) downloadWorkbook(current.workbook); }}>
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
          <div className="flex justify-between"><dt>Av provisto</dt><dd>{providedArea === null ? "Pendiente" : format.format(providedArea) + " plg²"}</dd></div>
          {([["Av provisto > requerido", "F120"], ["Verificación del mínimo", "F124"]] as const).map(([label, address]) =>
            <div key={address} className="flex justify-between gap-2"><dt>{label}</dt>
              <dd>{spacing <= 0 ? "Pendiente" : current ? display(readCell(7,address,values)) : "Pulsa Calcular"}</dd></div>)}
        </dl>
      </PanelGroup>}
      <PanelGroup title="Entradas editables" icon={<Layers size={14} />}>
      <p className="text-xs text-slate-600">Las celdas identifican la ubicación en el Excel. Los momentos y cortantes ingresados como valores de origen deben actualizarse si cambia su hipótesis.</p>
      {sheet.cells.filter((cell) => cell.edit && !(sheetId === 7 && cell.a === "F117")).map((cell) => {
        const key = keyOf(sheet.id, cell.a);
        const value = edits[key] ?? cell.v;
        if (typeof cell.v === "string") return <label key={key} className="block text-xs">
          <span className="field-label">{cell.label || cell.a}</span>
          <select value={String(value)} className="field-control w-full p-2" onChange={(e) => history.set({ [key]: e.target.value })}>
            {[1,2,3,4,5,6].map((n) => <option key={n}>TL-{n}</option>)}
          </select>
        </label>;
        return <NumField key={key} label={cell.label || cell.a} hint={cell.a} unit={cell.unit}
          value={Number(value)} onChange={(v) => { if (Number.isFinite(v)) history.set({ [key]: v }); }} />;
      })}
      {!sheet.cells.some((cell) => cell.edit) && <p className="text-xs text-slate-600">Hoja de consulta.</p>}
      </PanelGroup>
    </div>}>
    <section id="deck-summary" className="section-block scroll-mt-36">
      <SectionTitle eyebrow="01 · Resumen" title="Resultados generales" />
      {canSee && <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-3">
        {summary[group.id].map(([label, id, address, unit]) =>
          <Kpi key={label} icon={<Activity size={16} />} label={label} value={display(readCell(id, address, values))}
            unit={unit} sub={sheets[id - 1].name + " · " + address} />)}
      </div>}
      <div className="card p-4 text-xs leading-relaxed text-slate-600" aria-live="polite">
      {error ? <p role="alert" className="text-red-800">{error}</p> :
        <p>{busy ? "Excel está recalculando el libro." : current ? "Resultados del caso calculado." :
          isExample ? "Vista del caso de referencia. Pulsa Calcular para preparar su archivo Excel." : "Hay cambios pendientes. Pulsa Calcular para actualizar las gráficas y el Excel."}</p>}
      {errors.length > 0 && <details className="mt-2 rounded-lg border border-[#e7d185] bg-[#fff6d9] px-3 py-2.5 text-[11px] text-[#765b08]">
        <summary>{errors.length} celdas con errores de Excel</summary>
        <ul className="ml-5 list-disc text-xs">{errors.map((item) => <li key={item}>{item}</li>)}</ul>
      </details>}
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