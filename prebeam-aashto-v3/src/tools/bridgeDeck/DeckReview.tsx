import {external, impactReview, scope} from "./impact";
import { shearChecks } from "./engine";
import { readCell, type Values } from "./model";

const fmt=(v:number)=>v.toFixed(3);
const warnings:Record<string,string>={
  losa:external+" La distribución supone acero principal perpendicular al tránsito.",
  diafragma:"El cortante usa los materiales de Diseño Diafragma. Verifica las acciones externas, el ángulo θ y el factor β en cada sección.",
  auxiliar:"Los valores de εx y v/f′c se ingresan aquí. Las tablas de consulta no sustituyen los valores de θ y β introducidos en cada sección."
};

export function DeckReview({group,values}:{group:string;values:Values}){
  const impact=group==="barrera"||group==="baranda"?impactReview(group==="barrera"?4:5,values):null;
  const alert=(v:string)=>/(No cumple|Altura insuficiente|Revisar|Ampliar)/.test(v);
  return <div className="mb-4 space-y-3">
    {impact && <article className="card overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-2 bg-[#191c16] px-4 py-3 text-sm font-bold text-white">
        <h3>Impacto transversal · {impact.level}</h3>
        <span className={"rounded px-2 py-1 text-xs "+(impact.status==="No cumple"?"bg-red-100 text-red-900":"bg-amber-100 text-amber-900")}>{impact.status}</span>
      </header>
      <dl className="divide-y divide-[#dadfd2] px-4">
        {[...impact.checks,...impact.connection].map(([label,v])=><div key={label} className="flex flex-wrap justify-between gap-2 py-3 text-xs">
          <dt>{label}</dt><dd className={alert(v)?"font-bold text-red-800":"font-mono font-semibold"}>{v}</dd>
        </div>)}
      </dl>
      <div className="border-t border-[#dadfd2] bg-[#f5f6ef] p-4 text-xs">
        <h4 className="font-bold">Voladizo · combinaciones de carga</h4>
        <p className="mt-1 text-slate-600">Casos 1 y 2 de Evento extremo II y caso 3 de Resistencia I. Momentos en kip·ft/ft.</p>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          {impact.cases.map(([label,m,r,status])=><div key={label} className="rounded-lg border border-[#dadfd2] bg-white p-3">
            <dt className="font-bold">{label}</dt>
            <dd className="my-2 grid grid-cols-2 gap-2">
              <span>Mu<strong className="block font-mono">{m}</strong></span>
              <span>Resistencia<strong className="block font-mono">{r}</strong></span>
            </dd>
            <dd className={alert(status)?"font-bold text-red-800":"text-slate-700"}>{status}</dd>
          </div>)}
        </dl>
        <details className="my-3">
          <summary className="cursor-pointer font-bold">Fuerzas, factores e interacción</summary>
          {impact.detail.map(([label,v])=><p key={label} className="mt-2">{label} · {v}</p>)}
        </details>
        <p>Si un caso está pendiente, completa la geometría, las reacciones y los momentos sin factorar en Modelo y datos.</p>
        <p className="mt-2 text-slate-600">{external}</p>
      </div>
    </article>}
    <div className="rounded-lg border border-[#e0cc92] bg-[#fff8df] px-4 py-3 text-xs leading-relaxed text-[#644710]">
      <strong>Requiere revisión · </strong>{impact?impact.note+" "+scope:warnings[group]}
      {group==="losa" && <p className="mt-2 font-semibold">
        {readCell(6,"E149",values)} · {readCell(6,"E148",values)} · {fmt(Number(readCell(6,"E147",values)))} ft
      </p>}
    </div>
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
