import { dateLong, num, SheetBuilder, yesNo } from "../../lib/excelCommon";
import type { Cell, Sheet } from "../../lib/xlsx";
import type { BearingInputs, BearingResult } from "./engine";
import type { DesignOutcome } from "./design";
import { buildMemoria } from "./memoria";

const inputs: [string, [keyof BearingInputs, string, string?][]][] = [
  ["Identificación y condiciones", [
    ["project","Proyecto"],
    ["element","Elemento"],
    ["author","Calculó"],
    ["method","Método AASHTO"],
    ["fixity","Condición de apoyo"],
    ["deckJoints","Juntas de tablero"],
  ]],
  ["Reacciones y factores", [
    ["PDC","Carga permanente estructural","kip"],
    ["PDW","Carga permanente adicional","kip"],
    ["PLL","Carga viva con incremento dinámico","kip"],
    ["PLLnoIM","Carga viva sin incremento dinámico","kip"],
    ["Pmin","Carga permanente mínima","kip"],
    ["gDC","Factor de carga DC"],
    ["gDW","Factor de carga DW"],
    ["gLL","Factor de carga LL"],
  ]],
  ["Propiedades del elastómero", [
    ["hardness","Dureza","Shore A"],
    ["G","Módulo de cortante nominal","ksi"],
    ["Gtol","Tolerancia del módulo","%"],
    ["epsFactor","Factor de no linealidad axial"],
    ["epsTL","Deformación axial por carga total","in/in"],
    ["epsLL","Deformación axial por carga viva","in/in"],
  ]],
  ["Dimensiones y refuerzo", [
    ["L","Longitud paralela a la viga","in"],
    ["W","Ancho transversal","in"],
    ["hri","Espesor de capa interna","in"],
    ["nInt","Número de capas internas"],
    ["hre","Espesor de cubierta","in"],
    ["hs","Espesor de placa de acero","in"],
    ["Fy","Fluencia del acero","ksi"],
    ["Lmax","Longitud disponible","in"],
    ["Wmax","Ancho disponible","in"],
  ]],
  ["Movimientos y temperatura", [
    ["Lexp","Longitud de dilatación","ft"],
    ["alpha","Coeficiente de expansión térmica","10⁻⁶/°F"],
    ["Tmax","Temperatura máxima","°F"],
    ["Tmin","Temperatura mínima","°F"],
    ["Tset","Temperatura de instalación","°F"],
    ["epsCS","Acortamiento por fluencia y retracción","in/in"],
    ["dExtra","Movimiento constructivo adicional","in"],
    ["subFactor","Factor de flexibilidad de la subestructura"],
    ["dTrans","Movimiento transversal","in"],
    ["Hbr","Fuerza de frenado","kip"],
    ["gTU","Factor de movimiento térmico"],
  ]],
  ["Rotaciones y asiento", [
    ["thPerm","Rotación permanente transversal","rad"],
    ["thLL","Rotación transversal por carga viva","rad"],
    ["thTol","Tolerancia transversal","rad"],
    ["slopePct","Pendiente del asiento","%"],
    ["bevel","Placa biselada"],
    ["thPermZ","Rotación permanente longitudinal","rad"],
    ["thLLZ","Rotación longitudinal por carga viva","rad"],
    ["thTolZ","Tolerancia longitudinal","rad"],
  ]],
  ["Anclaje", [
    ["Hext","Fuerza horizontal externa","kip"],
    ["anchorGrade","Grado del anclaje"],
    ["anchorDia","Diámetro de anclaje","in"],
    ["anchorQty","Cantidad de anclajes"],
    ["threadsInShear","Rosca en el plano de corte"],
  ]],
];

function quantity(value: number): Cell {
  if (!Number.isFinite(value)) return {v:value===Infinity?"∞":"—",s:"textC"};
  if (value!==0 && Math.abs(value)<0.001) return {v:value,s:"text"};
  return num(value,Number.isInteger(value)?"int":"n4");
}

export function buildBearingSheets(res:BearingResult, design:DesignOutcome|null):Sheet[] {
  const {inp}=res;
  const subtitle=[inp.project,inp.element,"Método "+res.method].filter(Boolean).join(" · ");
  function sheet(cols:number,title:string) {
    const b=new SheetBuilder(cols);
    b.title("PreBeam · "+title);
    b.muted(subtitle);
    b.blank();
    return b;
  }
  const summary=sheet(4,"Apoyos elastoméricos");
  summary.band("Proyecto");
  summary.kv("Proyecto",inp.project || "—");
  summary.kv("Elemento",inp.element || "—");
  summary.kv("Calculó",inp.author || "—");
  summary.kv("Fecha de exportación",dateLong());
  summary.kv("Norma","AASHTO LRFD §14.7");
  summary.band("Estado del diseño");
  summary.kv("Resultado global",{v:res.allOk?"CUMPLE":"NO CUMPLE",s:res.allOk?"ok":"fail"});
  summary.kv("Verificación gobernante",res.governing?.label || "—");
  summary.kv("Relación demanda / capacidad",quantity(res.util));
  summary.band("Resultados generales");
  summary.head("Parámetro","Valor","Unidad","Descripción");
  summary.kv("Dimensiones",res.geom.label,"","Longitud × ancho × altura");
  summary.kv("Carga total de servicio",num(res.loads.PTL),"kip");
  summary.kv("Esfuerzo de compresión",num(res.loads.sTL,"n3"),"ksi");
  summary.kv("Movimiento de diseño",num(res.movement.dS,"n3"),"in");
  summary.kv("Fuerza horizontal",num(res.movement.H),"kip");
  for(const warning of res.warnings)summary.note(warning);
  const data=sheet(3,"Datos de entrada");
  data.head("Parámetro","Valor","Unidad");
  for(const [group,fields] of inputs){
    data.band(group);
    for(const [key,label,unit] of fields){
      const v=inp[key];
      const display=typeof v==="number"?quantity(v):typeof v==="boolean"?yesNo(v):key==="fixity"?(v==="fixed"?"Fijo":"Móvil"):v || "—";
      data.add([{v:label,s:"label"},display,{v:unit || "—",s:"textC"}]);
    }
  }
  const checks=sheet(8,"Verificaciones del apoyo");
  checks.head("Grupo","Verificación","Referencia","Demanda","Capacidad","Unidad","D/C","Estado");
  for(const c of res.checks){
    checks.add([{v:c.group,s:"label"},{v:c.label,s:"wrap"},c.clause,quantity(c.demand),quantity(c.capacity),c.unit || "—",numFiniteRatio(c.dc),
      {v:c.advisory?(c.ok?"Informativo · cumple":"Informativo · revisar"):(c.ok?"Cumple":"No cumple"),s:c.advisory?"info":c.ok?"ok":"fail"}]);
    checks.heights[checks.next-1]=30;
  }
  const memory=sheet(2,"Memoria de cálculo");
  for(const section of buildMemoria(res)){
    memory.band(section.title);
    for(const step of section.steps){
      memory.head(step.title,"AASHTO "+step.clause);
      for(const [label,value] of [["Ecuación",step.eq],["Sustitución",step.sub],["Resultado",step.res]]){
        const row=memory.add([{v:label,s:"label"},{v:value,s:"wrap"}]);
        memory.heights[row]=20*Math.max(1,Math.ceil(value.length/80));
      }
    }
  }
  const candidates=sheet(8,"Diseño automático");
  candidates.head("Método","L (in)","W (in)","H (in)","Capas internas","hri (in)","hs (in)","D/C");
  for(const c of design?.candidates || [])candidates.add([c.method,num(c.L),num(c.W),num(c.H,"n3"),num(c.nInt,"int"),num(c.hri,"n3"),num(c.hs,"n4"),numFiniteRatio(c.util)]);
  if(!design?.candidates.length)candidates.note(design?"Sin candidatos que cumplan las condiciones.":"Ejecuta el diseño automático para incluir los candidatos en esta hoja.");
  return [
    summary.toSheet("Resumen",{widths:[38,52,13,48]}),
    data.toSheet("Datos de entrada",{widths:[50,43,18],freeze:{rows:4}}),
    checks.toSheet("Verificaciones",{widths:[18,54,22,16,16,12,14,26],freeze:{rows:4},autoFilter:"A4:H"+(checks.next-1)}),
    memory.toSheet("Memoria",{widths:[44,100],freeze:{rows:2}}),
    candidates.toSheet("Diseño",{widths:[18,16,16,16,19,16,16,14],freeze:{rows:4}})
  ];
}

function numFiniteRatio(value:number):Cell {
  return Number.isFinite(value)?num(value,"n3"):quantity(value);
}
