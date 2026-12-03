import ChartFrame from "../../components/ChartFrame";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { readCell, type Values } from "./model";

type Address = [number, string];
type Series = [string, ...Address[]];
type Chart = {
  title: string;
  unit: string;
  labels: string[];
  series: Series[];
};
const charts: Record<string, Chart[]> = {
  losa: [
    { title: "Momentos de diseño por sección", unit: "kip·ft", labels: ["Voladizo M(−)", "Apoyo M(−)", "Claro M(+)"],
      series: [["Servicio I", [7,"C5"], [8,"C5"], [9,"C5"]], ["Resistencia I", [7,"C6"], [8,"C6"], [9,"C6"]], ["Resistencia a flexión φMn", [7,"C49"], [8,"C49"], [9,"C50"]]] },
    { title: "Acero a flexión por franja de diseño", unit: "in²", labels: ["Voladizo", "Apoyo", "Claro"],
      series: [["Requerido", [7,"C20"], [8,"C20"], [9,"C20"]], ["Provisto", [7,"C22"], [8,"C22"], [9,"C22"]]] },
    { title: "Cortante ingresado para grúa 45G", unit: "kip", labels: ["Voladizo", "Apoyo", "Claro"],
      series: [["Vu", [6,"E126"], [6,"E127"], [6,"E128"]]] },
  ],
  diafragma: [
    { title: "Magnitud de momentos por combinación", unit: "kip·ft", labels: ["M(−)", "M(+)"],
      series: [["Servicio I", [1,"C78"], [1,"C79"]], ["Resistencia I", [1,"C82"], [1,"C83"]]] },
    { title: "Cortante de los casos de diafragma", unit: "kip", labels: ["M(−)", "M(+)"],
      series: [["Cortante último Vu", [2,"F63"], [3,"F61"]], ["Cortante nominal Vn", [2,"F130"], [3,"F128"]]] },
  ],
  barrera: [
    { title: "Carga transversal y resistencia nominal", unit: "kip", labels: ["Caso principal", "Caso con desarrollo"],
      series: [["Carga Ft", [4,"E121"], [4,"E184"]], ["Resistencia Rw", [4,"E120"], [4,"E183"]]] },
    { title: "Transferencia entre barrera y losa", unit: "kip/ft", labels: ["Interfaz"],
      series: [["Demanda VCT", [4,"E128"]], ["Cortante nominal Vn", [4,"E132"]]] },
    { title: "Flexión del voladizo con interacción axial", unit: "kip·ft/ft", labels: ["Voladizo"],
      series: [["Demanda Mu", [4,"E220"]], ["Resistencia ajustada", [4,"E219"]]] },
  ],
  baranda: [
    { title: "Carga transversal y resistencia nominal", unit: "kip", labels: ["Baranda"],
      series: [["Carga Ft", [5,"E191"]], ["Resistencia Rw", [5,"E190"]]] },
    { title: "Cortante de la baranda", unit: "kip", labels: ["Viga", "Poste"],
      series: [["Demanda Vu", [5,"F85"], [5,"F195"]], ["Cortante nominal Vn", [5,"F139"], [5,"F249"]]] },
  ],
};
const axis = { fontSize: 10, fill: "#68705f", fontFamily: "IBM Plex Mono" };
const tooltipStyle = { borderRadius: 8, border: "1px solid #111310", background: "#fffffc", fontSize: 11, boxShadow: "4px 4px 0 #c7f36b" };
const colors = ["#718e31", "#ff6038", "#766593", "#d3a509", "#9b3960", "#556b78", "#267f76", "#8a6938", "#716790", "#52594e"];
const format = new Intl.NumberFormat("es-HN", { maximumFractionDigits: 4 });
const number = (value: unknown) => typeof value === "number" ? value : null;

export default function BridgeDeckCharts({ group, values }: { group: string; values: Values }) {
  if (group === "auxiliar") return <div className="space-y-4">
    {[{name:"β", unit:"β", header:22, rows:[24,25,27,28,29,30,31,32,33,34]},
      {name:"θ", unit:"θ (°)", header:4, rows:[6,7,9,10,11,12,13,14,15,16]}].map((chart) => {
      const data = Array.from({length: 9}, (_, i) => {
        const col = String.fromCharCode(67 + i);
        return Object.fromEntries([["x", number(readCell(10, col + chart.header, values))],
          ...chart.rows.map((row) => [String(row), number(readCell(10, col + row, values))])]);
      }).filter((point) => point.x !== null);
      return <ChartFrame key={chart.name} title={chart.name + " en función de v/f′c"} desc="Curvas de la tabla para las deformaciones longitudinales indicadas.">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{bottom: 16, right: 12}}>
            <CartesianGrid stroke="#dfe2d7" strokeDasharray="3 3" />
            <XAxis tick={axis} dataKey="x" type="number" domain={["dataMin","dataMax"]} label={{ value: "v/f′c", position: "insideBottom", offset: -7 }} />
            <YAxis tick={axis} unit={chart.name === "θ" ? "°" : ""} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v) => typeof v === "number" ? format.format(v) : v} />
            <Legend verticalAlign="top" wrapperStyle={{fontSize: 11}} />
            {chart.rows.map((row, index) => {
              const strain = readCell(10, "B" + row, values);
              return <Line key={row} name={"εx " + (typeof strain === "number" ? strain.toPrecision(3) : String(strain))}
                dataKey={String(row)} type="linear" dot={false} isAnimationActive={false} stroke={colors[index]} strokeWidth={2} />;
            })}
          </LineChart>
        </ResponsiveContainer>
      </ChartFrame>;
    })}
  </div>;

  return <div className="space-y-4">
    {charts[group]?.map((chart) => {
      const data = chart.labels.map((label, index) => ({
        label,
        ...Object.fromEntries(chart.series.map(([name, ...addresses]) => [name, number(readCell(...addresses[index], values))])),
      }));
      return <ChartFrame key={chart.title} title={chart.title} desc={"Unidad de la ordenada · " + chart.unit}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid stroke="#dfe2d7" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={axis} />
            <YAxis width={65} unit={" " + chart.unit} tick={axis} />
            <ReferenceLine y={0} stroke="#111310" />
            <Tooltip contentStyle={tooltipStyle} formatter={(v) => typeof v === "number" ? format.format(v) + " " + chart.unit : v} />
            <Legend verticalAlign="top" height={30} wrapperStyle={{fontSize: 11}} />
            {chart.series.map(([name], index) => <Bar key={name} dataKey={name} fill={colors[index]} isAnimationActive={false} />)}
          </BarChart>
        </ResponsiveContainer>
      </ChartFrame>;
    })}
  </div>;
}