import { chartData } from "../chartData";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AbutmentInput, AbutmentResult } from "../engine/abutment";
import { Card } from "./ui";

const COLORS = ["#0284c7", "#dc2626", "#16a34a", "#9333ea"];
const axis = { fontSize: 11, fill: "#475569" };

function Frame({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <Card title={title} subtitle={subtitle}>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">{children as React.ReactElement}</ResponsiveContainer>
      </div>
    </Card>
  );
}

export function Charts({ input: i, result: r }: { input: AbutmentInput; result: AbutmentResult }) {
  return <AbutmentPlots data={chartData(i,r)} Lt={i.Lt} toeDiagram={r.toeDiagram} qa={i.qa} Lh={r.Lh} heelDiagram={r.heelDiagram} combos={r.combos}/>;
}
export function AbutmentPlots({data,Lt,toeDiagram,qa,Lh,heelDiagram,combos}:{
  data:ReturnType<typeof chartData>;Lt:number;toeDiagram:AbutmentResult["toeDiagram"];qa:number;Lh:number;heelDiagram:AbutmentResult["heelDiagram"];
  combos:Pick<AbutmentResult["combos"][number],"def">[]
}){
  const { pData, stem, stemAs, ratios, contrib, earth } = data;
  return (
    <div className="grid gap-5 xl:grid-cols-2 print:grid-cols-1 [&>section]:break-inside-avoid">
      <Frame title="Presión de contacto bajo la zapata" subtitle="kPa vs. distancia desde la puntera, por combinación">
        <AreaChart data={pData} margin={{ left: 0, right: 16, top: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="x" tick={axis} label={{ value: "x (m)", position: "insideBottomRight", offset: -2, fontSize: 11 }} />
          <YAxis tick={axis} />
          <Tooltip />
          <Legend />
          {combos.map((c, k) => <Area key={c.def.id} dataKey={c.def.id} name={c.def.name.split(" (")[0]} stroke={COLORS[k]} fill={COLORS[k]} fillOpacity={0.08} type="linear" dot={false} />)}
          <ReferenceLine y={qa} stroke="#0f172a" strokeDasharray="5 4" label={{ value: "qa", fontSize: 11, position: "insideTopRight" }} />
        </AreaChart>
      </Frame>

      <Frame title="Relaciones demanda / capacidad" subtitle="Valores ≤ 1.00 cumplen (excentricidad, deslizamiento, capacidad portante)">
        <BarChart data={ratios} margin={{ left: 0, right: 16, top: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="name" tick={axis} />
          <YAxis tick={axis} />
          <Tooltip />
          <Legend />
          <ReferenceLine y={1} stroke="#dc2626" strokeDasharray="5 4" />
          <Bar dataKey="Excentricidad" fill="#0284c7" />
          <Bar dataKey="Deslizamiento" fill="#f59e0b" />
          <Bar dataKey="Capacidad portante" fill="#16a34a" />
        </BarChart>
      </Frame>

      <Frame title="Vástago · momento y cortante factorizados" subtitle="Envolvente de combinaciones de resistencia; z = profundidad desde la corona">
        <ComposedChart data={stem} margin={{ left: 0, right: 16, top: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="z" tick={axis} label={{ value: "z (m)", position: "insideBottomRight", offset: -2, fontSize: 11 }} />
          <YAxis yAxisId="m" tick={axis} label={{ value: "kN·m/m", angle: -90, position: "insideLeft", fontSize: 11 }} />
          <YAxis yAxisId="v" orientation="right" tick={axis} label={{ value: "kN/m", angle: 90, position: "insideRight", fontSize: 11 }} />
          <Tooltip />
          <Legend />
          <Line yAxisId="m" dataKey="Mu" stroke="#dc2626" strokeWidth={2} dot={false} name="Mu" />
          <Line yAxisId="m" dataKey="Ms" stroke="#f59e0b" strokeWidth={2} strokeDasharray="5 3" dot={false} name="M servicio" />
          <Line yAxisId="v" dataKey="Vu" stroke="#2563eb" strokeWidth={2} dot={false} name="Vu" />
        </ComposedChart>
      </Frame>

      <Frame title="Vástago · acero requerido vs. provisto" subtitle="mm²/m en la cara posterior; el armado se dimensiona en la base">
        <LineChart data={stemAs} margin={{ left: 0, right: 16, top: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="z" tick={axis} />
          <YAxis tick={axis} />
          <Tooltip />
          <Legend />
          <Line dataKey="req" name="As requerido" stroke="#dc2626" strokeWidth={2} dot={{ r: 3 }} />
          <Line dataKey="prov" name="As provisto (base)" stroke="#16a34a" strokeWidth={2} strokeDasharray="6 4" dot={false} />
        </LineChart>
      </Frame>

      <Frame title="Talón · momento y cortante" subtitle={`Combinación gobernante; x desde la cara del vástago (Lh = ${Lh.toFixed(2)} m)`}>
        <ComposedChart data={heelDiagram.map((d) => ({ x: +d.x.toFixed(2), M: +d.M.toFixed(1), V: +d.V.toFixed(1) }))} margin={{ left: 0, right: 16, top: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="x" tick={axis} />
          <YAxis tick={axis} />
          <Tooltip />
          <Legend />
          <ReferenceLine y={0} stroke="#0f172a" />
          <Area dataKey="M" name="M (kN·m/m)" stroke="#9333ea" fill="#9333ea" fillOpacity={0.15} />
          <Line dataKey="V" name="V (kN/m)" stroke="#2563eb" strokeWidth={2} dot={false} />
        </ComposedChart>
      </Frame>

      <Frame title="Puntera · momento y cortante" subtitle={Lt > 0 ? "Combinación gobernante; x desde la punta" : "Sin puntera"}>
        <ComposedChart data={toeDiagram.map((d) => ({ x: +d.x.toFixed(2), M: +d.M.toFixed(1), V: +d.V.toFixed(1) }))} margin={{ left: 0, right: 16, top: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="x" tick={axis} />
          <YAxis tick={axis} />
          <Tooltip />
          <Legend />
          <ReferenceLine y={0} stroke="#0f172a" />
          <Area dataKey="M" name="M (kN·m/m)" stroke="#0d9488" fill="#0d9488" fillOpacity={0.15} />
          <Line dataKey="V" name="V (kN/m)" stroke="#2563eb" strokeWidth={2} dot={false} />
        </ComposedChart>
      </Frame>

      <Frame title="Empuje lateral sobre el plano virtual" subtitle="Presión horizontal (kPa) vs. profundidad desde la superficie del relleno">
        <AreaChart data={earth} margin={{ left: 0, right: 16, top: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="z" tick={axis} label={{ value: "z (m)", position: "insideBottomRight", offset: -2, fontSize: 11 }} />
          <YAxis tick={axis} />
          <Tooltip />
          <Legend />
          <Area dataKey="Tierra" stackId="1" stroke="#b45309" fill="#f59e0b" fillOpacity={0.4} name="Tierra EH" />
          <Area dataKey="LS" stackId="1" stroke="#ea580c" fill="#fb923c" fillOpacity={0.4} name="Sobrecarga LS" />
        </AreaChart>
      </Frame>

      <Frame title="Aporte de cada carga · Resistencia Ia" subtitle="Momentos respecto a la punta de la puntera (kN·m/m)">
        <BarChart data={contrib} margin={{ left: 0, right: 16, top: 10, bottom: 40 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="name" tick={{ ...axis, fontSize: 9 }} interval={0} angle={-30} textAnchor="end" height={70} />
          <YAxis tick={axis} />
          <Tooltip />
          <Legend verticalAlign="top" />
          <Bar dataKey="Resistente" fill="#16a34a" />
          <Bar dataKey="Volcante" fill="#dc2626" />
        </BarChart>
      </Frame>
    </div>
  );
}
