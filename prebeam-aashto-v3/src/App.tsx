import { useEffect, useRef, useState } from "react";
import { MoveDown } from "lucide-react";
import { findTool } from "./tools/registry";

const TOOL_KEY = "prebeam-tool";
import brandMark from "../portal/prebeam.svg";
function Logo() { return <img src={brandMark} alt="" className="h-10 w-10" />; }
function loadToolId(): string {
  try { return findTool(localStorage.getItem(TOOL_KEY)).id; } catch { return findTool(null).id; }
}

export default function App() {
  const [toolId] = useState<string>(loadToolId);
  const heroRef = useRef<HTMLElement>(null);
  const tool = findTool(toolId);
  const Tool = tool.Component;
  useEffect(() => {
    try { localStorage.setItem(TOOL_KEY, tool.id); } catch { /* storage no disponible */ }
    const active=document.querySelector<HTMLElement>('.tool-switch [aria-current="page"]');
    if(active && active.parentElement){
      const bar=active.parentElement;
      bar.scrollLeft=active.offsetLeft-(bar.clientWidth-active.offsetWidth)/2;
    }
    document.title = `PreBeam · ${tool.title}`;
  }, [tool]);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const p = Math.min(1, window.scrollY / 380);
      heroRef.current?.style.setProperty("--hero-progress", String(p));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update(); window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);

  return <div className="min-h-screen">
    <header ref={heroRef} className="app-hero no-print">
      <div className="relative z-10 mx-auto max-w-[1800px] px-5 py-5 lg:px-8">
        <div className="flex items-center justify-between gap-2 border-b border-white/20 pb-4">
          <div className="flex items-center gap-3"><Logo />
            <div><div className="text-sm font-black tracking-[-.03em]">PREBEAM<sup className="ml-1 text-[8px]">®</sup></div>
              <div className="hidden min-[440px]:block font-mono text-[8px] uppercase tracking-[.18em] text-white/55">Structural engineering tools</div></div>
          </div>
          <div className="tool-meta flex items-center justify-end gap-2 sm:gap-5 font-mono text-[9px] uppercase tracking-[.12em] text-white/65">
            <span className="hidden sm:inline">{(tool.id==="aashto-elastomeric-bearing" || tool.id==="bridge-abutment")?"AASHTO LRFD":"ACI 318"}</span><span className="hidden md:inline">{tool.id==="bridge-abutment"?"kN · m · MPa":"Kip · Ft · In"}</span>
            <a className="catalog-return" href="/"><span aria-hidden="true">←</span> Volver al catálogo</a>
          </div>
        </div>
        <div className="grid items-end gap-7 pb-7 pt-7 lg:grid-cols-[minmax(0,1fr)_390px] lg:pb-9 lg:pt-8">
          <div className="hero-word">
            <div className="hero-enter mb-3 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[.18em] text-[#c7f36b]">
              <span className="h-2 w-2 rotate-45 bg-[#c7f36b]" />PreBeam · {tool.group}
            </div>
            <h1 className="hero-enter max-w-5xl text-[clamp(47px,6.4vw,102px)] font-black uppercase leading-[.82] tracking-[-.075em] text-[#f7f7ef]">
              PRE<span className="text-[#c7f36b]">BEAM</span>
            </h1>
            <div className="hero-enter-delay mt-5 max-w-3xl">
              <p className="text-base font-bold tracking-[-.025em] text-white sm:text-lg">{tool.title}</p>
              <p className="mt-1.5 max-w-2xl text-[11px] leading-relaxed text-white/55 sm:text-xs">{tool.summary}</p>
            </div>
          </div>
        </div>
      </div>
      <svg className="hero-beam pointer-events-none absolute bottom-[16%] right-[4%] z-[1] hidden w-[38vw] opacity-90 lg:block" viewBox="0 0 600 180" aria-hidden="true">
        <path d="M20 120h560" stroke="#111310" strokeWidth="14" />
        <path className="beam-flow" d="M20 120h560" stroke="#f7f7ef" strokeWidth="2" strokeDasharray="18 16" />
        {[70,180,290,400,510].map((x) => <g key={x}><path d={`M${x} 120v45`} stroke="#111310" strokeWidth="5" /><path d={`m${x-20} 165 20 12 20-12`} fill="none" stroke="#111310" strokeWidth="4" /></g>)}
        <path d="m25 90 80-55m40 55 80-55m40 55 80-55m40 55 80-55" stroke="#111310" strokeWidth="3" />
      </svg>
      <div className="absolute bottom-3 left-5 z-10 hidden items-center gap-2 font-mono text-[8px] uppercase tracking-[.15em] text-white/40 lg:flex"><MoveDown className="h-3 w-3" />Desplaza para calcular</div>
    </header>
    <Tool key={tool.id} />
    <footer className="no-print border-t border-[#c8cbbf] bg-[#e8eae1] px-5 py-7">
      <div className="mx-auto flex max-w-[1800px] flex-wrap items-end justify-between gap-4">
        <div><div className="text-sm font-black tracking-[-.03em]">PREBEAM®</div>
          <p className="mt-1 max-w-2xl text-[10px] leading-relaxed text-slate-500">Herramientas de apoyo para vigas pretensadas. Los resultados deben ser revisados por el ingeniero responsable.</p></div>
        <p className="font-mono text-[9px] uppercase tracking-[.08em] text-slate-500">{tool.id==="bridge-abutment"?"Referencia · AASHTO LRFD Bridge Design Specifications":"Referencia · ACI 318-19 Building Code Requirements for Structural Concrete"}</p>
      </div>
    </footer>
  </div>;
}
