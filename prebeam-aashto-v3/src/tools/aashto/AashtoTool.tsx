import { useMemo } from "react";
import { Activity, AlertTriangle, ArrowDownToLine, BookOpenCheck, Cable, GitBranch, Info, Ruler, ScrollText, ShieldAlert, ShieldCheck, Sigma, Truck } from "lucide-react";
import ToolFrame, { Pill } from "../../components/ToolFrame";
import { Badge, SectionTitle } from "../../components/ui";
import InputIssues from "../../components/InputIssues";
import ToolActions from "../../components/ToolActions";
import { Kpi } from "../../components/Kpis";
import { useToast } from "../../components/Toast";
import { STIRRUP_BARS } from "../../lib/calc";
import { reviveInto, sameData, useHistory } from "../../lib/history";
import AashtoInputPanel from "./AashtoInputPanel";
import { BeamElevation, CrossSection, TruckDiagram } from "./AashtoSchematic";
import AashtoCharts from "./AashtoCharts";
import AashtoMemoria from "./AashtoMemoria";
import { GirderSectionChart } from "./AashtoGirder";
import { CamberCard, EndsCard, ExtraSummary, FatigueCard, InterfaceCard, LossesCard, PedestrianCard, QuantitiesCard, StrandsCard, StressDiagrams } from "./AashtoExtras";
import { computeExtras } from "./extras";
import { ActionsTable, DistributionTable, FlexTable, PropertiesCard, ShearTable, StressTable, ZonesTable } from "./AashtoTables";
import { blankAashto, calculateAashto, DEFAULT_AASHTO, SECTIONS, CUSTOM_SECTION, type AashtoInputs, type AashtoResult } from "./engine";
import { exportAashtoCsv } from "./export";
import { exportAashtoXlsx } from "./exportXlsx";
import { f2, kindName } from "./format";

const STORAGE_KEY = "prebeam-aashto-v1";
const STRAND_KEYS = ["none", "3/8", "7/16", "1/2", "1/2s", "0.6"];
/** Valida lo guardado en el navegador: lo que no tenga el formato esperado vuelve al valor por defecto */
const revive = (raw: unknown): AashtoInputs | null => {
  const m = reviveInto(raw, DEFAULT_AASHTO);
  if (!m) return null;
  return {
    ...m,
    girder: m.girder === "int" || m.girder === "ext" ? m.girder : "auto",
    section: m.section in SECTIONS || m.section === CUSTOM_SECTION ? m.section : CUSTOM_SECTION,
    tensionRule: m.tensionRule === "severe" || m.tensionRule === "none" ? m.tensionRule : "019",
    releaseRule: m.releaseRule === "plain" ? "plain" : "bonded",
    sType: STRAND_KEYS.includes(m.sType) ? m.sType : "none",
    hType: STRAND_KEYS.includes(m.hType) ? m.hType : "none",
    stirrupBar: m.stirrupBar in STIRRUP_BARS ? m.stirrupBar : DEFAULT_AASHTO.stirrupBar,
    barRanges: (Array.isArray(m.barRanges) ? m.barRanges : [])
      .filter((r) => r && typeof r.from === "number" && isFinite(r.from) && typeof r.bar === "string" && r.bar in STIRRUP_BARS)
      .map((r) => ({ from: r.from, bar: r.bar })),
  };
};

const NAV = [{ id: "resumen", label: "Resumen" }, { id: "modelo", label: "Modelo y factores" }, { id: "solicitaciones", label: "Solicitaciones" }, { id: "flexion", label: "Flexión y esfuerzos" },
  { id: "cortante", label: "Cortante" }, { id: "armado", label: "Armado" }, { id: "graficas", label: "Gráficas" }, { id: "perdidas", label: "Pérdidas y deflexiones" }, { id: "complementos", label: "Complementarias" }, { id: "memoria", label: "Memoria" }, { id: "notas", label: "Alcance" }];

export default function AashtoTool() {
  const history = useHistory<AashtoInputs>(() => ({ ...DEFAULT_AASHTO }), { storageKey: STORAGE_KEY, revive });
  const { state: inp, set } = history;
  const toast = useToast();
  const out = useMemo(() => calculateAashto(inp), [inp]);
  const res: AashtoResult | null = out.ok ? out : null;
  const isBlank = sameData(inp, blankAashto(inp.author));
  const undoAction = { label: "Deshacer", onClick: history.undo };
  const loadExample = () => { history.replace({ ...DEFAULT_AASHTO }); toast.show("Ejemplo cargado.", { action: undoAction }); };
  const reset = () => { history.replace(blankAashto(inp.author)); toast.show("Todos los datos están en 0. Puedes empezar de nuevo.", { action: undoAction }); };
  const toExcel = () => {
    if (!res) return;
    try { toast.show(`Excel exportado: ${exportAashtoXlsx(inp, res)}`); } catch { toast.show("No se pudo generar el archivo de Excel."); }
  };
  const actions = <ToolActions history={history} onExample={loadExample} onReset={reset} onExcel={toExcel} onCsv={() => res && exportAashtoCsv(res)} exportDisabled={!res} />;
  const printHeader = <div className="hidden print:mb-4 print:block print:border-b print:border-black print:pb-3">
    <div className="text-xl font-black">PREBEAM · VIGA DE PUENTE · AASHTO LRFD</div>
    <div className="mt-2 grid grid-cols-3 gap-4 text-xs"><span><b>Proyecto:</b> {inp.project}</span><span><b>Elemento:</b> {inp.element}</span><span><b>Calculó:</b> {inp.author || "—"}</span></div>
    <div className="mt-1 text-[10px]">AASHTO LRFD · HL-93 · L = {f2(inp.L, 1)} ft · {inp.nb} vigas @ {f2(inp.S, 2)} ft · {res ? `viga ${kindName(res.kind)}` : ""} · Unidades kip, ft, in, ksi · Resultados para revisión del ingeniero responsable.</div></div>;

  const rMid = res?.dense[res.dense.length - 1];
  const rCrit = res ? res.dense.find((r) => r.isCritical) ?? res.dense[0] : null;
  const maxStress = res ? Math.max(...res.dense.map((r) => r.stress.dc)) : 0;
  const ex = useMemo(() => (res ? computeExtras(res) : null), [res]);
  const g = res ? (res.kind === "int" ? res.df.int : res.df.ext) : null;

  return <><ToolFrame calculation={history.state} nav={NAV} actions={actions} printHeader={printHeader}
    badges={<><Pill>AASHTO LRFD</Pill><Pill>HL-93</Pill><Pill>Viga simplemente apoyada</Pill><Pill>Pretensado + losa compuesta</Pill>{res && <Pill>Viga {kindName(res.kind)}{res.auto ? " (gobernante)" : ""}</Pill>}<Pill>Sistema inglés</Pill></>}
    aside={<AashtoInputPanel inp={inp} set={set} res={res} />}>
    {!out.ok && <InputIssues errors={out.errors} blank={isBlank} onExample={loadExample} />}
    {res && rMid && rCrit && g && ex && <>
      <section id="resumen" className="section-block scroll-mt-36"><SectionTitle eyebrow="01 · Resumen" title="Resultados generales" desc="Demandas, capacidades y estado global de las verificaciones de Resistencia I, Servicio I/III y Fatiga I." />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 2xl:grid-cols-8">
          <Kpi icon={<Sigma className="h-4 w-4" />} label="Mu máx · Res. I" value={f2(res.MuMax, 0)} unit="kip·ft" sub={`φMn = ${f2(res.flex.phiMnMid, 0)} · D/C ${f2(rMid.dcM)}`} tone="blue" />
          <Kpi icon={<ArrowDownToLine className="h-4 w-4" />} label="Reacción última Ru" value={f2(res.Ru)} unit="kip" sub={`${inp.gDC}·DC + ${inp.gDW}·DW + ${inp.gLL}·LL`} tone="red" />
          <Kpi icon={<Activity className="h-4 w-4" />} label="Vu en dv" value={f2(res.VuCrit)} unit="kip" sub={`φVn = ${f2(rCrit.shear.phiVn)} · x = ${f2(res.xCrit)} ft`} tone="amber" />
          <Kpi icon={<GitBranch className="h-4 w-4" />} label="g momento / cortante" value={`${f2(g.mGov, 3)} / ${f2(g.vGov, 3)}`} unit="" sub={`viga ${kindName(res.kind)} · ${res.df.nLanes} carril(es)`} tone="violet" />
          <Kpi icon={<Cable className="h-4 w-4" />} label="Aps · fps" value={f2(res.mat.Aps, 2)} unit="in²" sub={`fps = ${f2(res.flex.fpsMid, 1)} ksi · fpe = ${f2(res.mat.fpe, 1)}`} tone="slate" />
          <Kpi icon={<Truck className="h-4 w-4" />} label="Esfuerzos máx. D/C" value={f2(maxStress)} unit="" sub={`${res.failStress ? res.failStress + " sección(es) fallan" : "transferencia y servicio"}`} tone={maxStress > 1 ? "red" : "green"} />
          <Kpi icon={<Ruler className="h-4 w-4" />} label="Flecha carga viva" value={f2(res.defl.delta, 2)} unit="in" sub={isFinite(res.defl.limit) ? `límite L/${inp.deflLimit} = ${f2(res.defl.limit, 2)} in` : "sin límite"} tone="amber" />
          <Kpi icon={res.allOk ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />} label="Estado del diseño" value={res.allOk ? "CUMPLE" : "NO CUMPLE"} unit=""
            sub={res.allOk ? `${res.stirrupsTotal} estribos en la viga` : `flex. ${res.failFlex + res.failMin} · cort. ${res.failShear} · long. ${res.failLong} · esf. ${res.failStress}`} tone={res.allOk ? "green" : "red"} />
        </div>
        {res.warnings.length > 0 && <div className="mt-3 space-y-2">{res.warnings.map((w) => <p key={w} className="flex gap-2 rounded-lg border border-[#e7d185] bg-[#fff6d9] px-3 py-2.5 text-[11px] leading-relaxed text-[#765b08]"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{w}</p>)}</div>}
      </section>

      <section id="modelo" className="section-block print-break scroll-mt-36"><SectionTitle eyebrow="02 · Modelo estructural" title="Sección del puente, propiedades y factores de distribución" desc="Geometría transversal, propiedades de la sección compuesta transformada y factores de distribución de carga viva de AASHTO LRFD §4.6.2.2." />
        <div className="space-y-4"><CrossSection inp={inp} res={res} /><GirderSectionChart inp={inp} res={res} ex={ex} set={set} /><PropertiesCard res={res} /><DistributionTable res={res} /></div></section>

      <section id="solicitaciones" className="section-block print-break scroll-mt-36"><SectionTitle eyebrow="03 · Solicitaciones" title="Carga viva HL-93 y efectos por viga" desc="Envolventes de momento y cortante con el camión, el tándem y el carril de diseño, incremento dinámico y presencia múltiple." />
        <div className="space-y-4"><TruckDiagram inp={inp} res={res} /><ActionsTable res={res} /></div></section>

      <section id="flexion" className="section-block print-break scroll-mt-36"><SectionTitle eyebrow="04 · Flexión y esfuerzos" title="Resistencia, refuerzo mínimo y esfuerzos admisibles" desc="φMn con longitud de desarrollo del torón, Mcr y refuerzo mínimo, y esfuerzos en transferencia, Servicio I, Servicio III y Fatiga I." />
        <div className="space-y-4"><FlexTable res={res} /><StressTable res={res} /></div></section>

      <section id="cortante" className="section-block print-break scroll-mt-36"><SectionTitle eyebrow="05 · Cortante" title="Método general (MCFT simplificado)" desc="Vu, Mu concurrente, εs, θ, β, Vc, Vs, separación de estribos y verificación del refuerzo longitudinal en cada sección." />
        <ShearTable res={res} /></section>

      <section id="armado" className="section-block print-break scroll-mt-36"><SectionTitle eyebrow="06 · Armado" title="Torones y distribución de estribos" desc="Perfil de pretensado recto y harpeado, zonas de separación constante, cantidad de estribos y deflexión por carga viva." />
        <div className="space-y-4"><BeamElevation inp={inp} res={res} /><ZonesTable res={res} />
          <div className="card grid grid-cols-2 sm:grid-cols-5">{[["Factor de deflexión", f2(res.defl.df, 3), "m·NL/Nb"], ["Camión (1+IM)", f2(res.defl.truck, 3), "in"], ["25 % camión + carril", f2(res.defl.lane, 3), "in"], ["Deflexión máx.", f2(res.defl.delta, 3), "in"], ["Límite", isFinite(res.defl.limit) ? f2(res.defl.limit, 3) : "—", "in"]].map(([l, v, u]) =>
            <div key={l} className="border-b border-r border-[#e3e6db] p-3"><div className="text-[8px] font-bold uppercase tracking-wide text-slate-400">{l}</div><div className="mt-2 font-mono text-sm font-semibold">{v}<span className="ml-1 text-[8px] font-normal text-slate-400">{u}</span></div></div>)}</div></div></section>

      <section id="graficas" className="section-block print-break scroll-mt-36"><SectionTitle eyebrow="07 · Gráficas" title="Diagramas de momento, cortante, esfuerzos y separación" /><AashtoCharts res={res} /></section>

      <section id="perdidas" className="section-block print-break scroll-mt-36"><SectionTitle eyebrow="08 · Pérdidas y deflexiones" title="Pérdidas de presfuerzo, torones requeridos y contraflecha" desc="Operaciones de la hoja de Excel: pérdidas por componentes (ES, SH, CRc, CRs), número de torones por Servicio III, contraflecha, deflexiones a largo plazo y esfuerzos a mitad de luz." />
        <div className="space-y-4"><LossesCard inp={inp} ex={ex} set={set} /><StrandsCard ex={ex} res={res} /><CamberCard ex={ex} res={res} /><StressDiagrams ex={ex} /></div></section>

      <section id="complementos" className="section-block print-break scroll-mt-36"><SectionTitle eyebrow="09 · Verificaciones complementarias" title="Interfaz losa–viga, carga peatonal, fatiga y extremos" desc="No modifican el estado global del diseño: son revisiones adicionales de la hoja de Excel." />
        <div className="space-y-4"><ExtraSummary ex={ex} /><InterfaceCard ex={ex} inp={inp} /><PedestrianCard ex={ex} inp={inp} /><FatigueCard ex={ex} inp={inp} /><EndsCard ex={ex} inp={inp} res={res} /><QuantitiesCard ex={ex} /></div></section>

      <section id="memoria" className="section-block print-break scroll-mt-36"><SectionTitle eyebrow="10 · Memoria de cálculo" title="Procedimiento paso a paso" desc="Sustitución numérica de las ecuaciones de AASHTO LRFD para la sección elegida." right={<BookOpenCheck className="no-print h-6 w-6 text-[#718e31]" />} />
        <AashtoMemoria res={res} /></section>
    </>}
    <section id="notas" className="section-block scroll-mt-36"><SectionTitle eyebrow="11 · Alcance" title="Hipótesis y limitaciones" right={<ScrollText className="no-print h-6 w-6 text-slate-400" />} />
      <div className="card grid gap-7 p-5 text-xs leading-relaxed text-slate-600 md:grid-cols-2 lg:p-6">
        <div><h4 className="mb-3 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wide text-[#111310]"><Info className="h-4 w-4 text-[#718e31]" />Qué calcula esta herramienta</h4>
          <ul className="list-disc space-y-2 pl-5">
            <li>Viga prefabricada pretensada simplemente apoyada con losa compuesta, bajo carga viva HL-93 (camión 8-32-32 con separación variable, tándem y carril de 0.64 kip/ft) con IM = 33 % en camión y tándem.</li>
            <li>Posiciones críticas exactas de los ejes en cada sección (momento y cortante, ambos sentidos del vehículo) y reacción en el apoyo.</li>
            <li>Factores de distribución de §4.6.2.2 (tipo k): viga interior, exterior (palanca, e·g y cuerpo rígido) y correcciones por esviaje.</li>
            <li>Resistencia I, Servicio I, Servicio III y Fatiga I. Flexión con φ por deformación, longitud de transferencia/desarrollo del torón y refuerzo mínimo con Mcr.</li>
            <li>Cortante por el método general simplificado (β, θ a partir de εs), sección crítica a dv, Vp del harpeo, separación máxima, Av,mín y refuerzo longitudinal §5.7.3.5.</li>
            <li>Deflexión por carga viva con el criterio opcional L/800 (§2.5.2.6.2). Exporta Excel (.xlsx), CSV, memoria KaTeX e impresión.</li>
            <li>Complementos de la hoja: modificador η, propiedades desde dimensiones, pérdidas por componentes, torones requeridos, contraflecha, cortante de interfaz, carga peatonal, rango de esfuerzo en torones, extremo con desadherencia y cantidades.</li>
          </ul></div>
        <div><h4 className="mb-3 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wide text-[#9a4a0b]"><AlertTriangle className="h-4 w-4" />Consideraciones importantes</h4>
          <ul className="list-disc space-y-2 pl-5">
            <li>El diseño principal usa las pérdidas como suma global (transferencia y totales); la sección «Pérdidas» las estima por componentes (SH, ES, CRc, CRs) y puede aplicarlas. La contraflecha y las deflexiones a largo plazo usan multiplicadores PCI.</li>
            <li>El peralte de los torones usa su centroide; el bloque de compresión usa f'c de la losa y el ala superior como alma de la sección T (conservador). Sin acero en compresión.</li>
            <li>Barreras y superficie de rodadura se reparten por igual entre las vigas. Las propiedades de la viga (Ag, Ig, yb) son brutas y la forma dibujada es esquemática.</li>
            <li>En cortante, Act = ½·Ag cuando εs &lt; 0 y Nu = 0. El momento concurrente con Vu proviene de la posición de carga que maximiza el cortante.</li>
            <li>No se verifican torsión, continuidad, diafragmas, apoyos, anclaje en extremos, fatiga del refuerzo pasivo ni estabilidad en transporte e izaje. No hay tramos continuos ni vigas con tendones postensados.</li>
            <li><b>Herramienta de apoyo:</b> los resultados deben ser revisados por el ingeniero responsable según la edición de AASHTO LRFD vigente en el proyecto.</li>
          </ul></div></div>
      <div className="mt-3 flex flex-wrap gap-2"><Badge tone="blue">AASHTO LRFD</Badge><Badge>HL-93</Badge><Badge tone="amber">Revisión profesional requerida</Badge></div></section>
  </ToolFrame>{toast.node}</>;
}
