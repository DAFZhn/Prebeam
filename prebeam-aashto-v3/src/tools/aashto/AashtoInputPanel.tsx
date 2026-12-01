import { Anchor, Boxes, Cable, ClipboardList, FlaskConical, Gauge, Layers, Ruler, Settings2, Truck, Weight } from "lucide-react";
import { STIRRUP_BARS, STRAND_TYPES } from "../../lib/calc";
import { ActionButton, NumField, PanelGroup, SelectField, TextField, Toggle } from "../../components/ui";
import { AASHTO_FACTORS, CUSTOM_SECTION, SECTIONS, strandAreaOf, type AashtoInputs, type AashtoResult, type DesignGirder, type IfaceCode, type IfaceSurface, type RelaxModel, type ReleaseTension, type ServiceTension } from "./engine";
import { f2 } from "./format";

interface Props { inp: AashtoInputs; set: (patch: Partial<AashtoInputs>) => void; res: AashtoResult | null }

const strandOptions = Object.entries(STRAND_TYPES).map(([k, v]) => ({ value: k, label: `${v.label}${v.area ? ` · ${v.area} in²` : ""}` }));

export default function AashtoInputPanel({ inp, set, res }: Props) {
  const ApsS = Math.max(0, inp.sQty) * strandAreaOf(inp.sType);
  const ApsH = Math.max(0, inp.hQty) * strandAreaOf(inp.hType);
  const Av = (STIRRUP_BARS[inp.stirrupBar]?.area ?? 0) * inp.legs;
  const shape = (patch: Partial<AashtoInputs>) => set({ ...patch, section: CUSTOM_SECTION });
  const pickSection = (k: string) => {
    const s = SECTIONS[k];
    if (!s) { set({ section: CUSTOM_SECTION }); return; }
    set({ section: k, Ag: s.A, Ig: s.I, yb: s.yb, h: s.h, bt: s.bt, bb: s.bb, bw: s.bw });
  };
  const W = inp.nb > 0 ? (inp.nb - 1) * inp.S + 2 * inp.overhang : 0;
  return <div className="card overflow-hidden border-[#111310]">
    <div className="flex items-center gap-2 border-b border-[#111310] bg-[#191c16] px-4 py-4 text-white">
      <ClipboardList className="h-4 w-4 text-[#c7f36b]" /><h2 className="text-xs font-extrabold uppercase tracking-[.08em]">Datos de entrada</h2>
      <span className="ml-auto font-mono text-[8px] text-white/45">KIP · FT · IN · KSI</span>
    </div>

    <PanelGroup title="Proyecto" icon={<Boxes className="h-3.5 w-3.5" />} tone="slate">
      <TextField label="Proyecto" value={inp.project} onChange={(v) => set({ project: v })} />
      <div className="grid grid-cols-2 gap-3"><TextField label="Elemento" value={inp.element} onChange={(v) => set({ element: v })} />
        <TextField label="Calculó" value={inp.author} onChange={(v) => set({ author: v })} placeholder="Ing." /></div>
    </PanelGroup>

    <PanelGroup title="Geometría del puente" icon={<Ruler className="h-3.5 w-3.5" />}>
      <div className="grid grid-cols-2 gap-3">
        <NumField label="Luz de diseño L" unit="ft" value={inp.L} onChange={(v) => set({ L: v })} hint="eje a eje de apoyos" />
        <NumField label="Separación S" unit="ft" value={inp.S} onChange={(v) => set({ S: v })} />
        <NumField label="N.º de vigas" value={inp.nb} onChange={(v) => set({ nb: Math.max(0, Math.round(v)) })} />
        <NumField label="Volado" unit="ft" value={inp.overhang} onChange={(v) => set({ overhang: v })} hint="eje viga ext. a borde" />
        <NumField label="Base de barrera" unit="in" value={inp.barrierW} onChange={(v) => set({ barrierW: v })} />
        <NumField label="Esviaje" unit="°" value={inp.skew} onChange={(v) => set({ skew: v })} />
        <NumField label="Carriles de diseño" value={inp.nLanes} onChange={(v) => set({ nLanes: Math.max(0, Math.round(v)) })} hint={res ? `auto = ${Math.floor(res.df.roadway / 12 + 1e-9)}` : "0 = automático"} />
        <div className="flex flex-col justify-end"><div className="rounded-md border border-[#b8ca8c] bg-[#eef6d9] px-2.5 py-2 text-[10px]"><span className="block font-bold uppercase tracking-wide text-slate-500">Ancho total</span><span className="font-mono text-xs font-semibold">{f2(W, 2)} ft</span></div></div>
      </div>
      <SelectField label="Viga de diseño" value={inp.girder} onChange={(v) => set({ girder: v as DesignGirder })} options={[
        { value: "auto", label: "Gobernante (interior y exterior)" }, { value: "int", label: "Viga interior" }, { value: "ext", label: "Viga exterior" },
      ]} />
      <Toggle checked={inp.rigid} onChange={(v) => set({ rigid: v })} label="Verificar cuerpo rígido (viga exterior)" hint="Con diafragmas, el factor de la viga exterior no puede ser menor al de una sección transversal rígida (C4.6.2.2.2d)." />
    </PanelGroup>

    <PanelGroup title="Losa de concreto" icon={<Layers className="h-3.5 w-3.5" />} tone="green">
      <div className="grid grid-cols-3 gap-2">
        <NumField label="Espesor ts" unit="in" value={inp.ts} onChange={(v) => set({ ts: v })} />
        <NumField label="Acartelam." unit="in" value={inp.haunch} onChange={(v) => set({ haunch: v })} />
        <NumField label="f'c losa" unit="ksi" value={inp.fcDeck} onChange={(v) => set({ fcDeck: v })} />
      </div>
    </PanelGroup>

    <PanelGroup title="Viga prefabricada" icon={<FlaskConical className="h-3.5 w-3.5" />} tone="blue">
      <SelectField label="Sección" value={inp.section} onChange={pickSection} options={[
        ...Object.entries(SECTIONS).map(([k, v]) => ({ value: k, label: v.label })), { value: CUSTOM_SECTION, label: "Personalizada" },
      ]} />
      <div className="grid grid-cols-2 gap-3">
        <NumField label="Área Ag" unit="in²" value={inp.Ag} onChange={(v) => shape({ Ag: v })} />
        <NumField label="Inercia Ig" unit="in⁴" value={inp.Ig} onChange={(v) => shape({ Ig: v })} />
        <NumField label="Altura h" unit="in" value={inp.h} onChange={(v) => shape({ h: v })} />
        <NumField label="Altura total H" unit="in" value={inp.h + inp.haunch + inp.ts} onChange={(v) => shape({ h: Math.max(0, v - inp.haunch - inp.ts) })} hint="viga + cartela + losa" />
        <NumField label="yb (fibra inf.)" unit="in" value={inp.yb} onChange={(v) => shape({ yb: v })} />
        <NumField label="Ala sup. bt" unit="in" value={inp.bt} onChange={(v) => shape({ bt: v })} />
        <NumField label="Ala inf. bb" unit="in" value={inp.bb} onChange={(v) => shape({ bb: v })} />
        <NumField label="Alma bw" unit="in" value={inp.bw} onChange={(v) => shape({ bw: v })} />
        <NumField label="Ala inf. espesor hb" unit="in" value={inp.hb} onChange={(v) => set({ hb: v })} />
        <NumField label="Chaflán inf. gB" unit="in" value={inp.gB} onChange={(v) => set({ gB: v })} />
        <NumField label="Chaflán sup. gT" unit="in" value={inp.gT} onChange={(v) => set({ gT: v })} />
        <NumField label="Ala sup. espesor hp" unit="in" value={inp.hp} onChange={(v) => set({ hp: v })} />
        <NumField label="Peso concreto" unit="kcf" value={inp.wc} onChange={(v) => set({ wc: v })} />
        <NumField label="f'c viga" unit="ksi" value={inp.fc} onChange={(v) => set({ fc: v })} />
        <NumField label="f'ci transfer." unit="ksi" value={inp.fci} onChange={(v) => set({ fci: v })} />
        <NumField label="Ancho de apoyo" unit="in" value={inp.supportW} onChange={(v) => set({ supportW: v })} />
        <NumField label="Extremo a eje" unit="in" value={inp.endDist} onChange={(v) => set({ endDist: v })} hint="viga → apoyo" />
      </div>
      <p className="text-[10px] leading-relaxed text-slate-500">Las cuatro dimensiones adicionales solo alimentan el gráfico y el botón «Usar estas propiedades» de la sección 03 (Ag, Ig, yb desde las dimensiones).</p>
    </PanelGroup>

    <PanelGroup title="Pretensado" icon={<Cable className="h-3.5 w-3.5" />} tone="blue">
      <div className="grid grid-cols-2 gap-3">
        <NumField label="fpu" unit="ksi" value={inp.fpu} onChange={(v) => set({ fpu: v })} />
        <NumField label="fpj (tesado)" unit="ksi" value={inp.fpj} onChange={(v) => set({ fpj: v })} hint={inp.fpu > 0 ? `${f2(inp.fpj / inp.fpu, 3)} fpu` : undefined} />
        <NumField label="Pérd. transfer." unit="ksi" value={inp.lossT} onChange={(v) => set({ lossT: v })} />
        <NumField label="Pérd. totales" unit="ksi" value={inp.lossTot} onChange={(v) => set({ lossTot: v })} />
      </div>
      <p className="text-[10px] leading-relaxed text-slate-500">Pérdidas en suma global (§5.9.3). fpi = fpj − transferencia; fpe = fpj − totales. La sección «Pérdidas» las calcula por componentes y las puede aplicar aquí.</p>
      <div className="grid grid-cols-2 gap-3">
        <NumField label="Humedad relativa" unit="%" value={inp.rh} onChange={(v) => set({ rh: v })} hint="0–100" />
        <SelectField label="Relajación" value={inp.relax} onChange={(v) => set({ relax: v as RelaxModel })} options={[{ value: "aashto", label: "AASHTO baja relaj." }, { value: "pci", label: "PCI baja relaj." }]} />
      </div>
      <div className="rounded-lg border border-[#d3d7c9] bg-[#f5f6ef] p-3">
        <div className="mb-2 text-[10px] font-extrabold uppercase tracking-wide">Torones rectos</div>
        <div className="grid grid-cols-[1fr_64px] gap-2">
          <SelectField value={inp.sType} onChange={(v) => set({ sType: v })} options={strandOptions} />
          <NumField label=" " value={inp.sQty} onChange={(v) => set({ sQty: Math.max(0, Math.round(v)) })} />
        </div>
        <div className="mt-2"><NumField label="Posición y (desde fibra inferior)" unit="in" value={inp.sY} onChange={(v) => set({ sY: v })} /></div>
      </div>
      <div className="rounded-lg border border-[#d3d7c9] bg-[#f5f6ef] p-3">
        <div className="mb-2 text-[10px] font-extrabold uppercase tracking-wide">Torones harpeados</div>
        <div className="grid grid-cols-[1fr_64px] gap-2">
          <SelectField value={inp.hType} onChange={(v) => set({ hType: v })} options={strandOptions} />
          <NumField label=" " value={inp.hQty} onChange={(v) => set({ hQty: Math.max(0, Math.round(v)) })} />
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <NumField label="y centro" unit="in" value={inp.hYMid} onChange={(v) => set({ hYMid: v })} />
          <NumField label="y extremo" unit="in" value={inp.hYEnd} onChange={(v) => set({ hYEnd: v })} />
          <NumField label="Harpeo" unit="×L" value={inp.hHp} onChange={(v) => set({ hHp: v })} hint="≤ 0.5" />
        </div>
      </div>
      <div className="flex items-center justify-between rounded-md border border-[#b8ca8c] bg-[#eef6d9] px-3 py-2 text-xs"><span className="font-bold">Aps total</span><span className="font-mono font-semibold">{f2(ApsS + ApsH, 3)} in²</span></div>
      <div className="grid grid-cols-3 gap-2">
        <NumField label="As pasivo" unit="in²" value={inp.As} onChange={(v) => set({ As: v })} />
        <NumField label="ys" unit="in" value={inp.ys} onChange={(v) => set({ ys: v })} />
        <NumField label="fy" unit="ksi" value={inp.fyL} onChange={(v) => set({ fyL: v })} />
      </div>
      <NumField label="φ flexión (máximo)" value={inp.phiF} onChange={(v) => set({ phiF: v })} hint="1.0 pretensado · 0.9 pasivo" />
    </PanelGroup>

    <PanelGroup title="Cargas permanentes" icon={<Weight className="h-3.5 w-3.5" />} tone="red">
      <div className="grid grid-cols-2 gap-3">
        <NumField label="Barrera (c/u)" unit="k/ft" value={inp.wBarrier} onChange={(v) => set({ wBarrier: v })} />
        <NumField label="Diafragma centro" unit="kip" value={inp.diaphragm} onChange={(v) => set({ diaphragm: v })} />
        <NumField label="Superficie rod." unit="in" value={inp.tws} onChange={(v) => set({ tws: v })} />
        <NumField label="Peso superficie" unit="kcf" value={inp.gws} onChange={(v) => set({ gws: v })} />
      </div>
      <p className="text-[10px] leading-relaxed text-slate-500">El peso de la viga, losa y acartelamiento se calcula con la geometría. Barreras y superficie se reparten por igual entre las vigas (§4.6.2.2.1).</p>
    </PanelGroup>

    <PanelGroup title="Carga viva HL-93" icon={<Truck className="h-3.5 w-3.5" />} tone="amber">
      <NumField label="Incremento dinámico IM" unit="%" value={inp.IM} onChange={(v) => set({ IM: v })} hint="33 % camión/tándem" />
      <div className="rounded-md bg-[#fff4d7] px-3 py-2 text-[10px] leading-relaxed text-[#765b08]">Camión 8-32-32 kip (14 ft y 14–30 ft), tándem 2 × 25 kip a 4 ft y carril de 0.64 kip/ft. IM no se aplica al carril (§3.6.2.1).</div>
    </PanelGroup>

    <PanelGroup title="Factores de carga y resistencia" icon={<Gauge className="h-3.5 w-3.5" />} tone="amber">
      <div className="grid grid-cols-3 gap-2">
        <NumField label="γ DC" value={inp.gDC} onChange={(v) => set({ gDC: v })} />
        <NumField label="γ DW" value={inp.gDW} onChange={(v) => set({ gDW: v })} />
        <NumField label="γ LL" value={inp.gLL} onChange={(v) => set({ gLL: v })} />
        <NumField label="γ LL Serv. III" value={inp.gLLs3} onChange={(v) => set({ gLLs3: v })} />
        <NumField label="γ Fatiga I" value={inp.gFat} onChange={(v) => set({ gFat: v })} />
        <NumField label="φ cortante" value={inp.phiV} onChange={(v) => set({ phiV: v })} />
        <NumField label="η modificador" value={inp.eta} onChange={(v) => set({ eta: v })} hint="ηD·ηR·ηI" />
      </div>
      <ActionButton className="w-full" onClick={() => set({ gDC: AASHTO_FACTORS.gDC, gDW: AASHTO_FACTORS.gDW, gLL: AASHTO_FACTORS.gLL, gLLs3: AASHTO_FACTORS.gLLs3, gFat: AASHTO_FACTORS.gFat, phiV: AASHTO_FACTORS.phiV, phiF: AASHTO_FACTORS.phiF, eta: AASHTO_FACTORS.eta })}>Valores AASHTO LRFD</ActionButton>
    </PanelGroup>

    <PanelGroup title="Refuerzo transversal" icon={<Anchor className="h-3.5 w-3.5" />} tone="red">
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Barra" value={inp.stirrupBar} onChange={(v) => set({ stirrupBar: v })} options={Object.entries(STIRRUP_BARS).map(([k, v]) => ({ value: k, label: `${v.label} · ${v.area}` }))} />
        <NumField label="# ramales" value={inp.legs} onChange={(v) => set({ legs: Math.max(0, Math.round(v)) })} />
      </div>
      <NumField label="fy estribos" unit="ksi" value={inp.fyv} onChange={(v) => set({ fyv: v })} />
      <div className="rounded-md border border-[#cdd1c3] bg-[#f4f6ee] p-2">
        <div className="mb-1.5 flex items-center justify-between"><span className="text-[10px] font-extrabold uppercase tracking-[.06em]">Barra por tramo</span>
          <button type="button" className="rounded border border-[#111310] px-2 py-0.5 text-[10px] font-bold" onClick={() => set({ barRanges: [...inp.barRanges, { from: Math.round((inp.barRanges.length ? Math.max(...inp.barRanges.map((r) => r.from)) : 0) + inp.L / 8), bar: inp.stirrupBar }] })}>+ Añadir</button></div>
        <p className="mb-1.5 text-[10px] leading-snug text-slate-500">Desde la sección x indicada (ft, medida desde el apoyo) se usa esa barra; antes de la primera se usa «Barra». Se aplica a las filas de las tablas y es simétrico.</p>
        {inp.barRanges.length === 0 && <p className="text-[10px] text-slate-400">Toda la viga usa {inp.stirrupBar}.</p>}
        {inp.barRanges.map((r, i) => <div key={i} className="mb-1.5 grid grid-cols-[1fr_1fr_auto] items-end gap-2">
          <NumField label={i === 0 ? "Desde x" : "Desde x"} unit="ft" value={r.from} onChange={(v) => set({ barRanges: inp.barRanges.map((q, k) => (k === i ? { ...q, from: Math.max(0, v) } : q)) })} />
          <SelectField label="Barra" value={r.bar} onChange={(v) => set({ barRanges: inp.barRanges.map((q, k) => (k === i ? { ...q, bar: v } : q)) })} options={Object.entries(STIRRUP_BARS).map(([k, v]) => ({ value: k, label: v.label }))} />
          <button type="button" aria-label="Quitar tramo" className="mb-1 h-8 rounded border border-[#cdd1c3] px-2 text-xs" onClick={() => set({ barRanges: inp.barRanges.filter((_, k) => k !== i) })}>×</button></div>)}
      </div>
      <div className="flex items-center justify-between rounded-md border border-[#f0c0af] bg-[#fff0eb] px-3 py-2 text-xs"><span className="font-bold">Av = área × ramales</span><span className="font-mono font-semibold">{f2(Av, 2)} in²</span></div>
    </PanelGroup>

    <PanelGroup title="Interfaz losa–viga" icon={<Layers className="h-3.5 w-3.5" />} tone="green">
      <SelectField label="Superficie de contacto" value={inp.ifaceSurface} onChange={(v) => set({ ifaceSurface: v as IfaceSurface })} options={[
        { value: "rough", label: "Limpia y rugosa (1/4 in)" }, { value: "mono", label: "Colada monolíticamente" }, { value: "smooth", label: "Limpia sin rugosidad" }, { value: "steel", label: "Sobre acero estructural" },
      ]} />
      <SelectField label="Coeficientes c, μ, K1, K2" value={inp.ifaceCode} onChange={(v) => set({ ifaceCode: v as IfaceCode })} options={[{ value: "current", label: "AASHTO LRFD vigente" }, { value: "lrfd98", label: "LRFD-98 (hoja de Excel)" }]} />
      <NumField label="Ancho de contacto bv" unit="in" value={inp.bvInt} onChange={(v) => set({ bvInt: v })} hint="0 = ala sup. bt" />
    </PanelGroup>

    <PanelGroup title="Carga peatonal" icon={<Truck className="h-3.5 w-3.5" />} tone="amber">
      <div className="grid grid-cols-2 gap-3">
        <NumField label="Carga peatonal" unit="psf" value={inp.pedP} onChange={(v) => set({ pedP: v })} hint="AASHTO 75" />
        <NumField label="Ancho efectivo acera" unit="ft" value={inp.pedW} onChange={(v) => set({ pedW: v })} hint="0 = no aplica" />
      </div>
      <p className="text-[10px] leading-relaxed text-slate-500">Ancho de acera que carga a esta viga. Se combina con HL-93 (como la hoja).</p>
    </PanelGroup>

    <PanelGroup title="Opciones de verificación" icon={<Settings2 className="h-3.5 w-3.5" />} tone="slate">
      <div className="grid grid-cols-2 gap-3">
        <NumField label="Paso secciones" unit="ft" value={inp.step} onChange={(v) => set({ step: v })} />
        <NumField label="Redondeo s" unit="in" value={inp.rounding} onChange={(v) => set({ rounding: v })} />
      </div>
      <SelectField label="Tracción en Servicio III" value={inp.tensionRule} onChange={(v) => set({ tensionRule: v as ServiceTension })} options={[
        { value: "019", label: "0.19·√f'c · condiciones normales" }, { value: "severe", label: "0.0948·√f'c ≤ 0.19 · corrosión severa" }, { value: "none", label: "Sin tracción (0)" },
      ]} />
      <SelectField label="Tracción en transferencia" value={inp.releaseRule} onChange={(v) => set({ releaseRule: v as ReleaseTension })} options={[
        { value: "bonded", label: "0.24·√f'ci · con refuerzo adherido" }, { value: "plain", label: "0.0948·√f'ci ≤ 0.2 · sin refuerzo" },
      ]} />
      <NumField label="Límite de deflexión L/n" value={inp.deflLimit} onChange={(v) => set({ deflLimit: v })} hint="800 vehicular · 0 = omitir" />
    </PanelGroup>
  </div>;
}
