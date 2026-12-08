import type { AbutmentInput } from "../engine/abutment";
import { Card, Check, Field, Grid, TextField } from "../components/ui";

interface P { input: AbutmentInput; set: (p: Partial<AbutmentInput>) => void }

export function InputScreen({ input: i, set }: P) {
  const n = (k: keyof AbutmentInput) => (v: number) => set({ [k]: v } as Partial<AbutmentInput>);
  return (
    <div className="space-y-5">
      <Card title="1 · Datos de proyecto">
        <div className="grid gap-4">
          <TextField label="Proyecto / estribo" value={i.projectName} onChange={(v) => set({ projectName: v })} />
          <TextField label="Ingeniero responsable" value={i.engineer} onChange={(v) => set({ engineer: v })} />
          <TextField label="Fecha" value={i.date} onChange={(v) => set({ date: v })} />
        </div>
      </Card>

      <Card title="2 · Geometría" subtitle="Cara posterior del vástago vertical; la cara frontal tiene talud (tTop ≤ tBot). Valores en metros">
        <Grid cols={2}>
          <Field label="Altura del vástago hs" unit="m" value={i.hs} onChange={n("hs")} />
          <Field label="Espesor superior tTop" unit="m" value={i.tTop} onChange={n("tTop")} />
          <Field label="Espesor en la base tBot" unit="m" value={i.tBot} onChange={n("tBot")} />
          <Field label="Espesor de zapata hf" unit="m" value={i.hf} onChange={n("hf")} />
          <Field label="Ancho de zapata B" unit="m" value={i.B} onChange={n("B")} />
          <Field label="Longitud de puntera Lt" unit="m" value={i.Lt} onChange={n("Lt")} />
          <Field label="Relleno sobre puntera Df" unit="m" value={i.Df} onChange={n("Df")} />
          <Field label="Eje de apoyos xb (desde la punta)" unit="m" value={i.xb} onChange={n("xb")} />
        </Grid>
      </Card>

      <Card title="3 · Relleno y suelo de fundación">
        <Grid cols={2}>
          <Field label="γ relleno" unit="kN/m³" value={i.gammaB} onChange={n("gammaB")} step={0.5} />
          <Field label="φ relleno" unit="°" value={i.phiB} onChange={n("phiB")} step={0.5} />
          <Field label="δ fricción muro-suelo" unit="°" value={i.delta} onChange={n("delta")} step={0.5} hint="Solo Coulomb" />
          <Field label="β pendiente del relleno" unit="°" value={i.beta} onChange={n("beta")} step={0.5} />
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Teoría de empuje activo</span>
            <select value={i.method} onChange={(e) => set({ method: e.target.value as AbutmentInput["method"] })} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="rankine">Rankine</option>
              <option value="coulomb">Coulomb</option>
            </select>
          </label>
          <Field label="γ suelo de fundación" unit="kN/m³" value={i.gammaF} onChange={n("gammaF")} step={0.5} />
          <Field label="φ suelo de fundación" unit="°" value={i.phiF} onChange={n("phiF")} step={0.5} hint="Para Kp (pasivo)" />
          <Field label="μ = tan δb (base-suelo)" value={i.mu} onChange={n("mu")} />
          <Field label="qa admisible (servicio)" unit="kPa" value={i.qa} onChange={n("qa")} step={5} />
          <Field label="qn nominal (LRFD)" unit="kPa" value={i.qn} onChange={n("qn")} step={10} />
          <Field label="φ capacidad portante" value={i.phiBearing} onChange={n("phiBearing")} />
          <Field label="φ deslizamiento (φτ)" value={i.phiSliding} onChange={n("phiSliding")} />
          <Field label="φ empuje pasivo (φep)" value={i.phiPassive} onChange={n("phiPassive")} />
          <Field label="FS mín. volcamiento (servicio)" value={i.fsOvertMin} onChange={n("fsOvertMin")} />
          <Field label="FS mín. deslizamiento (servicio)" value={i.fsSlideMin} onChange={n("fsSlideMin")} />
        </Grid>
        <div className="mt-4 flex flex-wrap gap-6">
          <Check label="Considerar empuje pasivo frente a la zapata" checked={i.usePassive} onChange={(v) => set({ usePassive: v })} />
          <Check label="Incluir peso del relleno sobre la puntera" checked={i.includeToeSoil} onChange={(v) => set({ includeToeSoil: v })} />
        </div>
      </Card>

      <Card title="4 · Superestructura y sobrecargas" subtitle="Reacciones por metro de ancho de estribo (dividir la reacción total por el ancho del estribo)">
        <Grid cols={2}>
          <Field label="DC superestructura" unit="kN/m" value={i.DCsup} onChange={n("DCsup")} step={1} />
          <Field label="DW superficie de rodadura" unit="kN/m" value={i.DWsup} onChange={n("DWsup")} step={1} />
          <Field label="LL + IM carga viva" unit="kN/m" value={i.LLsup} onChange={n("LLsup")} step={1} />
          <Field label="BR frenado" unit="kN/m" value={i.BR} onChange={n("BR")} step={0.5} />
          <Field label="Altura de BR sobre la base yBR" unit="m" value={i.yBR} onChange={n("yBR")} />
          <Field label="h_eq manual (0 = automático)" unit="m" value={i.heqOverride} onChange={n("heqOverride")} />
          <div className="flex items-end pb-2"><Check label="Considerar sobrecarga LS" checked={i.useLS} onChange={(v) => set({ useLS: v })} /></div>
        </Grid>
      </Card>

      <Card title="5 · Sismo (pseudo-estático Mononobe-Okabe)" subtitle="kh = 0 desactiva la combinación de Evento Extremo I">
        <Grid cols={2}>
          <Field label="kh coeficiente horizontal" value={i.kh} onChange={n("kh")} step={0.01} />
          <Field label="kv coeficiente vertical" value={i.kv} onChange={n("kv")} step={0.01} />
        </Grid>
      </Card>

      <Card title="6 · Materiales y recubrimientos">
        <Grid cols={2}>
          <Field label="f'c" unit="MPa" value={i.fc} onChange={n("fc")} step={1} />
          <Field label="fy" unit="MPa" value={i.fy} onChange={n("fy")} step={10} />
          <Field label="γ concreto" unit="kN/m³" value={i.gammaC} onChange={n("gammaC")} step={0.5} />
          <span />
          <Field label="Recubrimiento vástago" unit="m" value={i.coverStem} onChange={n("coverStem")} step={0.005} />
          <Field label="Recubrimiento zapata" unit="m" value={i.coverFoot} onChange={n("coverFoot")} step={0.005} />
          <span /><span />
          <Field label="Ø barra vástago" unit="mm" value={i.dbStem} onChange={n("dbStem")} step={1} />
          <Field label="Ø barra talón" unit="mm" value={i.dbHeel} onChange={n("dbHeel")} step={1} />
          <Field label="Ø barra puntera" unit="mm" value={i.dbToe} onChange={n("dbToe")} step={1} />
        </Grid>
      </Card>
    </div>
  );
}
