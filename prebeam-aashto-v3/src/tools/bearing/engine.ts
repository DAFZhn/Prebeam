/**
 * Motor de cálculo · Apoyos elastoméricos reforzados con acero (neopreno laminado)
 * AASHTO LRFD Bridge Design Specifications, Art. 14.7.5 (Método B) y 14.7.6 (Método A), 14.8 (anclaje).
 *
 * Unidades (iguales al resto de PreBeam): kip, in, ksi; temperatura en °F; luces de dilatación en ft; ángulos en rad.
 * Módulo puro: sin React, sin DOM. Se alimenta con las reacciones de la viga AASHTO (ver fromAashto.ts).
 *
 * Alcance: apoyos rectangulares laminados (todas las capas internas iguales, dos capas de cubierta).
 * Fuera de alcance: apoyos circulares, almohadillas simples (PEP), fibra de vidrio, algodón, apoyos de deslizamiento (PTFE),
 * pandeo a nivel de resistencia / sismo (Extreme Event) y diseño de la placa de asiento.
 *
 * NOTA DE VERIFICACIÓN: la numeración de subartículos del Método B cambió entre las ediciones 2007 y 2009+.
 * Los coeficientes están centralizados en LIM para poder ajustarlos a la edición vigente del proyecto.
 */

/* ------------------------------------------------------------------ */
/* Tipos y catálogos                                                   */
/* ------------------------------------------------------------------ */

export type BearingMethod = "A" | "B";
export type Fixity = "free" | "fixed";
export type Hardness = 50 | 60 | 70;
export type AnchorGrade = "F1554-36" | "F1554-55" | "F1554-105" | "A307" | "A325";
export type CheckGroup = "Compresión" | "Corte" | "Rotación" | "Estabilidad" | "Refuerzo" | "Servicio" | "Geometría" | "Anclaje";

/** Módulo de cortante a 73 °F por dureza Shore A (Tabla 14.7.5.2-1 / 14.7.6.2-1), fluencia a 25 años y κ de rigidez a compresión */
export const HARDNESS: Record<Hardness, { Gmin: number; Gmax: number; creep: number; kappa: number }> = {
  50: { Gmin: 0.095, Gmax: 0.13, creep: 0.25, kappa: 0.75 },
  60: { Gmin: 0.13, Gmax: 0.2, creep: 0.35, kappa: 0.6 },
  70: { Gmin: 0.2, Gmax: 0.3, creep: 0.45, kappa: 0.55 },
};

/** Calibres usuales de placas de acero (in) */
export const STEEL_GAUGES = [0.0747, 0.1046, 0.1196, 0.1345, 0.1793, 0.25];

import { ANCHOR_GRADES, checkAnchorage, horizontalDefaults, validateHorizontal } from "./anchorage";
export { ANCHOR_GRADES, connectionNote, horizontalDefaults } from "./anchorage";

/** Coeficientes normativos centralizados (verificar contra la edición de AASHTO LRFD vigente en el proyecto) */
export const LIM = {
  A: {
    sigmaMax: 1.25, // ksi, laminado (14.7.6.3.2)
    sigmaGS: 1.25, // σs ≤ 1.25·G·S
    fixedBoost: 1.1, // +10 % si se impide la deformación por cortante
    strainMax: 0.07, // ε instantánea por capa, servicio sin IM (14.7.6.3.3)
    uplift: 0.5, // σs ≥ 0.5·G·S·(L/hri)²·θ/n (14.7.6.3.5)
    slender: 1 / 3, // H ≤ L/3 y W/3 (14.7.6.3.6)
    sOverN: { limit: 22, many: 20, square: 16 }, // 14.7.6.1 y recomendaciones C14.7.6.1
  },
  B: {
    free: { max: 1.6, gs: 1.66, ll: 0.66 }, // 14.7.5.3.2-1/2
    fixed: { max: 1.75, gs: 2.0, ll: 1.0 }, // 14.7.5.3.2-3/4
    axialStaticMax: 3,
    gammaMax: 5.0, // γ total ≤ 5.0
    cyAmp: 1.75, // amplificación de componentes cíclicas
    Da: 1.4, // rectangular
    Dr: 0.5, // rectangular
    uplift: 1.0, // σs ≥ 1.0·G·S·(θ/n)(B/hri)²
    edge: { c: 2.25, k: 0.167 }, // σs ≤ 2.25·G·S[1 − 0.167(θ/n)(B/hri)²] (apoyos fijos)
  },
  common: {
    dFth: 24, // ksi, umbral de fatiga categoría A
    hsMin: 0.0625, // in, espesor mínimo de placa
    cover: 0.7, // hre ≤ 0.7·hri
    bulk: 450, // ksi, módulo volumétrico del elastómero
    gTolDefault: 15, // % tolerancia de G (M251)
    jointLL: 0.125, // in, deflexión relativa admisible por carga viva en juntas
  },
} as const;

export interface BearingInputs extends Partial<typeof horizontalDefaults> {
  project: string;
  element: string;
  author: string;
  edition?: string; // Referencia documental del proyecto, sin cambiar los coeficientes.
  /* método y condición de movimiento */
  method: BearingMethod;
  fixity: Fixity;
  deckJoints: boolean;
  /* reacciones por apoyo, sin factorizar (kip) */
  PDC: number;
  PDW: number;
  PLL: number; // con incremento dinámico (IM) y factor de distribución
  PLLnoIM: number; // sin IM (opcional, 0 = usar PLL)
  Pmin: number; // carga permanente mínima (0 = usar PDC)
  gDC: number;
  gDW: number;
  gLL: number;
  /* elastómero */
  hardness: Hardness;
  G: number; // ksi nominal especificado (0 = límite del rango por dureza)
  Gtol: number; // % de tolerancia de G
  epsD?: number;
  epsDcover?: number;
  epsTLcover?: number;
  epsLLcover?: number;
  epsFactor: number; // factor de no linealidad del modelo de deformación axial
  epsTL: number; // deformación axial por carga total (curva AASHTO / ensayo); 0 = modelo
  epsLL: number; // deformación axial por carga viva; 0 = modelo
  /* geometría del apoyo (in) */
  L: number; // paralela al eje de la viga
  W: number; // transversal
  hri: number;
  nInt: number;
  hre: number;
  hs: number;
  Fy: number; // ksi, placas
  plateNetRatio?: number; // ancho neto / bruto mínimo de la lámina. 1 = maciza
  creditCoversA?: boolean;
  nearlySquareA?: boolean;
  Lmax: number; // límite geométrico disponible (0 = sin límite)
  Wmax: number;
  /* movimientos */
  Lexp: number; // ft, distancia al punto fijo térmico
  alpha: number; // ×10⁻⁶ /°F
  Tmax: number;
  Tmin: number;
  Tset: number;
  epsCS: number; // acortamiento por fluencia y retracción posterior a la instalación (in/in)
  dExtra: number; // in, tolerancias constructivas
  subFactor: number; // flexibilidad de la subestructura (≤ 1)
  dTrans: number; // in, movimiento transversal
  Hbr: number; // kip, fuerza longitudinal cíclica (frenado)
  gTU: number;
  /* rotaciones (rad) */
  thPerm: number; // permanente neta, eje transversal (con signo)
  thLL: number; // carga viva, eje transversal
  thTol: number; // incertidumbre (0.005)
  slopePct: number; // % fuera de nivel del asiento
  bevel: boolean; // placa biselada
  thPermZ: number; // eje longitudinal
  thLLZ: number;
  thTolZ: number;
  /* anclaje */
  Hext: number; // kip, envolvente horizontal factorizada de resistencia por apoyo
  anchorGrade: AnchorGrade;
  anchorDia: number; // in
  anchorQty: number;
  threadsInShear: boolean;
}

export const DEFAULT_BEARING: BearingInputs = {
  project: "Proyecto de Ejemplo",
  element: "Apoyo extremo · viga V-01",
  author: "",
  edition: "",
  method: "B",
  fixity: "free",
  deckJoints: true,
  PDC: 105.3,
  PDW: 13,
  PLL: 108.6,
  PLLnoIM: 0,
  Pmin: 0,
  gDC: 1.25,
  gDW: 1.5,
  gLL: 1.75,
  hardness: 60,
  G: 0.15,
  Gtol: 15,
  epsD: 0, epsDcover: 0, epsTLcover: 0, epsLLcover: 0,
  epsFactor: 1.5,
  epsTL: 0,
  epsLL: 0,
  L: 10,
  W: 24,
  hri: 0.5,
  nInt: 4,
  hre: 0.25,
  hs: 0.1196,
  Fy: 36,
  plateNetRatio: 1,
  creditCoversA: false,
  nearlySquareA: false,
  Lmax: 10,
  Wmax: 24,
  Lexp: 55,
  alpha: 6,
  Tmax: 80,
  Tmin: 10,
  Tset: 60,
  epsCS: 0.0003,
  dExtra: 0,
  subFactor: 1,
  dTrans: 0,
  Hbr: 0,
  gTU: 1.2,
  thPerm: 0,
  thLL: 0.0014,
  thTol: 0.005,
  slopePct: 0,
  bevel: true,
  thPermZ: 0,
  thLLZ: 0,
  thTolZ: 0,
  ...horizontalDefaults,
  Hext: 0,
  anchorGrade: "F1554-36",
  anchorDia: 0.75,
  anchorQty: 2,
  threadsInShear: true,
};

/** Hoja en blanco: todas las variables numéricas en 0 (los textos se vacían; «Calculó» se conserva) */
export const blankBearing = (author = ""): BearingInputs => ({
  ...DEFAULT_BEARING,
  project: "",
  element: "",
  author,
  PDC: 0, PDW: 0, PLL: 0, PLLnoIM: 0, Pmin: 0, gDC: 0, gDW: 0, gLL: 0,
  G: 0, Gtol: 0, epsFactor: 0, epsTL: 0, epsLL: 0,
  L: 0, W: 0, hri: 0, nInt: 0, hre: 0, hs: 0, Fy: 0, Lmax: 0, Wmax: 0,
  Lexp: 0, alpha: 0, Tmax: 0, Tmin: 0, Tset: 0, epsCS: 0, dExtra: 0, subFactor: 0, dTrans: 0, Hbr: 0, gTU: 0,
  thPerm: 0, thLL: 0, thTol: 0, slopePct: 0, thPermZ: 0, thLLZ: 0, thTolZ: 0,
  Hext: 0, anchorDia: 0, anchorQty: 0,
});

/* ------------------------------------------------------------------ */
/* Resultados                                                          */
/* ------------------------------------------------------------------ */

export interface Check {
  id: string;
  group: CheckGroup;
  clause: string;
  label: string;
  expr: string;
  demand: number;
  capacity: number;
  unit: string;
  dc: number;
  ok: boolean;
  knownFailure?: boolean;
  estimated?: boolean; // basado en un modelo analítico, no en curvas de ensayo
  supplemental?: boolean;
  advisory?: boolean;
  pending?: boolean;
  unavailable?: boolean;
  scope: "bearing" | "anchorage";
  note?: string;
}

export interface StabilityResult {
  Lp: number;
  Wp: number;
  A: number;
  B: number;
  stable: boolean;
  limit: number; // ksi (Infinity = estable sin depender de σs)
  mode: string;
}

export interface BearingResult {
  ok: true;
  inp: BearingInputs;
  method: BearingMethod;
  G: { min: number; max: number; nom: number; source: string };
  geom: { A: number; S: number; Sc: number; hmax: number; hrt: number; H: number; nLayers: number; nShims: number; nEff: number; slender: number; label: string; volume: number };
  loads: { PTL: number; PD: number; Pu: number; Pmin: number; sTL: number; sD: number; sL: number; sMin: number; sU: number };
  movement: { dFall: number; dRise: number; dTempContr: number; dTempExp: number; dCS: number; dO: number; governs: string; dLong: number; dRes: number; dBr: number; dS: number; H: number; Hbu: number; k: number };
  rotation: { thxSt: number; thxCy: number; thzSt: number; thzCy: number; thx: number; thz: number; slope: number; tot: number };
  axes: ReturnType<typeof directionalStrain>[];
  primaryStatus: Verdict;
  supplementalStatus: Verdict;
  strain: { epsD:number; epsDcover:number; epsLLcover:number; dDL:number; dLongTerm:number; liveForTotal:number; Ec: number; Eeff: number; epsTL: number; epsLL: number; epsTLcover: number; dTL: number; dLL: number; dCreep: number; estimated: boolean };
  combined: { gaSt: number; gaCy: number; grSt: number; grCy: number; gsSt: number; gsCy: number; total: number };
  stab: StabilityResult;
  reinf: ReturnType<typeof plateRequirements> & {hsProv:number};
  restraint: {n:number; E:number; theta:number; eps:number; combined:number; permanent:number; required:boolean} | null;
  anchor: ReturnType<typeof checkAnchorage>;
  checks: Check[];
  status: Verdict;
  parts: { elastomer: Verdict; plates: Verdict; anchor: Verdict | "No requerido" };
  allOk: boolean; // incluye anclaje
  bearingOk: boolean; // sin anclaje
  util: number;
  governing: Check | null;
  warnings: string[];
}
export interface BearingError {
  ok: false;
  errors: string[];
}

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

const FRACS = ["", "1/16", "1/8", "3/16", "1/4", "5/16", "3/8", "7/16", "1/2", "9/16", "5/8", "11/16", "3/4", "13/16", "7/8", "15/16"];
/** Pulgadas con fracciones de 1/16 (p. ej. 3.125 → «3 1/8») */
export function fracIn(v: number): string {
  if (!isFinite(v)) return "—";
  const q = Math.round(v * 16);
  const w = Math.floor(q / 16), f = q % 16;
  if (f === 0) return `${w}`;
  return w === 0 ? FRACS[f] : `${w} ${FRACS[f]}`;
}

const sq = (v: number) => v * v;
export type Verdict = "No cumple" | "Requiere revisión" | "Dentro de límites";
export const referenceNote = "Modelo preliminar de PreBeam. Los controles complementarios de contacto y los históricos también condicionan el resultado global. Se suponen dos cubiertas sin placas exteriores adheridas y elastómero sin perforaciones. La edición declarada no cambia los coeficientes.";
export const editionOf = (inp:BearingInputs) => inp.edition?.trim() || "Sin especificar";
export function checkStatus(c: Check): Verdict {
  if (c.knownFailure) return "No cumple";
  if (c.pending && (c.unavailable || c.demand<=c.capacity)) return "Requiere revisión";
  if (c.ok) return "Dentro de límites";
  return c.estimated || c.advisory ? "Requiere revisión" : "No cumple";
}
function verdict(group:Check[]):Verdict{
  const states=group.map(checkStatus);
  return states.includes("No cumple") ? "No cumple" : states.includes("Requiere revisión") ? "Requiere revisión" : "Dentro de límites";
}
export const scopeOf = (c:Check) => c.scope==="anchorage" ? "anchor" : c.group==="Refuerzo" ? "plates" : "elastomer";


export const emptyCurves = {epsTL:0,epsLL:0,epsD:0,epsTLcover:0,epsLLcover:0,epsDcover:0};
export function bearingEdit(inp:BearingInputs,key:keyof BearingInputs,value:BearingInputs[keyof BearingInputs]) {
  const affectsCurve=["PDC","PDW","PLL","PLLnoIM","L","W","nInt","hri","hre","G","Gtol","hardness","method"];
  const reset=affectsCurve.includes(key) && value!==inp[key] && Object.keys(emptyCurves).some(k=>Number(inp[k as keyof BearingInputs])>0);
  return {patch:{...(reset?emptyCurves:{}),[key]:value},reset};
}

export function validateBearing(inp: BearingInputs): string[] {
  const e: string[] = validateHorizontal(inp);
  for(const [key,value] of Object.entries(DEFAULT_BEARING)){
    const v=inp[key as keyof BearingInputs];
    if(v===undefined && Object.prototype.hasOwnProperty.call(horizontalDefaults,key))continue;
    if(v===undefined && ["plateNetRatio","creditCoversA","nearlySquareA","epsD","epsDcover","epsTLcover","epsLLcover"].includes(key))continue;
    if(typeof value==="number" && !Number.isFinite(v))e.push("Valor numérico inválido en "+key+".");
    if(typeof value==="boolean" && typeof v!=="boolean")e.push("Selección inválida en "+key+".");
  }
  for(const [total,dead] of [[inp.epsTL,inp.epsD??0],[inp.epsTLcover??0,inp.epsDcover??0]]){
    if(total>0 && dead>total)e.push("La deformación permanente de curva supera la total de la misma capa.");
  }
  if(Math.min(inp.epsLLcover??0,inp.epsTLcover??0,inp.epsD??0,inp.epsDcover??0)<0)e.push("Las deformaciones de curva no pueden ser negativas.");
  if(inp.PLL===0 && (inp.epsLL>0 || (inp.epsLLcover??0)>0))e.push("Revisa la deformación viva de curva sin carga viva.");
  if(inp.PDC+inp.PDW===0 && ((inp.epsD??0)>0 || (inp.epsDcover??0)>0))e.push("Revisa la deformación permanente de curva sin carga permanente.");
  if(inp.edition!=null && typeof inp.edition!=="string")e.push("Revisa la edición del proyecto.");
  if(!["A","B"].includes(inp.method)||!["free","fixed"].includes(inp.fixity) ||
    !Object.prototype.hasOwnProperty.call(HARDNESS,inp.hardness)||!Object.prototype.hasOwnProperty.call(ANCHOR_GRADES,inp.anchorGrade))e.push("Revisa el método, la condición y los materiales.");
  if(!Number.isSafeInteger(inp.anchorQty))e.push("La cantidad de pernos debe ser entera.");
  if(Math.min(inp.Hext,inp.Hbr,inp.Pmin,inp.PLLnoIM,inp.epsTL,inp.epsLL,inp.thTol,inp.thTolZ,
    inp.Lmax,inp.Wmax,inp.dExtra,inp.epsCS)<0)e.push("Las fuerzas, deformaciones, holguras y tolerancias deben ser magnitudes no negativas.");
  if(Math.min(inp.gDC,inp.gDW,inp.gLL)<=0)e.push("Los factores de carga deben ser positivos.");
  if(inp.Pmin>inp.PDC+inp.PDW)e.push("Pmin no puede exceder la reacción permanente.");
  if(inp.PLLnoIM>inp.PLL)e.push("La reacción sin IM no puede superar la reacción con IM.");
  const pos = (v: number, m: string) => { if (!(v > 0)) e.push(m); };
  if (!(inp.PDC >= 0 && inp.PDW >= 0 && inp.PLL >= 0)) e.push("Las reacciones no pueden ser negativas.");
  if (!(inp.PDC + inp.PDW + inp.PLL > 0)) e.push("Ingrese al menos una reacción vertical (PDC, PDW o PLL).");
  pos(inp.L, "La longitud L del apoyo debe ser mayor que cero.");
  pos(inp.W, "El ancho W del apoyo debe ser mayor que cero.");
  pos(inp.hri, "El espesor de capa interna hri debe ser mayor que cero.");
  if (!(inp.nInt >= 1) || Math.abs(inp.nInt - Math.round(inp.nInt)) > 1e-9) e.push("El número de capas internas debe ser un entero ≥ 1.");
  pos(inp.hre, "El espesor de capa de cubierta hre debe ser mayor que cero.");
  pos(inp.hs, "El espesor de placa de acero hs debe ser mayor que cero.");
  if(!((inp.plateNetRatio??1)>0 && (inp.plateNetRatio??1)<=1))e.push("El cociente de ancho neto a bruto debe ser mayor que 0 y como máximo 1.");
  pos(inp.Fy, "Fy de las placas debe ser mayor que cero.");
  if (!(inp.G >= 0)) e.push("G no puede ser negativo.");
  if (!(inp.Gtol >= 0 && inp.Gtol < 50)) e.push("La tolerancia de G debe estar entre 0 y 50 %.");
  if (!(inp.alpha >= 0)) e.push("El coeficiente de dilatación no puede ser negativo.");
  if (inp.Tmax < inp.Tmin) e.push("Tmax no puede ser menor que Tmin.");
  if (!(inp.Lexp >= 0)) e.push("La longitud de dilatación no puede ser negativa.");
  if (!(inp.subFactor > 0 && inp.subFactor <= 1.0001)) e.push("El factor de subestructura debe estar entre 0 y 1.");
  if (!(inp.gTU > 0)) e.push("γTU debe ser mayor que cero.");
  if (!(inp.epsFactor > 0)) e.push("El factor de no linealidad ε debe ser mayor que cero.");
  if (!(inp.anchorDia >= 0 && inp.anchorQty >= 0)) e.push("Datos de anclaje inválidos.");
  return e;
}

/* ------------------------------------------------------------------ */
/* Estabilidad (Método B, ecuaciones 14.7.5.3.x-1 a -5)                */
/* ------------------------------------------------------------------ */

export function stability(L: number, W: number, S: number, hrt: number, G: number, deckFixed: boolean): StabilityResult {
  /* Si L > W se intercambian L y W en las ecuaciones de A y B */
  const Lp = Math.min(L, W), Wp = Math.max(L, W);
  const A = (1.92 * (hrt / Lp)) / Math.sqrt(1 + (2 * Lp) / Wp);
  const B = 2.67 / ((S + 2) * (1 + Lp / (4 * Wp)));
  if (2 * A <= B) return { Lp, Wp, A, B, stable: true, limit: Infinity, mode: "2A ≤ B: estable, sin límite de σs" };
  const denom = deckFixed ? A - B : 2 * A - B;
  if (denom <= 0) return { Lp, Wp, A, B, stable: true, limit: Infinity, mode: deckFixed ? "A − B ≤ 0: estable" : "2A − B ≤ 0: estable" };
  return { Lp, Wp, A, B, stable: false, limit: (G * S) / denom, mode: deckFixed ? "σs ≤ G·S/(A − B)" : "σs ≤ G·S/(2A − B)" };
}

/* ------------------------------------------------------------------ */
/* Núcleo                                                              */
/* ------------------------------------------------------------------ */

export function plateRequirements(hri:number, sTL:number, sL:number, Fy:number, netRatio=1) {
  const factor = netRatio < 1 ? 2 / netRatio : 1;
  const hsSvc = factor * 3 * hri * sTL / Fy;
  const hsFat = factor * 2 * hri * sL / LIM.common.dFth;
  return {factor, hsSvc, hsFat, hsReq: Math.max(hsSvc,hsFat,LIM.common.hsMin)};
}

/** WSDOT 2024 §10.5. El frenado de entrada actúa en la dirección L. */
function directionalStrain(axis:"L"|"W", dimension:number, other:number, S:number, G:number,
  sD:number, sL:number, n:number, hri:number, thetaSt:number, thetaCy:number, gsSt:number, gsCy:number) {
  const lambda=S*Math.sqrt(3*G/LIM.common.bulk);
  const ratio=dimension/other;
  const da1=1.06+0.210*lambda+0.413*sq(lambda);
  const da2=1.506-0.071*lambda+0.406*sq(lambda);
  const da3=-0.315+0.195*lambda-0.047*sq(lambda);
  const Da=Math.max(da1,da2+da3*ratio);
  const Dr=Math.min(0.5,(1.552-0.627*lambda)/(2.233+0.156*lambda+ratio));
  const gaSt=Da*sD/(G*S), gaCy=Da*sL/(G*S);
  const rot=Dr*sq(dimension/hri)/n;
  const grSt=rot*thetaSt, grCy=rot*thetaCy;
  const total=gaSt+grSt+gsSt+LIM.B.cyAmp*(gaCy+grCy+gsCy);
  return {axis,lambda,Da,Dr,n,gaSt,gaCy,grSt,grCy,gsSt,gsCy,total};
}

export function analyzeBearing(inp: BearingInputs): BearingResult | BearingError {
  const errors = validateBearing(inp);
  if (errors.length) return { ok: false, errors };

  const method = inp.method;
  const fixed = inp.fixity === "fixed";
  const warnings: string[] = [];
  const hd = HARDNESS[inp.hardness];

  /* ---- módulo de cortante: Gmin para capacidad, Gmax para fuerzas y levantamiento ---- */
  let Gmin: number, Gmax: number, Gnom: number, gSource: string;
  if (inp.G > 0) {
    Gmin = inp.G * (1 - inp.Gtol / 100);
    Gmax = inp.G * (1 + inp.Gtol / 100);
    Gnom = inp.G;
    gSource = `G especificado = ${inp.G.toFixed(3)} ksi ± ${inp.Gtol} %`;
  } else {
    Gmin = hd.Gmin;
    Gmax = hd.Gmax;
    Gnom = (Gmin + Gmax) / 2;
    gSource = `rango de dureza ${inp.hardness} Shore A: ${Gmin.toFixed(3)}–${Gmax.toFixed(3)} ksi (valor menos favorable en cada verificación)`;
  }
  if(inp.G>0 && inp.Gtol<LIM.common.gTolDefault)warnings.push("Tolerancia de G inferior a ±15 %. Confirma el intervalo especificado para el suministro.");
  if(method==="B" && inp.G===0)warnings.push("El método B requiere G especificado. Los valores por dureza solo sirven para una estimación preliminar.");
  if (method === "B" && inp.G > 0 && (inp.G < 0.08 || inp.G > 0.175)) warnings.push(`G = ${inp.G.toFixed(3)} ksi fuera del intervalo usual 0.080–0.175 ksi del Método B (Art. 14.7.5.2).`);
  if (method === "A" && inp.G > 0 && (inp.G < hd.Gmin * 0.99 || inp.G > hd.Gmax * 1.01)) warnings.push(`G = ${inp.G.toFixed(3)} ksi no corresponde a la dureza ${inp.hardness} (${hd.Gmin}–${hd.Gmax} ksi).`);

  /* ---- geometría ---- */
  const A = inp.L * inp.W;
  const hmax = Math.max(inp.hri, inp.hre);
  const S = A / (2 * hmax * (inp.L + inp.W)); // capa más gruesa (gobierna)
  const Sc = A / (2 * inp.hre * (inp.L + inp.W));
  const nLayers = inp.nInt + 2;
  const nShims = nLayers - 1;
  const hrt = inp.nInt * inp.hri + 2 * inp.hre;
  const H = hrt + nShims * inp.hs;
  const nEff = inp.nInt + (inp.hre > 0.5 * inp.hri ? 1 : 0); // +½ por cada cubierta > ½ hri (2 cubiertas → +1)
  const slender = H;
  const label = `${fracIn(inp.L)} × ${fracIn(inp.W)} × ${fracIn(H)} in`;

  /* ---- cargas por apoyo ---- */
  const PD = inp.PDC + inp.PDW;
  const PTL = PD + inp.PLL;
  const Pu = inp.gDC * inp.PDC + inp.gDW * inp.PDW + inp.gLL * inp.PLL;
  const Pmin = inp.Pmin > 0 ? inp.Pmin : inp.PDC;
  const sTL = PTL / A, sD = PD / A, sL = inp.PLL / A, sMin = Pmin / A, sU = Pu / A;
  const PLLn = inp.PLLnoIM > 0 ? inp.PLLnoIM : inp.PLL;

  /* ---- temperatura y movimientos (Δs = γTU · Δo) ---- */
  const Lin = inp.Lexp * 12;
  const a = inp.alpha * 1e-6;
  const dFall = Math.max(0, inp.Tset - inp.Tmin), dRise = Math.max(0, inp.Tmax - inp.Tset);
  const dTempContr = a * Lin * dFall, dTempExp = a * Lin * dRise;
  const dCS = inp.epsCS * Lin;
  const dContr = dTempContr + dCS;
  const dO = Math.max(dContr, dTempExp);
  const governsMove = dContr >= dTempExp ? "contracción (temperatura + fluencia/retracción)" : "expansión (temperatura)";
  // Fijo ideal: la dilatación libre no se impone al elastómero. Se conservan desfases explícitos.
  const dLong = (fixed ? 0 : inp.gTU * dO * inp.subFactor) + inp.dExtra;
  if(fixed && dO>0)warnings.push("Restricción ideal. La dilatación libre es informativa. Incluye la reacción térmica de la restricción en Hext y declara los movimientos residuales por separado.");
  const dRes = Math.hypot(dLong, inp.dTrans);
  const dBr = !fixed && inp.Hbr > 0 ? (inp.Hbr * hrt) / (Gmin * A) : 0;
  const dS = Math.hypot(dLong+dBr,inp.dTrans);
  const kShear = (Gmax * A) / hrt;
  const Hth = kShear * dRes; // fuerza térmica transmitida (G máximo)
  const Hbu = Hth;

  /* ---- rotaciones ---- */
  const slope = inp.bevel ? 0 : Math.abs(inp.slopePct) / 100;
  // Envolvente de ambos bordes. No se presupone correlación favorable con la carga viva.
  const thxSt = Math.abs(inp.thPerm) + inp.thTol + slope;
  const thxCy = Math.abs(inp.thLL);
  const thzSt = Math.abs(inp.thPermZ) + inp.thTolZ;
  const thzCy = Math.abs(inp.thLLZ);
  const thx = thxSt + thxCy, thz = thzSt + thzCy;
  const rotTerm = (tx: number, tz: number) => (tx * sq(inp.L / inp.hri) + tz * sq(inp.W / inp.hri)) / nEff;
  const rotS = rotTerm(thx, thz);
  if (!inp.bevel && slope > 0.01) warnings.push(`El asiento está fuera de nivel ${(slope * 100).toFixed(2)} % (> 1 %): AASHTO exige placa de asiento biselada que deje el apoyo horizontal.`);
  if (thx + thz > 0.04) warnings.push("La rotación de diseño supera 0.04 rad: revise los datos o considere otro tipo de apoyo.");

  /* ---- deformación axial (modelo analítico; sustituible por curvas del Art. C14.7.5.3.3) ---- */
  const kappa = hd.kappa;
  const Ec = 3 * Gmin * (1 + 2 * kappa * sq(S));
  const Eeff = 1 / (1 / Ec + 1 / LIM.common.bulk);
  const epsOf = (sig: number, Sx: number) => {
    const E1 = 3 * Gmin * (1 + 2 * kappa * sq(Sx));
    return (inp.epsFactor * sig) / (1 / (1 / E1 + 1 / LIM.common.bulk));
  };
  const liveForTotal=method==="A"?PLLn:inp.PLL;
  const sTLn=(PD+liveForTotal)/A;
  const modelTL=!inp.epsTL, modelLL=(!inp.epsLL || !inp.epsLLcover) && sL>0;
  const estimated=modelTL || !inp.epsTLcover || modelLL || (sD>0 && (!inp.epsD || !inp.epsDcover));
  const epsTL=inp.epsTL || epsOf(sTLn,S), epsTLcover=inp.epsTLcover || epsOf(sTLn,Sc);
  const epsLL=inp.epsLL || epsOf(sL,S), epsLLcover=inp.epsLLcover || epsOf(sL,Sc);
  const epsD=inp.epsD || epsOf(sD,S), epsDcover=inp.epsDcover || epsOf(sD,Sc);
  const shortening=(internal:number,cover:number)=>inp.nInt*internal*inp.hri+2*cover*inp.hre;
  const dTL=shortening(epsTL,epsTLcover), dLL=shortening(epsLL,epsLLcover), dDL=shortening(epsD,epsDcover);
  const dCreep = hd.creep * dDL;
  const knownLive=shortening(inp.epsLL,inp.epsLLcover??0);
  if(inp.PLLnoIM>0 && inp.PLLnoIM<inp.PLL && (inp.epsLL || inp.epsLLcover || (method==="B" && (inp.epsTL || inp.epsTLcover)))){
    warnings.push("Confirma que la curva de carga viva para juntas y la total del método B correspondan a la reacción con IM, especialmente en proyectos anteriores.");
  }

  /* ---- deformaciones de corte combinadas (Método B) ---- */
  const Gs = Gmin * S;
  const gaSt = (LIM.B.Da * sD) / Gs, gaCy = (LIM.B.Da * sL) / Gs;
  const grSt = LIM.B.Dr * rotTerm(thxSt, thzSt), grCy = LIM.B.Dr * rotTerm(thxCy, thzCy);
  const gsSt = dRes / hrt, gsCy = dBr / hrt;
  const gTotal = gaSt + grSt + gsSt + LIM.B.cyAmp * (gaCy + grCy + gsCy);

  /* ---- estabilidad ---- */
  const stab = stability(inp.L, inp.W, S, hrt, Gmin, fixed);

  /* ---- refuerzo ---- */
  const plates = plateRequirements(inp.hri,sTL,sL,inp.Fy,inp.plateNetRatio);
  const {hsSvc,hsFat,factor} = plates;
  if(factor>1)warnings.push("Láminas perforadas. Confirma el ancho neto crítico de cada alternativa. Si la perforación atraviesa el elastómero, este modelo no es aplicable.");

  // WSDOT 10.7. Este conteo admite la igualdad, independientemente del giro histórico.
  const nEligible = inp.nInt + (inp.hre >= inp.hri/2 ? 1 : 0);
  const axes=method==="B" ? [
    directionalStrain("L",inp.L,inp.W,S,Gmin,sD,sL,nEligible,inp.hri,thxSt,thxCy,dLong/hrt,gsCy),
    directionalStrain("W",inp.W,inp.L,S,Gmin,sD,sL,nEligible,inp.hri,thzSt,thzCy,Math.abs(inp.dTrans)/hrt,0),
  ] : [];
  if(axes.some(axis=>axis.Dr<=0))return {ok:false,errors:["La geometría excede el dominio del coeficiente de giro. Revisa el factor de forma y G."]};
  const restraint = method==="B" ? (() => {
    const E = 6 * Gmax * sq(S);
    const thetaSt = thxSt + thzSt;
    const theta = thetaSt + LIM.B.cyAmp * (thxCy + thzCy);
    const eps = (sD + LIM.B.cyAmp*sL)/E;
    const ratio = (angle:number,strain:number) => strain>0 ? angle*S/(3*nEligible*strain) : angle>0 ? Infinity : 0;
    const combined = ratio(theta,eps);
    const permanent = ratio(thetaSt,sD/E);
    return {n:nEligible,E,theta,eps,combined,permanent,required:Math.max(combined,permanent)>=1};
  })() : null;

  const anchor=checkAnchorage(inp,Pmin,kShear,dLong,restraint?.required??false);

  /* ================= verificaciones ================= */
  const checks: Check[] = [];
  const add = (c: Omit<Check, "dc" | "ok" | "scope"> & { scope?: Check["scope"] }) => {
    const dc = c.capacity === Infinity ? 0 : c.capacity > 0 ? c.demand / c.capacity : Infinity;
    const ok = !c.pending && !c.knownFailure && c.capacity>0 && (["A-applic","A-guide","contact"].includes(c.id) ? dc<1 : dc<=1);
    checks.push({ scope: "bearing", ...c, dc, ok });
  };
  const Gm = (v: number) => v.toFixed(3);

  /* geometría general */
  add({ id: "geo-cover", group: "Geometría", clause: "14.7.5.1 / 14.7.6.1", label: "Capa de cubierta ≤ 70 % de la capa interna", expr: "hre ≤ 0.7·hri", demand: inp.hre, capacity: LIM.common.cover * inp.hri, unit: "in" });
  if (inp.Lmax > 0) add({ id: "geo-L", group: "Geometría", clause: "Proyecto", label: "Longitud L ≤ espacio disponible", expr: "L ≤ Lmax", demand: inp.L, capacity: inp.Lmax, unit: "in" });
  if (inp.Wmax > 0) add({ id: "geo-W", group: "Geometría", clause: "Proyecto", label: "Ancho W ≤ ala inferior − holguras", expr: "W ≤ Wmax", demand: inp.W, capacity: inp.Wmax, unit: "in" });

  if (method === "A") {
    const n = inp.creditCoversA ? nEligible : inp.nInt;
    const {limit,many,square} = LIM.A.sOverN;
    const guide = inp.nearlySquareA || inp.L===inp.W ? square : n>=3 ? many : limit;
    add({ id:"A-applic", group:"Geometría", clause:"14.7.6.1 · 2012", label:"Aplicabilidad del método A", expr:"S²/n < 22",
      demand:sq(S)/n, capacity:limit, unit:"", note:"n = "+n+" · "+(n>inp.nInt?"Incluye dos medias cubiertas.":"Solo capas internas.") });
    if(guide<limit)add({ id:"A-guide", group:"Geometría", clause:"C14.7.6.1 · 2012", label:"Recomendación por geometría", expr:"S²/n < "+guide,
      demand:sq(S)/n, capacity:guide, unit:"", advisory:true, note:guide===square?"Cuadrado o casi cuadrado.":"Tres o más capas de cálculo." });
    if(guide!==square && sq(S)/n>=square)warnings.push("Si la planta es casi cuadrada, activa el criterio de 16 en geometría.");
    if(thz>0 || thx>0)add({id:"A-axis",group:"Geometría",clause:"14.7.6.1 · 2012",label:"Giro principal sobre el eje transversal",
      expr:"θz ≤ θx",demand:thz,capacity:thx,unit:"rad",note:"Comparación de envolventes. Si gobierna el eje longitudinal, revisa el método B."});
    const boost = fixed && dRes===0 ? LIM.A.fixedBoost : 1;
    const sLim = Math.min(LIM.A.sigmaMax, LIM.A.sigmaGS * Gs) * boost;
    add({ id: "A-sigma", group: "Compresión", clause: "14.7.6.3.2", label: "Esfuerzo de compresión por carga total", expr: `σs ≤ min(1.25 ksi, 1.25·G·S)${boost>1 ? " ×1.10" : ""}`, demand: sTL, capacity: sLim, unit: "ksi", note: `Gmin = ${Gm(Gmin)} ksi, S = ${S.toFixed(2)}` });
    const axialNote="Límite PreBeam del 7 % · NYSDOT 2010. "+(inp.PLLnoIM>0?"Carga viva sin IM.":inp.PLL>0?"Se usa PLL con IM por falta del dato sin IM.":"Solo carga permanente.");
    for(const [id,label,demand,model] of [["A-defl","interna",epsTL,modelTL],["A-defl-cover","de cubierta",epsTLcover,!inp.epsTLcover]] as const){
      add({id,group:"Servicio",clause:"PreBeam · NYSDOT 2010",label:"Deformación axial · capa "+label,expr:"εi ≤ 0.07",
        demand,capacity:LIM.A.strainMax,unit:"in/in",estimated:model,note:axialNote});
    }
    add({ id: "A-shear", group: "Corte", clause: "14.7.6.3.4", label: "Deformación por cortante", expr: "hrt ≥ 2·Δs", demand: 2 * dS, capacity: hrt, unit: "in" });
    add({ id: "A-uplift", group: "Rotación", clause: "PreBeam · complementario", label: "Sin levantamiento por rotación", expr: "σs ≥ 0.5·G·S·[(L/hri)²θx + (W/hri)²θz]/n", demand: LIM.A.uplift * Gmax * S * rotS, capacity: sTL, unit: "ksi", note: `θx = ${thx.toFixed(4)} rad, θz = ${thz.toFixed(4)} rad, Gmax = ${Gm(Gmax)} ksi` });
    add({ id: "A-stab", group: "Estabilidad", clause: "14.7.6.3.6", label: "Espesor total del apoyo", expr: "H ≤ min(L, W)/3", demand: H, capacity: LIM.A.slender * Math.min(inp.L, inp.W), unit: "in" });
  } else {
    if(inp.G<0.080 || inp.G>0.175){
      add({id:"B-material",group:"Geometría",clause:"14.7.5.2 · referencia",label:"Módulo de corte especificado",expr:"0.080 ≤ G ≤ 0.175 ksi",
        demand:inp.G<0.080?0.080:inp.G,capacity:inp.G<0.080?inp.G:0.175,unit:"ksi",advisory:true,
        note:inp.G===0?"Falta G especificado. El rango de dureza solo permite una estimación.":"Verifica el intervalo de la edición contractual."});
    }
    for(const a of axes){
      const note="Gmin = "+Gmin.toFixed(4)+" ksi · Da = "+a.Da.toFixed(3)+" · Dr = "+a.Dr.toFixed(3)+" · n + η = "+a.n;
      add({id:"B-axial-"+a.axis,group:"Compresión",clause:"WSDOT 10.5",label:"Compresión permanente · "+a.axis,
        expr:"γa,st = Da σD/(Gmin S) ≤ 3.0",demand:a.gaSt,capacity:LIM.B.axialStaticMax,unit:"",note});
      add({id:"B-gamma-"+a.axis,group:"Corte",clause:"WSDOT 10.5",label:"Deformación combinada · "+a.axis,
        expr:"γestática + 1.75 γcíclica ≤ 5.0",demand:a.total,capacity:LIM.B.gammaMax,unit:"",note});
    }
    const lm = fixed ? LIM.B.fixed : LIM.B.free;
    add({ id: "B-sigma", group: "Compresión", clause: "14.7.5.3.2", label: "Esfuerzo de compresión por carga total", expr: fixed ? "σs ≤ min(2.00·G·S, 1.75 ksi)" : "σs ≤ min(1.66·G·S, 1.60 ksi)", demand: sTL, capacity: Math.min(lm.gs * Gs, lm.max), unit: "ksi", note: `Gmin = ${Gm(Gmin)} ksi, S = ${S.toFixed(2)}` });
    add({ id: "B-sigmaL", group: "Compresión", clause: "14.7.5.3.2", label: "Esfuerzo por carga viva", expr: fixed ? "σL ≤ 1.00·G·S" : "σL ≤ 0.66·G·S", demand: sL, capacity: lm.ll * Gs, unit: "ksi" });
    add({ id:"B-axial-static", group:"Compresión", clause:"14.7.5.3.3-2 · FHWA",
      label:"Cortante por compresión permanente", expr:"γa,st = 1.4 σD/(Gmin S) ≤ 3.0",
      demand:gaSt,capacity:LIM.B.axialStaticMax,unit:"" });
    add({ id: "B-gamma", group: "Compresión", clause: "PreBeam · coeficientes fijos", label: "Envolvente combinada de ambos ejes", expr: "γa,st+γr,st+γs,st + 1.75(γa,cy+γr,cy+γs,cy) ≤ 5.0", demand: gTotal, capacity: LIM.B.gammaMax, unit: "", note: `estático ${(gaSt + grSt + gsSt).toFixed(3)} · cíclico ${(gaCy + grCy + gsCy).toFixed(3)}×1.75` });
    add({ id: "B-shear", group: "Corte", clause: "14.7.5.3.2 · WSDOT 2024", label: "Deformación por cortante", expr: "hrt ≥ 2·Δs", demand: 2 * dS, capacity: hrt, unit: "in" });
    add({ id: "B-uplift", group: "Rotación", clause: "14.7.5.3.5", label: "Sin levantamiento por rotación", expr: "σs ≥ 1.0·G·S·[(L/hri)²θx + (W/hri)²θz]/n", demand: LIM.B.uplift * Gmax * S * rotS, capacity: sTL, unit: "ksi", note: `θx = ${thx.toFixed(4)} rad, θz = ${thz.toFixed(4)} rad, Gmax = ${Gm(Gmax)} ksi` });
    if (fixed) {
      const cap = LIM.B.edge.c * Gmin * S * (1 - LIM.B.edge.k * rotS);
      add({ id: "B-edge", group: "Rotación", clause: "14.7.5.3.5", label: "Esfuerzo en bordes (apoyo fijo)", expr: "σs ≤ 2.25·G·S·[1 − 0.167·(θ/n)(B/hri)²]", demand: sTL, capacity: cap > 0 ? cap : 0, unit: "ksi" });
    }
    add({ id: "B-stab", group: "Estabilidad", clause: "14.7.5.3.4 · WSDOT 2024", label: "Estabilidad del apoyo", expr: stab.mode, demand: sTL, capacity: stab.limit, unit: "ksi", note: `A = ${stab.A.toFixed(3)}, B = ${stab.B.toFixed(3)}, 2A = ${(2 * stab.A).toFixed(3)}` });
  }

  const up = checks.find(c=>c.id===method+"-uplift")!;
  up.label = "Levantamiento · servicio total";
  const staticRotation=rotTerm(thxSt,thzSt);
  add({id:method+"-uplift-static",group:"Rotación",clause:"PreBeam · permanente",
    label:"Levantamiento · sin carga viva",expr:up.expr.replace("σs","σD").replace("θx","θx,st").replace("θz","θz,st"),
    demand:LIM[method].uplift*Gmax*S*staticRotation,capacity:sD,unit:"ksi",
    note:"PD = PDC + PDW. Solo se considera la rotación permanente con tolerancias y pendiente."});

  /* refuerzo (ambos métodos) */
  const sect = method === "A" ? "14.7.6.3.7 → 14.7.5.3.5" : "14.7.5.3.5 · WSDOT 2024";
  add({ id: "hs-svc", group: "Refuerzo", clause: sect, label: "Placa de acero · servicio", expr: `hs ≥ ${factor.toFixed(3)}·3·hri·σs/Fy`, demand: hsSvc, capacity: inp.hs, unit: "in" });
  add({ id: "hs-fat", group: "Refuerzo", clause: sect, label: "Placa de acero · fatiga", expr: `hs ≥ ${factor.toFixed(3)}·2·hri·σL/ΔFTH`, demand: hsFat, capacity: inp.hs, unit: "in", note: `ΔFTH = ${LIM.common.dFth} ksi (categoría A)` });
  add({ id: "hs-min", group: "Refuerzo", clause: "M 251 · WSDOT 10.4.1", label: "Espesor mínimo de placa", expr: "hs ≥ 0.0625 in", demand: LIM.common.hsMin, capacity: inp.hs, unit: "in" });

  /* deflexión relativa en juntas */
  if (inp.deckJoints) {
    add({ id: "joint", group: "Servicio", clause: "PreBeam · junta", label: "Deflexión por carga viva (juntas de tablero)", expr: "δLL ≤ 1/8 in", demand: dLL, capacity: LIM.common.jointLL, unit: "in", estimated: modelLL, knownFailure:knownLive>LIM.common.jointLL, note:modelLL && knownLive>LIM.common.jointLL?"Los datos de curva por sí solos exceden el límite.":undefined });
  }

  /* El deslizamiento decide si se requiere restricción. Una vez anclado, no se
     acredita la fricción como resistencia adicional del acero. */
  if(anchor.normal===0){
    add({id:"contact",group:"Servicio",clause:"PreBeam · compresión mínima",
      label:"Contacto en el asiento",expr:"P ascendente < Pmin",demand:anchor.uplift,capacity:Pmin,unit:"kip",
      note:"No hay compresión neta. Verifica levantamiento y tracción por separado."});
    warnings.push("Sin compresión neta en el asiento. El corte del acero no resuelve el levantamiento.");
  }
  if(anchor.mu>0.2)warnings.push("μ superior a 0.20. Documenta el valor del proyecto para las dos superficies de contacto.");
  if(anchor.required && anchor.phi>0.75)warnings.push("φ de resistencia supera el valor de referencia 0.75. Confirma el factor con la edición del proyecto.");
  if(anchor.byRotation)warnings.push("El giro exige restricción horizontal. Comprueba su compatibilidad con los movimientos.");
  if(anchor.required){
    if(anchor.issues)warnings.push(anchor.issues+". Confirma las acciones factorizadas y el material del anclaje.");
    if(anchor.missingBolts)warnings.push("Falta proporcionar pernos de diámetro positivo para el anclaje requerido.");
    if(!inp.threadsInShear)warnings.push("Rosca excluida. Se conserva C = 0.48 sin aumento por exclusión de la rosca.");
    if(anchor.efficiency>0.8)warnings.push("Confirma el reparto de la carga entre pernos y las holguras antes de usar un factor superior a 0.80.");
    for(const v of [anchor.strength,anchor.event]){
      if(!v)continue;
      const strength=v===anchor.strength;
      add({id:strength?"anchor":"anchor-event",group:"Anclaje",scope:"anchorage",
        clause:"6.13.2.12 · acero a corte",label:strength?"Pernos · resistencia":"Pernos · evento extremo",
        expr:"Hu ≤ n φ kg 0.48 Ab Fub",demand:v.load,capacity:v.capacity??0,unit:"kip",
        unavailable:v.capacity===null, pending:!!v.issue, knownFailure:anchor.missingBolts,
        note:[v.issue,anchor.grade,v.perBolt===null?"Capacidad sin determinar":"φ kg Rn = "+v.perBolt.toFixed(3)+" kip por perno",
          anchor.missingBolts?"Faltan pernos o diámetro":inp.anchorQty+" pernos"].filter(Boolean).join(" · ")});
    }
  }else{
    add({id:"friction",group:"Servicio",clause:"C14.8.3.1 · referencia",label:"Deslizamiento en servicio",
      expr:"Hs ≤ μ N",demand:anchor.Hslip,capacity:anchor.slipLimit,unit:"kip",note:"Solo para el asiento y las acciones declaradas."});
  }

  if (estimated) warnings.push("Hay deformaciones estimadas con un modelo analítico. Contrasta los resultados con las curvas del elastómero para la geometría y las cargas evaluadas.");
  if (method==="A" && inp.PLL>0 && inp.PLLnoIM<=0) warnings.push("Se usa PLL con IM para la compresión inicial. Ingresa la reacción sin IM para separar los casos.");
  if (anchor.normal / A < 0.2 && !anchor.required) warnings.push(`Esfuerzo mínimo permanente σmin = ${(anchor.normal / A * 1000).toFixed(0)} psi: baja precompresión; confirme la fricción del asiento.`);
  if (S < 4) warnings.push(`Factor de forma S = ${S.toFixed(2)} bajo: el apoyo será muy flexible a compresión.`);
  if (inp.L > inp.W) warnings.push("L > W: la longitud paralela al eje de la viga es mayor que el ancho; verifique la orientación (la rotación longitudinal gobierna con L).");
  if (hrt / inp.L > 0.5) warnings.push("hrt/L > 0.5: apoyo esbelto; revise la estabilidad lateral durante el montaje.");

  for(const c of checks)if(["B-sigma","B-sigmaL","B-uplift","B-edge"].includes(c.id))c.clause+=" · histórica";
  for(const c of checks)c.supplemental=c.id.includes("-uplift") || ["B-sigma","B-sigmaL","B-edge","B-axial-static","B-gamma"].includes(c.id);
  const primaryStatus=verdict(checks.filter(c=>!c.supplemental));
  const supplementalStatus=verdict(checks.filter(c=>c.supplemental));
  const component = (part: ReturnType<typeof scopeOf>)=>verdict(checks.filter(c=>scopeOf(c)===part));
  const status=verdict(checks);
  const gov=checks.filter(c=>!c.unavailable && c.id!=="B-material" && (c.group!=="Geometría" || !c.ok) && !(c.pending && c.demand===0));
  const governing=gov.reduce<Check|null>((best,c)=>!best || c.dc>best.dc ? c : best,null);
  const util=governing?.dc??0;
  if(status==="Requiere revisión" && checks.some(c=>c.estimated&&!c.ok))
    warnings.push("Una estimación excede el límite. Verifica la deformación con datos de ensayo para esta geometría.");

  return {
    ok: true,
    inp,
    method,
    G: { min: Gmin, max: Gmax, nom: Gnom, source: gSource },
    geom: { A, S, Sc, hmax, hrt, H, nLayers, nShims, nEff, slender, label, volume: A * H },
    loads: { PTL, PD, Pu, Pmin, sTL, sD, sL, sMin, sU },
    movement: { dFall, dRise, dTempContr, dTempExp, dCS, dO, governs: governsMove, dLong, dRes, dBr, dS, H: Hth, Hbu, k: kShear },
    rotation: { thxSt, thxCy, thzSt, thzCy, thx, thz, slope, tot: thx + thz },
    axes, primaryStatus, supplementalStatus,
    strain: { epsD, epsDcover, epsLLcover, dDL, dLongTerm:dDL+dCreep, liveForTotal, Ec, Eeff, epsTL, epsLL, epsTLcover, dTL, dLL, dCreep, estimated },
    combined: { gaSt, gaCy, grSt, grCy, gsSt, gsCy, total: gTotal },
    stab,
    reinf: { ...plates, hsProv: inp.hs }, restraint,
    anchor,
    checks,
    status,
    parts:{elastomer:component("elastomer"),plates:component("plates"),anchor:anchor.required?component("anchor"):"No requerido"},
    allOk: status==="Dentro de límites",
    bearingOk: checks.filter(c=>c.scope==="bearing").every(c=>c.ok),
    util,
    governing,
    warnings,
  };
}
