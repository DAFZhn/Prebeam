import { useState } from "react";
import type { AbutmentInput, AbutmentResult, SectionDesign } from "../engine/abutment";
import { COMBOS } from "../engine/abutment";
import { AbutmentDrawing, DEFAULT_LAYERS, RebarDrawing } from "../components/Drawings";
import { Badge, Card, Check, Grid, Kpi, Table, fmt } from "../components/ui";

interface P { input: AbutmentInput; result: AbutmentResult }
const st = (ok: boolean) => <Badge ok={ok}>{ok ? "Cumple" : "No cumple"}</Badge>;

/* ----------------------------- GEOMETRÍA ----------------------------- */
export function GeometryScreen({ input: i, result: r }: P) {
  const [layers, setLayers] = useState(DEFAULT_LAYERS);
  const [combo, setCombo] = useState("R1a");
  const comboId = r.combos.some((c) => c.def.id === combo) ? combo : r.combos[0].def.id;
  return (
    <div className="space-y-5">
      <Card
        title="Alzado del estribo"
        subtitle="Dibujo paramétrico: se redibuja con cada dato de entrada"
        right={
          <div className="flex flex-wrap items-center gap-4 [&>label]:text-white">
            <Check label="Cotas" checked={layers.dims} onChange={(v) => setLayers({ ...layers, dims: v })} />
            <Check label="Cargas" checked={layers.loads} onChange={(v) => setLayers({ ...layers, loads: v })} />
            <Check label="Presión de contacto" checked={layers.pressure} onChange={(v) => setLayers({ ...layers, pressure: v })} />
            <Check label="Suelo" checked={layers.soil} onChange={(v) => setLayers({ ...layers, soil: v })} />
            <select value={comboId} onChange={(e) => setCombo(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1 text-sm">
              {r.combos.map((c) => <option key={c.def.id} value={c.def.id}>{c.def.name}</option>)}
            </select>
          </div>
        }
      >
        <AbutmentDrawing input={i} result={r} comboId={comboId} layers={layers} />
      </Card>
      <Card title="Esquema de armado" subtitle="Acero principal calculado en la pestaña Diseño">
        <RebarDrawing input={i} result={r} />
      </Card>
      <Grid cols={4}>
        <Kpi label="Altura total del plano virtual" value={fmt(r.Hp)} unit="m" />
        <Kpi label="Longitud del talón" value={fmt(r.Lh)} unit="m" />
        <Kpi label="Volumen de concreto" value={fmt(r.concreteVolume, 3)} unit="m³/m" />
        <Kpi label="Peso propio del muro" value={fmt(r.weightWall)} unit="kN/m" />
      </Grid>
    </div>
  );
}

/* ------------------------------- CARGAS ------------------------------ */
export function LoadsScreen({ input: i, result: r }: P) {
  const [sel, setSel] = useState(r.combos[0].def.id);
  const c = r.combos.find((x) => x.def.id === sel) ?? r.combos[0];
  const keys = ["DC", "DW", "EV", "EH", "LSh", "LSv", "LL", "BR", "EQ"] as const;
  return (
    <div className="space-y-5">
      <Grid cols={4}>
        <Kpi label="Ka" value={fmt(r.Ka, 4)} sub={i.method === "rankine" ? "Rankine" : "Coulomb"} />
        <Kpi label="Empuje activo Pa" value={fmt(r.Pa)} unit="kN/m" sub={`Ph = ${fmt(r.Ph)} · Pv = ${fmt(r.Pv)}`} />
        <Kpi label="h_eq (LS)" value={fmt(r.heq)} unit="m" sub="AASHTO 3.11.6.4" />
        <Kpi label="Kae (M-O)" value={i.kh > 0 ? fmt(r.Kae, 4) : "—"} sub={i.kh > 0 ? `kh = ${i.kh}` : "Sismo desactivado"} />
      </Grid>
      <Card title="Cargas características por metro de ancho" subtitle="Brazos medidos desde la punta de la puntera (x) y desde la base de la zapata (y)">
        <Table
          head={["Carga", "Tipo", "V (kN/m)", "H (kN/m)", "x (m)", "y (m)"]}
          rows={r.items.map((it) => [it.name, it.key, fmt(it.V), fmt(it.H), fmt(it.x), fmt(it.y)])}
        />
      </Card>
      <Card title="Factores de carga (AASHTO LRFD 3.4.1)" subtitle="Editables en el código: COMBOS en src/engine/abutment.ts">
        <Table
          head={["Combinación", ...keys]}
          rows={COMBOS.map((c) => [c.name, ...keys.map((k) => (c.f[k] !== undefined ? c.f[k]!.toFixed(2) : "—"))])}
        />
      </Card>
      <Card
        title="Fuerzas factorizadas por combinación"
        right={
          <select value={c.def.id} onChange={(e) => setSel(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1 text-sm">
            {r.combos.map((x) => <option key={x.def.id} value={x.def.id}>{x.def.name}</option>)}
          </select>
        }
      >
        <Table
          head={["Carga", "γ", "ΣV (kN/m)", "ΣH (kN/m)", "M resist. (kN·m/m)", "M volc. (kN·m/m)"]}
          rows={[
            ...c.rows.map((x) => [x.name, fmt(x.f), fmt(x.V), fmt(x.H), fmt(x.V * x.x), fmt(x.H * x.y)]),
            [<b key="t">TOTAL</b>, "", <b key="v">{fmt(c.V)}</b>, <b key="h">{fmt(c.H)}</b>, <b key="mr">{fmt(c.Mr)}</b>, <b key="mo">{fmt(c.Mo)}</b>],
          ]}
        />
      </Card>
    </div>
  );
}

/* ----------------------------- ESTABILIDAD --------------------------- */
export function StabilityScreen({ input: i, result: r }: P) {
  return (
    <div className="space-y-5">
      <Grid cols={3}>
        <Kpi label="Volcamiento / excentricidad" value={r.combos.every((c) => c.eOk) ? "Cumple" : "No cumple"} ok={r.combos.every((c) => c.eOk)} sub={`Gobierna: ${r.governing.overturning}`} />
        <Kpi label="Deslizamiento" value={r.combos.every((c) => c.slideOk) ? "Cumple" : "No cumple"} ok={r.combos.every((c) => c.slideOk)} sub={`Gobierna: ${r.governing.sliding}`} />
        <Kpi label="Capacidad portante" value={r.combos.every((c) => c.bearingOk) ? "Cumple" : "No cumple"} ok={r.combos.every((c) => c.bearingOk)} sub={`Gobierna: ${r.governing.bearing}`} />
      </Grid>
      {r.combos.map((c) => (
        <Card key={c.def.id} title={c.def.name} subtitle={`ΣV = ${fmt(c.V)} kN/m · ΣH = ${fmt(c.H)} kN/m`}>
          <Table
            head={["Verificación", "Demanda", "Límite / capacidad", "Razón", "Estado"]}
            rows={[
              ["Posición de la resultante x̄ (m)", fmt(c.xbar), `B/2 = ${fmt(i.B / 2)}`, "", ""],
              [`Excentricidad e (m) — límite ${c.def.kind === "service" ? "B/6" : "B/3"}`, fmt(Math.abs(c.e)), fmt(c.eLim), fmt(Math.abs(c.e) / c.eLim), st(c.eOk)],
              ["FS volcamiento ΣMr/ΣMo (informativo)", fmt(c.fsOvert), c.def.kind === "service" ? `≥ ${i.fsOvertMin}` : "—", "", c.def.kind === "service" ? st(c.fsOvert >= i.fsOvertMin) : <Badge ok="info">info</Badge>],
              [c.def.kind === "service" ? "Deslizamiento: FS = (μΣV+Rp)/ΣH" : "Deslizamiento: φ(μΣV)+φRp ≥ ΣH", fmt(c.H), fmt(c.slideCap), fmt(c.slideRatio), st(c.slideOk)],
              [c.def.kind === "service" ? "Presión máxima q_max (kPa) vs qa" : "Presión Meyerhof q = ΣV/(B−2e) vs resistencia", fmt(c.def.kind === "service" ? c.qmax : c.qeq), fmt(c.qLimit), fmt(c.bearingRatio), st(c.bearingOk)],
              ["Presión mínima q_min (kPa)", fmt(c.qmin), "≥ 0 (contacto total)", "", <Badge key="q" ok={c.qmin > 1e-6 ? true : "info"}>{c.qmin > 1e-6 ? "contacto total" : "contacto parcial"}</Badge>],
            ]}
          />
        </Card>
      ))}
      {i.usePassive && <p className="text-xs text-slate-500">Empuje pasivo nominal considerado: Rp = {fmt(r.Rep)} kN/m (Kp = {fmt(r.Kp, 3)}).</p>}
    </div>
  );
}

/* -------------------------------- DISEÑO ----------------------------- */
function SectionCard({ s, i }: { s: SectionDesign; i: AbutmentInput }) {
  const ok = s.flexOk && s.shearOk && s.crackOk;
  return (
    <Card title={s.label} subtitle={`Acero principal: ${s.face}`} right={st(ok)}>
      <div className="grid gap-5 lg:grid-cols-2">
        <Table
          head={["Concepto", "Valor", "Unidad"]}
          rows={[
            ["h / d", `${fmt(s.h, 0)} / ${fmt(s.d, 0)}`, "mm"],
            ["Mu (envolvente resistencia/extremo)", fmt(Math.abs(s.Mu)), "kN·m/m"],
            ["Mcr (fr = 0.63√f'c)", fmt(s.Mcr), "kN·m/m"],
            ["M diseño = máx[Mu, mín(1.2Mcr, 1.33Mu)]", fmt(s.Md), "kN·m/m"],
            ["As requerido", fmt(s.AsReq, 0), "mm²/m"],
            ["Armado propuesto", `Ø${s.db} @ ${fmt(s.s / 1000, 3)} m`, ""],
            ["As provisto", fmt(s.AsProv, 0), "mm²/m"],
            ["φMn", fmt(s.phiMn), "kN·m/m"],
            ["Vu", fmt(Math.abs(s.Vu)), "kN/m"],
            ["dv", fmt(s.dv, 0), "mm"],
            ["φVc (β = 2, sin estribos)", fmt(s.phiVc), "kN/m"],
          ]}
        />
        <Table
          head={["Concepto", "Valor", "Estado"]}
          rows={[
            ["Flexión φMn ≥ M diseño", `${fmt(s.phiMn)} ≥ ${fmt(s.Md)}`, st(s.flexOk)],
            ["Cortante φVc ≥ Vu", `${fmt(s.phiVc)} ≥ ${fmt(Math.abs(s.Vu))}`, st(s.shearOk)],
            ["M servicio", fmt(Math.abs(s.Ms)), <Badge key="a" ok="info">kN·m/m</Badge>],
            ["fss (sección fisurada)", fmt(s.fss, 0) + " MPa", ""],
            ["s máx. por fisuración (5.6.7)", Number.isFinite(s.smax) ? fmt(s.smax, 0) + " mm" : "—", st(s.crackOk)],
            ["As temperatura/retracción por cara", fmt(s.AsTemp, 0) + " mm²/m", ""],
            ["Longitud de desarrollo ld,b", fmt(s.ldb, 0) + " mm", ""],
            ["f'c / fy", `${i.fc} / ${i.fy} MPa`, ""],
          ]}
        />
      </div>
      {s.notes.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-red-700">{s.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
    </Card>
  );
}

export function DesignScreen({ input: i, result: r }: P) {
  return (
    <div className="space-y-5">
      <SectionCard s={r.stem} i={i} />
      <SectionCard s={r.heel} i={i} />
      {i.Lt > 0 && <SectionCard s={r.toe} i={i} />}
      <Card title="Vástago · demanda por estaciones" subtitle="Altura medida desde la corona; el diseño usa la estación de la base">
        <Table
          head={["z (m)", "t (m)", "Mu (kN·m/m)", "Vu (kN/m)", "M serv. (kN·m/m)", "As req. (mm²/m)"]}
          rows={r.stemStations.map((s) => [fmt(s.z), fmt(s.t), fmt(Math.abs(s.Mu)), fmt(Math.abs(s.Vu)), fmt(Math.abs(s.Ms)), s.z > 0 ? fmt(s.AsReq, 0) : "—"])}
        />
        <p className="mt-3 text-xs text-slate-500">
          La carga axial del vástago se desprecia en flexión (conservador). Para cortes de varilla, usar la columna «As req.» con la longitud de desarrollo ld,b y el desfase d o 12db (AASHTO 5.10.8.1.2).
        </p>
      </Card>
    </div>
  );
}
