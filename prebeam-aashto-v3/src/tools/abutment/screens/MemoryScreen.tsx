import {Charts} from "../components/Charts";
import {memory} from "../memory";
import type {AbutmentInput,AbutmentResult} from "../engine/abutment";
import katex from "katex";
import "katex/dist/katex.min.css";

const formulas:Record<string,string>={"Lh":"L_h=B-L_t-t_{bot}","H'":"H'=h_f+h_s+L_h\\tan\\beta","Pa":"P_a=\\frac12 K_a\\gamma H'^2","FS volcamiento":"FS_v=\\frac{\\sum M_r}{\\sum M_o}","FS deslizamiento":"FS_d=\\frac{\\mu\\sum V+R_p}{\\sum H}","Ka (Rankine)":"K_a=\\cos\\beta\\,\\frac{\\cos\\beta-\\sqrt{\\cos^2\\beta-\\cos^2\\phi}}{\\cos\\beta+\\sqrt{\\cos^2\\beta-\\cos^2\\phi}}","Ka (Coulomb, θ = 90°)":"K_a=\\frac{\\cos^2\\phi}{\\cos\\delta\\left(1+\\sqrt{\\frac{\\sin(\\phi+\\delta)\\sin(\\phi-\\beta)}{\\cos\\delta\\cos\\beta}}\\right)^2}"};
const labels: Record<string,string> = {
  Lh: "Longitud del talón", "H'": "Altura del plano virtual", Pa: "Empuje activo",
  "Ka (Rankine)": "Coeficiente activo · Rankine", "Ka (Coulomb, θ = 90°)": "Coeficiente activo · Coulomb",
  "FS volcamiento": "Seguridad al volcamiento", "FS deslizamiento": "Seguridad al deslizamiento"
};

function Calculation({line}:{line:string}) {
  const key=Object.keys(formulas).find(k=>line.startsWith(k+" = "));
  if(!key) {
    const steps=line.split(/ · (?=[^·]+? = )| → |; (?=[^;]+? = )/);
    return <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2 py-3 text-sm leading-relaxed tabular-nums">
      {steps.map((step,n)=><span className="min-w-0 break-words" key={n}>{step}</span>)}
    </div>;
  }
  const steps=line.slice(key.length+3).split(" = ").slice(1);
  const answer=steps.pop();
  return <div className="grid gap-x-6 gap-y-3 py-4 lg:grid-cols-[minmax(0,1fr)_auto]">
    <div className="min-w-0"><h4 className="mb-2 text-sm font-semibold">{labels[key]}</h4>
      <div className="overflow-x-auto py-1" dangerouslySetInnerHTML={{__html:katex.renderToString(formulas[key])}}/>
      {steps.length>0 && <p className="mt-2 text-sm text-slate-600">Sustitución · {steps.join(" = ")}</p>}
    </div>
    <div className="self-center justify-self-start rounded-lg bg-[#eef5da] px-4 py-2">
      <span className="block text-xs font-medium text-slate-600">Resultado</span>
      <strong className="tabular-nums">{answer}</strong>
    </div>
  </div>;
}

export function MemoryScreen({input,result}:{input:AbutmentInput;result:AbutmentResult}){
  return <article className="min-w-0 space-y-6">
    <header><h2 className="text-2xl font-bold">Memoria de cálculo</h2>
      <p className="mt-1 text-sm text-slate-600">{input.projectName} · {input.date}</p></header>
    {memory(input,result).map(section=><section key={section.title} className="rounded-xl border bg-white">
      <h3 className="rounded-t-xl bg-ink px-5 py-3 text-sm font-bold text-white">{section.title}</h3>
      <div className="divide-y px-5">{section.lines.map((line,n)=><Calculation key={n} line={line}/>)}</div>
    </section>)}
    <section className="min-w-0 space-y-4"><h3 className="text-xl font-bold">Gráficas de cálculo</h3>
      <Charts input={input} result={result}/></section>
  </article>;
}
