import ChartFrame from "../../components/ChartFrame";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Values } from "./model";

import { charts, auxiliary } from "./plotData";
const axis = { fontSize: 10, fill: "#68705f", fontFamily: "IBM Plex Mono" };
const tooltipStyle = { borderRadius: 8, border: "1px solid #111310", background: "#fffffc", fontSize: 11, boxShadow: "4px 4px 0 #c7f36b" };
const colors = ["#718e31", "#ff6038", "#766593", "#d3a509", "#9b3960", "#556b78", "#267f76", "#8a6938", "#716790", "#52594e"];
const format = new Intl.NumberFormat("es-HN", { maximumFractionDigits: 4 });
const number = (value: unknown) => typeof value === "number" ? value : null;

export function DeckPlots({group,values,readCell}:{group:string;values:Values;readCell:typeof import("./model").readCell}){
  if (group === "auxiliar") return <div className="space-y-4">
    {auxiliary.map((chart) => {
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
    {charts[group]?.filter(c=>c.series.every(([, ...cells])=>cells.some(([id,a])=>typeof readCell(id,a,values)==="number"))).map((chart) => {
      const data = chart.labels.map((label, index) => ({
        label,
        ...Object.fromEntries(chart.series.map(([name, ...addresses]) => [name, number(readCell(...addresses[index], values))])),
      })).filter(row=>chart.series.every(([key])=>{
        const value=(row as Record<string,unknown>)[key];
        return typeof value==="number" && (key!=="φVr" || value>0);
      }));
      if(!data.length)return null;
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