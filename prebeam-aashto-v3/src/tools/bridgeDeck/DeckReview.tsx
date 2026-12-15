import { shearChecks } from "./engine";
import { readCell, type Values } from "./model";

const fmt=(v:number)=>v.toFixed(3);
const warnings:Record<string,string>={
  losa:"Las franjas usan la separación en pies. Los momentos y cortantes son entradas externas. Actualízalos al cambiar la geometría o las cargas. Para el acero de distribución se supone refuerzo principal perpendicular al tráfico y se usa la luz libre como referencia. Verifica la luz efectiva del proyecto.",
  diafragma:"El cortante usa los materiales de Diseño Diafragma. Verifica las acciones externas, el ángulo θ y el factor β en cada sección.",
  barrera:"La comparación de Rw con Ft es parcial. Revisa extremos, anclaje, transferencia a la losa y combinaciones de impacto. No acredita un nivel de contención ni ensayos MASH.",
  baranda:"El modelo de muro continuo no verifica el sistema de postes y travesaños. El espaciamiento de postes solo afecta al peso propio. Revisa el mecanismo de impacto por separado. Para los estribos de viga y poste se conservan 40 ksi.",
  auxiliar:"Los valores de εx y v/f′c se ingresan aquí. Las tablas de consulta no sustituyen los valores de θ y β introducidos en cada sección."
};

export function DeckReview({group,values}:{group:string;values:Values}){
  return <div className="mb-4 space-y-3">
    <div className="rounded-lg border border-[#e0cc92] bg-[#fff8df] px-4 py-3 text-xs leading-relaxed text-[#644710]">
      <strong>Requiere revisión · </strong>{warnings[group]}
    </div>
    {group==="barrera" && <dl className="card divide-y divide-[#dadfd2] px-4">
      {[["Carga transversal · parcial","E122"],["Transferencia a la losa","E145"],["Desarrollo de barras · parcial","E185"],["Interacción axial y flexión","E221"]].map(([label,a])=>{
        const value=String(readCell(4,a,values));
        return <div key={a} className="flex flex-wrap justify-between gap-2 py-3 text-xs">
          <dt>{label} · {a}</dt><dd className={value.startsWith("No")?"font-bold text-red-800":"font-semibold"}>{value}</dd>
        </div>;
      })}
    </dl>}
    {group==="losa" && <div className="grid grid-cols-2 gap-3">
      {["C94","C95"].map((a,i)=><div className="card p-4" key={a}>
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600">Franja {i?"negativa":"positiva"}</p>
        <p className="font-mono text-lg font-semibold">{fmt(Number(readCell(6,a,values)))} ft</p>
        <p className="font-mono text-xs text-slate-600">{i?"(48 + 3 S) / 12":"(26 + 6.6 S) / 12"}</p>
      </div>)}
    </div>}
    {shearChecks(values).filter(c=>c.group===group).map(c=>
      <article key={c.name} className="card overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-2 bg-[#191c16] px-4 py-3 text-sm font-bold text-white">
          <h3>Cortante · {c.name}</h3>
          <span className={"rounded px-2 py-1 text-xs "+(c.issues.length?"bg-red-100 text-red-900":c.spacing && c.checkMin?"bg-[#c7f36b] text-[#191c16]":"bg-amber-100 text-amber-900")}>{c.status}</span>
        </header>
        <div className="p-4">
          <dl className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-3">
            {[
              ["S provista / máx.",(c.spacing?fmt(c.spacing):"—")+" / "+fmt(c.limit)+" in"],
              ["Av provisto",fmt(c.provided)+" in²"],
              ["Av requerido",c.spacing?fmt(c.required)+" in²":"—"],
              ["Av mínimo",!c.spacing?"—":c.checkMin?fmt(c.minimum)+" in²":"Revisar"],
              ["Demanda Vu",fmt(c.demand)+" kip"],
              ["Resistencia φVn",c.resistance===null?"—":fmt(c.resistance)+" kip"],
            ].map(([label,v])=><div key={label}><dt className="text-slate-600">{label}</dt><dd className="mt-1 font-mono font-semibold">{v}</dd></div>)}
          </dl>
          {!!c.issues.length && <p className="mt-3 text-xs font-semibold text-red-800">{c.issues.join(" · ")}</p>}
          <p className="mt-3 border-t border-[#dadfd2] pt-2 text-xs text-slate-600">Av por separación · {c.spacing?"S":"Ingresa S"} en F{c.row} · φ = 0.90 · Estribos verticales</p>
        </div>
      </article>)}
  </div>;
}
