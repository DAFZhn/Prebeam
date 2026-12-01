/**
 * Motor de cálculo · Viga de puente simplemente apoyada según AASHTO LRFD Bridge Design Specifications
 * Unidades (sistema inglés, como el resto de PreBeam): kip, ft, in, ksi.
 *
 * Alcance: viga prefabricada pretensada (tipo I / bulb-tee) con losa compuesta de concreto colado en sitio.
 *  · Carga viva HL-93 (camión, tándem, carril) con análisis exacto de posiciones críticas (§3.6.1.2, §3.6.2)
 *  · Factores de distribución de carga viva (§4.6.2.2, Tablas 4.6.2.2.2b-1, 4.6.2.2.2d-1, 4.6.2.2.3a/b-1)
 *  · Estados límite: Resistencia I, Servicio I, Servicio III y Fatiga I (§3.4.1)
 *  · Flexión (§5.6.3), refuerzo mínimo (§5.6.3.3), esfuerzos de servicio y transferencia (§5.9.2)
 *  · Cortante por el método general / MCFT simplificado (§5.7.3.4.2), refuerzo longitudinal (§5.7.3.5)
 *  · Longitud de transferencia y desarrollo del torón (§5.9.4.3, §5.11.4.2) y deflexión por carga viva (§2.5.2.6.2)
 */
import { STIRRUP_BARS, STRAND_TYPES, type Status } from "../../lib/calc";

/* ------------------------------------------------------------------ */
/*  Tipos y catálogos                                                  */
/* ------------------------------------------------------------------ */

export type DesignGirder = "auto" | "int" | "ext";
export type AashtoKind = "int" | "ext";
export type ServiceTension = "019" | "severe" | "none";
export type ReleaseTension = "bonded" | "plain";
export type FlexStatus = "ok" | "fail" | "none";
export type RelaxModel = "aashto" | "pci";
export type IfaceSurface = "rough" | "mono" | "smooth" | "steel";
export type IfaceCode = "current" | "lrfd98";

export interface GirderShape { label: string; A: number; h: number; yb: number; I: number; bt: number; bb: number; bw: number }
/** Secciones prefabricadas estándar AASHTO-PCI (propiedades brutas) */
export const SECTIONS: Record<string, GirderShape> = {
  I: { label: "AASHTO Tipo I · h = 28 in", A: 276, h: 28, yb: 12.59, I: 22750, bt: 12, bb: 16, bw: 6 },
  II: { label: "AASHTO Tipo II · h = 36 in", A: 369, h: 36, yb: 15.83, I: 50979, bt: 12, bb: 18, bw: 6 },
  III: { label: "AASHTO Tipo III · h = 45 in", A: 560, h: 45, yb: 20.27, I: 125390, bt: 16, bb: 22, bw: 7 },
  IV: { label: "AASHTO Tipo IV · h = 54 in", A: 789, h: 54, yb: 24.73, I: 260741, bt: 20, bb: 26, bw: 8 },
  V: { label: "AASHTO Tipo V · h = 63 in", A: 1013, h: 63, yb: 31.96, I: 521180, bt: 42, bb: 28, bw: 8 },
  VI: { label: "AASHTO Tipo VI · h = 72 in", A: 1085, h: 72, yb: 36.38, I: 733320, bt: 42, bb: 28, bw: 8 },
  BT54: { label: "PCI Bulb-Tee BT-54", A: 659, h: 54, yb: 27.63, I: 268077, bt: 42, bb: 26, bw: 6 },
  BT63: { label: "PCI Bulb-Tee BT-63", A: 713, h: 63, yb: 32.12, I: 392638, bt: 42, bb: 26, bw: 6 },
  BT72: { label: "PCI Bulb-Tee BT-72", A: 767, h: 72, yb: 36.6, I: 545894, bt: 42, bb: 26, bw: 6 },
};
export const CUSTOM_SECTION = "custom";

export const STRAND_DIA: Record<string, number> = { none: 0, "3/8": 0.375, "7/16": 0.4375, "1/2": 0.5, "1/2s": 0.52, "0.6": 0.6 };

export interface AashtoInputs {
  project: string; element: string; author: string;
  /* puente */
  L: number; S: number; nb: number; overhang: number; barrierW: number; skew: number; nLanes: number;
  girder: DesignGirder; rigid: boolean;
  /* losa */
  ts: number; haunch: number; fcDeck: number;
  /* viga */
  section: string; Ag: number; Ig: number; yb: number; h: number; bt: number; bb: number; bw: number;
  fc: number; fci: number; wc: number; supportW: number; endDist: number;
  /* pretensado y acero pasivo */
  fpu: number; fpj: number; lossT: number; lossTot: number;
  /* torones rectos (tipo, cantidad, y desde la fibra inferior) y harpeados (y a mitad de luz, y en el extremo, punto de harpeo / L) */
  sType: string; sQty: number; sY: number;
  hType: string; hQty: number; hYMid: number; hYEnd: number; hHp: number;
  As: number; ys: number; fyL: number; phiF: number;
  /* cargas */
  wBarrier: number; diaphragm: number; tws: number; gws: number; IM: number;
  /* factores de carga y resistencia */
  gDC: number; gDW: number; gLL: number; gLLs3: number; gFat: number; phiV: number;
  /* cortante */
  fyv: number; stirrupBar: string; barRanges: BarRange[]; legs: number; step: number; rounding: number;
  /* criterios */
  tensionRule: ServiceTension; releaseRule: ReleaseTension; deflLimit: number;
  /* complementos: modificador de carga η, dimensiones de la viga, pérdidas, interfaz losa–viga y carga peatonal */
  eta: number;
  hb: number; hp: number; gB: number; gT: number;
  rh: number; relax: RelaxModel;
  ifaceSurface: IfaceSurface; ifaceCode: IfaceCode; bvInt: number;
  pedP: number; pedW: number;
}

export const DEFAULT_AASHTO: AashtoInputs = {
  project: "Puente sobre Río Seco – Tramo 1", element: "Viga prefabricada BT-72 · V-01", author: "",
  L: 110, S: 9, nb: 5, overhang: 3.5, barrierW: 15, skew: 0, nLanes: 0, girder: "auto", rigid: true,
  ts: 8, haunch: 1, fcDeck: 4,
  section: "BT72", Ag: 767, Ig: 545894, yb: 36.6, h: 72, bt: 42, bb: 26, bw: 6,
  fc: 7, fci: 5.5, wc: 0.15, supportW: 10, endDist: 6,
  fpu: 270, fpj: 202.5, lossT: 18, lossTot: 45,
  sType: "0.6", sQty: 22, sY: 4.5, hType: "0.6", hQty: 6, hYMid: 10, hYEnd: 60, hHp: 0.4,
  As: 3.1, ys: 3, fyL: 60, phiF: 1,
  wBarrier: 0.4, diaphragm: 1.2, tws: 2.5, gws: 0.14, IM: 33,
  gDC: 1.25, gDW: 1.5, gLL: 1.75, gLLs3: 0.8, gFat: 1.5, phiV: 0.9,
  fyv: 60, stirrupBar: "#4", barRanges: [], legs: 2, step: 5, rounding: 1,
  tensionRule: "019", releaseRule: "bonded", deflLimit: 800,
  eta: 1, hb: 7, hp: 3.5, gB: 5, gT: 4, rh: 70, relax: "aashto",
  ifaceSurface: "rough", ifaceCode: "current", bvInt: 0, pedP: 75, pedW: 0,
};

/** Hoja en blanco: todas las variables numéricas en 0 (los textos se vacían; «Calculó» se conserva) */
export const blankAashto = (author = ""): AashtoInputs => ({
  project: "", element: "", author,
  L: 0, S: 0, nb: 0, overhang: 0, barrierW: 0, skew: 0, nLanes: 0, girder: "auto", rigid: true,
  ts: 0, haunch: 0, fcDeck: 0,
  section: CUSTOM_SECTION, Ag: 0, Ig: 0, yb: 0, h: 0, bt: 0, bb: 0, bw: 0,
  fc: 0, fci: 0, wc: 0, supportW: 0, endDist: 0,
  fpu: 0, fpj: 0, lossT: 0, lossTot: 0,
  sType: "none", sQty: 0, sY: 0, hType: "none", hQty: 0, hYMid: 0, hYEnd: 0, hHp: 0,
  As: 0, ys: 0, fyL: 0, phiF: 0,
  wBarrier: 0, diaphragm: 0, tws: 0, gws: 0, IM: 0,
  gDC: 0, gDW: 0, gLL: 0, gLLs3: 0, gFat: 0, phiV: 0,
  fyv: 0, stirrupBar: "#4", barRanges: [], legs: 0, step: 0, rounding: 0,
  tensionRule: "019", releaseRule: "bonded", deflLimit: 0,
  eta: 0, hb: 0, hp: 0, gB: 0, gT: 0, rh: 0, relax: "aashto",
  ifaceSurface: "rough", ifaceCode: "current", bvInt: 0, pedP: 0, pedW: 0,
});

/** Factores de carga y resistencia por defecto de AASHTO LRFD (Tabla 3.4.1-1 y §5.5.4.2) */
export const AASHTO_FACTORS = { gDC: 1.25, gDW: 1.5, gLL: 1.75, gLLs3: 0.8, gFat: 1.5, phiV: 0.9, phiF: 1, eta: 1 };

/* ------------------------------------------------------------------ */
/*  Resultados                                                         */
/* ------------------------------------------------------------------ */

export interface GirderDF {
  /** momento: un carril, dos o más carriles, palanca, cuerpo rígido, gobernante */
  m1: number; m2: number; lever: number; rigid: number; mGov: number;
  v1: number; v2: number; vGov: number;
  mGovLabel: string; vGovLabel: string;
  /** factor de fatiga (un carril sin presencia múltiple) */
  fat: number;
}
export interface DistributionResult {
  Kg: number; kgTerm: number; eg: number; n: number; nLanes: number; W: number; roadway: number; de: number;
  skewM: number; skewV: number; int: GirderDF; ext: GirderDF; eM: number; eV: number;
}
export interface SectionProps {
  Ag: number; Ig: number; yb: number; yt: number; St: number; Sb: number; h: number; H: number;
  bEff: number; nTr: number; bTr: number; Ac: number; ybc: number; Ic: number; Sbc: number; Stc: number; Sdeck: number;
}
export interface LoadSummary {
  wGirder: number; wSlab: number; wHaunch: number; wBarrier: number; wDW: number; Pdia: number; slabTrib: number;
}
export interface StressCheck {
  relTop: number; relBot: number; topPerm: number; topTot: number; botIII: number; deckPerm: number; deckTot: number; fatTop: number;
  dcRelTop: number; dcRelBot: number; dcTopPerm: number; dcTopTot: number; dcBotIII: number; dcDeckPerm: number; dcDeckTot: number; dcFat: number;
  dc: number; ok: boolean;
}
export interface StressLimits {
  relComp: number; relTens: number; compPerm: number; compTot: number; tensIII: number; deckPerm: number; deckTot: number; fat: number;
}
/** Cambio de barra de estribo a partir de x (ft, medido desde el apoyo izquierdo) */
export interface BarRange { from: number; bar: string }

export interface AashtoShear {
  /** barra y área Av (barra × ramales) usadas en esta estación */
  bar: string; Av: number;
  xe: number; Vu: number; Mu: number; dv: number; eps: number; theta: number; beta: number; Vc: number; Vp: number;
  VsReq: number; sTheo: number; sMax: number; sMin: number; sReq: number; sReal: number; VsProv: number;
  phiVn: number; phiVnMax: number; dc: number; vuRatio: number; needsMin: boolean;
  longReq: number; longCap: number; longDc: number; longOk: boolean; status: Status;
}
export interface AashtoRow {
  x: number; xe: number; isStation: boolean; isSupport: boolean; isCritical: boolean; isMid: boolean; clamped: boolean;
  /* efectos no factorados por viga (kip·ft / kip) */
  MDC1: number; MDC2: number; MDC3: number; MDW: number; MLL: number; MLLraw: number;
  VDC: number; VDW: number; VLL: number;
  Mu: number; Vu: number; MsI: number; MsIII: number;
  /* flexión */
  ybs: number; dp: number; fps: number; fpx: number; c: number; a: number; epsT: number; phi: number; Mn: number; phiMn: number;
  Mcr: number; Mmin: number; dcM: number; dcMin: number; flexStatus: FlexStatus;
  stress: StressCheck;
  shear: AashtoShear;
}
export interface AashtoZone { from: number; to: number; s: number; count: number; status: Status; bar: string; Av: number }
export interface DeflResult { truck: number; lane: number; delta: number; limit: number; dc: number; df: number; ok: boolean; governs: string }
export interface TruckPosition { name: string; axles: { P: number; pos: number }[]; M: number; v: number }
export interface MaterialProps { Eg: number; Ed: number; Eci: number; n: number; fr: number; beta1: number; fpe: number; fpi: number; fpy: number; k: number; Pe: number; Pi: number; Aps: number; ApsS: number; ApsH: number; db: number; lt: number }
export interface FlexSummary { phiMnMid: number; MuMid: number; fpsMid: number; cMid: number; aMid: number; epsMid: number; phiMid: number; rectMid: boolean }

export interface AashtoResult {
  ok: true; kind: AashtoKind; auto: boolean; inp: AashtoInputs;
  mat: MaterialProps; sec: SectionProps; df: DistributionResult; loads: LoadSummary; limits: StressLimits;
  rows: AashtoRow[]; dense: AashtoRow[]; zones: AashtoZone[]; stirrupsHalf: number; stirrupsTotal: number;
  xCrit: number; dvCrit: number; Av: number; H: number;
  flex: FlexSummary; defl: DeflResult; truckMid: TruckPosition;
  Ru: number; MuMax: number; VuCrit: number; VuMax: number;
  failFlex: number; failMin: number; failShear: number; failStress: number; failLong: number; allOk: boolean;
  util: number; compare: { kind: AashtoKind; util: number; MuMid: number; dfM: number; dfV: number }[];
  warnings: string[];
}
export interface AashtoError { ok: false; errors: string[] }

/* ------------------------------------------------------------------ */
/*  Utilidades                                                         */
/* ------------------------------------------------------------------ */

const ES = 29000; // ksi, acero pasivo
const EP = 28500; // ksi, torones (§5.4.4.2)
const LANE = 0.64; // kip/ft (§3.6.1.2.4)
const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
const beta1Of = (fc: number) => Math.min(0.85, Math.max(0.65, 0.85 - 0.05 * (fc - 4)));
const EcOf = (fc: number, wc: number) => 33000 * Math.pow(wc, 1.5) * Math.sqrt(fc);
export const multiplePresence = (n: number) => (n <= 1 ? 1.2 : n === 2 ? 1 : n === 3 ? 0.85 : 0.65);
export const strandAreaOf = (type: string) => STRAND_TYPES[type]?.area ?? 0;
export const strandDiaOf = (type: string) => STRAND_DIA[type] ?? 0;

/* ------------------------------------------------------------------ */
/*  Carga viva HL-93: análisis exacto de posiciones críticas           */
/* ------------------------------------------------------------------ */

interface Axle { P: number; d: number }
const truckConfigs = (v: number): Axle[][] => [
  [{ P: 32, d: 0 }, { P: 32, d: v }, { P: 8, d: v + 14 }],
  [{ P: 8, d: 0 }, { P: 32, d: 14 }, { P: 32, d: 14 + v }],
];
const TRUCK_V = [14, 16, 18, 20, 22, 24, 26, 28, 30];
const TANDEM: Axle[] = [{ P: 25, d: 0 }, { P: 25, d: 4 }];
const FATIGUE_TRUCK = truckConfigs(30);

interface Hit { val: number; q: number; axles: Axle[] }
/**
 * La respuesta de una viga simple ante cargas puntuales es lineal por tramos en la posición del vehículo:
 * el máximo ocurre cuando un eje está sobre la sección, sobre un apoyo o a punto de salir de la luz.
 */
function scan(configs: Axle[][], L: number, x: number, resp: (a: number) => number, mode: "max" | "min"): Hit {
  let best: Hit = { val: mode === "max" ? -Infinity : Infinity, q: 0, axles: configs[0] };
  for (const axles of configs) {
    const cand = new Set<number>();
    axles.forEach((ax) => { cand.add(r6(x - ax.d)); cand.add(r6(-ax.d)); cand.add(r6(L - ax.d)); });
    cand.forEach((q) => {
      let s = 0;
      for (const ax of axles) { const a = q + ax.d; if (a >= -1e-9 && a <= L + 1e-9) s += ax.P * resp(a); }
      if (mode === "max" ? s > best.val : s < best.val) best = { val: s, q, axles };
    });
  }
  return best;
}
const milM = (x: number, L: number) => (a: number) => (a <= x ? (a * (L - x)) / L : (x * (L - a)) / L);
const milVpos = (x: number, L: number) => (a: number) => (a < x - 1e-9 ? -a / L : (L - a) / L);

export interface LiveAt {
  Mveh: number; Mlane: number; Vveh: number; Vlane: number; McVeh: number; McLane: number; Mfat: number; vehName: string;
}
export function liveAt(L: number, x: number): LiveAt {
  const M = milM(x, L);
  const trucks: Axle[][] = TRUCK_V.flatMap((v) => truckConfigs(v));
  const mT = scan(trucks, L, x, M, "max");
  const mD = scan([TANDEM], L, x, M, "max");
  const vT = scan(trucks, L, x, milVpos(x, L), "max");
  const vD = scan([TANDEM], L, x, milVpos(x, L), "max");
  const conc = (h: Hit) => h.axles.reduce((s, ax) => { const a = h.q + ax.d; return a >= -1e-9 && a <= L + 1e-9 ? s + ax.P * M(a) : s; }, 0);
  const vBest = vT.val >= vD.val ? vT : vD;
  const fat = scan(FATIGUE_TRUCK, L, x, M, "max");
  const Vlane = (LANE * (L - x) * (L - x)) / (2 * L);
  return {
    Mveh: Math.max(mT.val, mD.val), Mlane: (LANE * x * (L - x)) / 2,
    Vveh: Math.max(0, vBest.val), Vlane, McVeh: conc(vBest), McLane: Vlane * x,
    Mfat: Math.max(0, fat.val), vehName: mT.val >= mD.val ? "Camión" : "Tándem",
  };
}

/* ------------------------------------------------------------------ */
/*  Validación                                                         */
/* ------------------------------------------------------------------ */

export function validateAashto(inp: AashtoInputs): string[] {
  const e: string[] = [];
  const pos = (v: number, msg: string) => { if (!(v > 0)) e.push(msg); };
  pos(inp.L, "La luz de diseño L debe ser mayor que cero.");
  pos(inp.S, "La separación entre vigas S debe ser mayor que cero.");
  if (!(inp.nb >= 3)) e.push("El número de vigas debe ser al menos 3 (§4.6.2.2.2).");
  if (inp.overhang < 0) e.push("El volado no puede ser negativo.");
  if (inp.barrierW < 0) e.push("El ancho de la barrera no puede ser negativo.");
  if (!(inp.skew >= 0 && inp.skew <= 60)) e.push("El ángulo de esviaje debe estar entre 0° y 60°.");
  pos(inp.ts, "El espesor de la losa ts debe ser mayor que cero.");
  if (inp.haunch < 0) e.push("El espesor del acartelamiento no puede ser negativo.");
  pos(inp.fcDeck, "f'c de la losa debe ser mayor que cero.");
  pos(inp.Ag, "El área de la viga Ag debe ser mayor que cero.");
  pos(inp.Ig, "La inercia de la viga Ig debe ser mayor que cero.");
  pos(inp.h, "La altura de la viga h debe ser mayor que cero.");
  pos(inp.yb, "La distancia yb (fibra inferior al centroide) debe ser mayor que cero.");
  if (inp.yb >= inp.h && inp.h > 0) e.push("yb debe ser menor que la altura h de la viga.");
  pos(inp.bt, "El ancho del ala superior bt debe ser mayor que cero.");
  pos(inp.bw, "El ancho del alma bw debe ser mayor que cero.");
  pos(inp.fc, "f'c de la viga debe ser mayor que cero.");
  pos(inp.fci, "f'ci (transferencia) debe ser mayor que cero.");
  pos(inp.wc, "El peso unitario del concreto debe ser mayor que cero.");
  if (inp.supportW < 0 || inp.endDist < 0) e.push("El ancho del apoyo y la distancia al extremo de la viga no pueden ser negativos.");
  pos(inp.fpu, "fpu debe ser mayor que cero.");
  pos(inp.fpj, "El esfuerzo de tesado fpj debe ser mayor que cero.");
  if (inp.fpj > inp.fpu) e.push("fpj no puede superar fpu.");
  if (inp.lossT < 0 || inp.lossTot < inp.lossT) e.push("Las pérdidas totales deben ser ≥ las pérdidas por transferencia (y ambas ≥ 0).");
  if (inp.fpj - inp.lossTot <= 0) e.push("Las pérdidas totales dejan un esfuerzo efectivo fpe ≤ 0.");
  const ap = Math.max(0, inp.sQty) * strandAreaOf(inp.sType) + Math.max(0, inp.hQty) * strandAreaOf(inp.hType);
  if (!(ap > 0)) e.push("Defina al menos un torón (tipo y cantidad) en el pretensado.");
  if (inp.sQty > 0 && !(inp.sY > 0 && inp.sY < inp.h)) e.push("La posición y de los torones rectos debe estar entre 0 y h.");
  if (inp.hQty > 0) {
    if (!(inp.hYMid > 0 && inp.hYMid < inp.h)) e.push("La posición yMid de los torones harpeados debe estar entre 0 y h.");
    if (!(inp.hYEnd > 0 && inp.hYEnd < inp.h)) e.push("La posición yEnd de los torones harpeados debe estar entre 0 y h.");
    if (!(inp.hHp > 0 && inp.hHp <= 0.5)) e.push("El punto de harpeo debe estar entre 0 y 0.5·L.");
  }
  if (inp.As < 0) e.push("El área de acero pasivo As no puede ser negativa.");
  if (inp.As > 0 && !(inp.fyL > 0)) e.push("fy del acero pasivo debe ser mayor que cero.");
  if (inp.As > 0 && !(inp.ys > 0 && inp.ys < inp.h)) e.push("La posición ys del acero pasivo debe estar entre 0 y h.");
  if (!(inp.phiF > 0 && inp.phiF <= 1)) e.push("El factor φ de flexión debe estar entre 0 y 1.");
  if (!(inp.phiV > 0 && inp.phiV <= 1)) e.push("El factor φ de cortante debe estar entre 0 y 1.");
  if (inp.wBarrier < 0 || inp.diaphragm < 0 || inp.tws < 0 || inp.gws < 0) e.push("Las cargas permanentes no pueden ser negativas.");
  if (inp.IM < 0) e.push("El incremento por carga dinámica IM no puede ser negativo.");
  pos(inp.eta, "El modificador de carga η (ductilidad, redundancia, importancia) debe ser mayor que cero.");
  if (!(inp.rh >= 0 && inp.rh <= 100)) e.push("La humedad relativa media debe estar entre 0 y 100 %.");
  if (inp.pedP < 0 || inp.pedW < 0 || inp.bvInt < 0) e.push("La carga peatonal, el ancho efectivo de acera y el ancho de contacto losa–viga no pueden ser negativos.");
  pos(inp.gDC, "El factor γDC debe ser mayor que cero.");
  pos(inp.gDW, "El factor γDW debe ser mayor que cero.");
  pos(inp.gLL, "El factor γLL debe ser mayor que cero.");
  pos(inp.gLLs3, "El factor de Servicio III debe ser mayor que cero.");
  pos(inp.gFat, "El factor de Fatiga I debe ser mayor que cero.");
  pos(inp.fyv, "fy de los estribos debe ser mayor que cero.");
  pos(inp.legs, "El número de ramales debe ser mayor que cero.");
  pos(inp.rounding, "El redondeo de la separación s debe ser mayor que cero.");
  pos(inp.step, "El paso entre secciones debe ser mayor que cero.");
  if (inp.deflLimit < 0) e.push("El límite de deflexión L/n no puede ser negativo.");
  return e;
}

/* ------------------------------------------------------------------ */
/*  Factores de distribución de carga viva (§4.6.2.2)                  */
/* ------------------------------------------------------------------ */

function distribution(inp: AashtoInputs, nLanes: number, W: number, roadway: number, sec: { A: number; I: number; yt: number }, Eg: number, Ed: number): { d: DistributionResult; warnings: string[] } {
  const { S, L, ts, nb } = inp;
  const warnings: string[] = [];
  const n = Eg / Ed;
  const eg = sec.yt + inp.haunch + ts / 2;
  const Kg = n * (sec.I + sec.A * eg * eg);
  const kgTerm = Math.pow(Kg / (12 * L * ts ** 3), 0.1);
  const de = inp.overhang - inp.barrierW / 12;
  const th = (inp.skew * Math.PI) / 180;

  /* esviaje */
  const c1 = inp.skew < 30 ? 0 : 0.25 * Math.pow(Kg / (12 * L * ts ** 3), 0.25) * Math.pow(S / L, 0.5);
  const skewM = 1 - c1 * Math.pow(Math.tan(Math.min(th, Math.PI / 3)), 1.5);
  const skewV = 1 + 0.2 * Math.pow((12 * L * ts ** 3) / Kg, 0.3) * Math.tan(Math.min(th, Math.PI / 3));

  /* viga interior (Tabla 4.6.2.2.2b-1 y 4.6.2.2.3a-1, tipo k) */
  const m1 = 0.06 + Math.pow(S / 14, 0.4) * Math.pow(S / L, 0.3) * kgTerm;
  const m2 = 0.075 + Math.pow(S / 9.5, 0.6) * Math.pow(S / L, 0.2) * kgTerm;
  const v1 = 0.36 + S / 25;
  const v2 = 0.2 + S / 12 - Math.pow(S / 35, 2);
  const intM = (nLanes === 1 ? m1 : Math.max(m1, m2)) * skewM;
  const intV = (nLanes === 1 ? v1 : Math.max(v1, v2)) * skewV;
  const intMlabel = nLanes === 1 ? "1 carril" : m2 >= m1 ? "2+ carriles" : "1 carril";
  const intVlabel = nLanes === 1 ? "1 carril" : v2 >= v1 ? "2+ carriles" : "1 carril";

  /* viga exterior: regla de la palanca (§4.6.2.2.2d), e·g y cuerpo rígido (C4.6.2.2.2d) */
  const u1 = 2 - de; // posición de la primera rueda medida desde el eje de la viga exterior hacia el interior
  const lever = 1.2 * 0.5 * [u1, u1 + 6].reduce((s, u) => s + Math.max(0, (S - u) / S), 0);
  const eM = 0.77 + de / 9.1;
  const eV = 0.6 + de / 10;
  const ext2M = eM * m2;
  const ext2V = eV * v2 * skewV;
  const leverV = lever * skewV;

  const Xext = ((nb - 1) * S) / 2;
  const sumX2 = S * S * Array.from({ length: nb }, (_, j) => (j - (nb - 1) / 2) ** 2).reduce((a, b) => a + b, 0);
  let rigid = 0;
  const maxLanesRigid = Math.max(1, nLanes);
  for (let N = 1; N <= maxLanesRigid; N++) {
    const sumE = Array.from({ length: N }, (_, k) => Xext - (-de + 5 + 10 * k)).reduce((a, b) => a + b, 0);
    rigid = Math.max(rigid, multiplePresence(N) * (N / nb + (Xext * sumE) / sumX2));
  }
  if (!inp.rigid) rigid = 0;

  const candM: [number, string][] = [[lever, "palanca (1 carril)"]];
  const candV: [number, string][] = [[leverV, "palanca (1 carril)"]];
  if (nLanes >= 2) { candM.push([ext2M, "e·g interior (2+ carriles)"]); candV.push([ext2V, "e·g interior (2+ carriles)"]); }
  if (inp.rigid) { candM.push([rigid, "cuerpo rígido"]); candV.push([rigid * skewV, "cuerpo rígido"]); }
  const gm = candM.reduce((a, b) => (b[0] > a[0] ? b : a));
  const gv = candV.reduce((a, b) => (b[0] > a[0] ? b : a));

  /* rangos de aplicabilidad */
  if (S < 3.5 || S > 16) warnings.push(`S = ${S} ft fuera del rango de aplicabilidad 3.5–16 ft de los factores de distribución (Tabla 4.6.2.2.2b-1).`);
  if (ts < 4.5 || ts > 12) warnings.push(`ts = ${ts} in fuera del rango 4.5–12 in de los factores de distribución.`);
  if (L < 20 || L > 240) warnings.push(`L = ${L} ft fuera del rango 20–240 ft de los factores de distribución.`);
  if (nb < 4) warnings.push("Nb < 4: las fórmulas de la viga interior requieren al menos 4 vigas; verifique con regla de la palanca o un análisis refinado.");
  if (Kg < 10000 || Kg > 7e6) warnings.push(`Kg = ${Kg.toFixed(0)} in⁴ fuera del rango 10 000–7 000 000 in⁴.`);
  if (de < -1 || de > 5.5) warnings.push(`de = ${de.toFixed(2)} ft fuera del rango −1.0 a 5.5 ft de los factores de la viga exterior.`);
  if (inp.skew >= 30) warnings.push("Esviaje ≥ 30°: se aplicó la reducción de momento y el aumento de cortante (Tablas 4.6.2.2.2e-1 y 4.6.2.2.3c-1) en la viga interior; en la exterior solo el aumento de cortante.");

  const intDF: GirderDF = { m1: m1 * skewM, m2: m2 * skewM, lever: 0, rigid: 0, mGov: intM, v1: v1 * skewV, v2: v2 * skewV, vGov: intV, mGovLabel: intMlabel, vGovLabel: intVlabel, fat: (m1 * skewM) / 1.2 };
  const extDF: GirderDF = { m1: lever, m2: ext2M, lever, rigid, mGov: gm[0], v1: leverV, v2: ext2V, vGov: gv[0], mGovLabel: gm[1], vGovLabel: gv[1], fat: lever / 1.2 };
  return { d: { Kg, kgTerm, eg, n, nLanes, W, roadway, de, skewM, skewV, int: intDF, ext: extDF, eM, eV }, warnings };
}

/* ------------------------------------------------------------------ */
/*  Análisis de una viga (interior o exterior)                         */
/* ------------------------------------------------------------------ */

interface Common {
  mat: MaterialProps; df: DistributionResult; limits: StressLimits; Av: number; H: number; warnings: string[];
}

function analyze(inp: AashtoInputs, kind: AashtoKind, c: Common): AashtoResult {
  const { mat, df, limits, Av, H } = c;
  const { L } = inp;
  const half = L / 2;
  const gdf = kind === "int" ? df.int : df.ext;
  const warnings: string[] = [];

  /* ---- sección compuesta transformada ---- */
  const yt = inp.h - inp.yb;
  const bInt = Math.min((L * 12) / 4, 12 * inp.ts + Math.max(inp.bw, inp.bt / 2), inp.S * 12);
  const bEff = kind === "int" ? bInt : bInt / 2 + Math.min((L * 12) / 8, 6 * inp.ts + Math.max(inp.bw / 2, inp.bt / 4), inp.overhang * 12);
  const nTr = mat.Ed / mat.Eg;
  const bTr = bEff * nTr;
  const Adeck = bTr * inp.ts;
  const yDeck = inp.h + inp.haunch + inp.ts / 2;
  const Ac = inp.Ag + Adeck;
  const ybc = (inp.Ag * inp.yb + Adeck * yDeck) / Ac;
  const Ic = inp.Ig + inp.Ag * (ybc - inp.yb) ** 2 + (bTr * inp.ts ** 3) / 12 + Adeck * (yDeck - ybc) ** 2;
  const sec: SectionProps = {
    Ag: inp.Ag, Ig: inp.Ig, yb: inp.yb, yt, St: inp.Ig / yt, Sb: inp.Ig / inp.yb, h: inp.h, H, bEff, nTr, bTr, Ac, ybc, Ic,
    Sbc: Ic / ybc, Stc: Ic / (inp.h - ybc), Sdeck: Ic / (H - ybc),
  };

  /* ---- cargas permanentes por viga ---- */
  const slabTrib = kind === "int" ? inp.S : inp.S / 2 + inp.overhang;
  const loads: LoadSummary = {
    wGirder: (inp.Ag / 144) * inp.wc,
    wSlab: (inp.ts / 12) * slabTrib * inp.wc,
    wHaunch: (inp.haunch / 12) * (inp.bt / 12) * inp.wc,
    wBarrier: (2 * inp.wBarrier) / inp.nb,
    wDW: ((inp.tws / 12) * inp.gws * df.roadway) / inp.nb,
    Pdia: inp.diaphragm, slabTrib,
  };
  const w1 = loads.wGirder;
  const w2 = loads.wSlab + loads.wHaunch;
  const dist = (w: number, x: number) => (w * x * (L - x)) / 2;

  /* ---- acero de pretensado: perfil del torón ---- */
  const ApsS = mat.ApsS, ApsH = mat.ApsH, Aps = mat.Aps;
  const hpL = inp.hHp * L;
  const ybsH = (x: number) => (hpL > 0 && x < hpL ? inp.hYEnd + ((inp.hYMid - inp.hYEnd) * x) / hpL : inp.hYMid);
  const ybsAt = (x: number) => (ApsS * inp.sY + ApsH * ybsH(x)) / Aps;
  const yLowAt = (x: number) => {
    const ys: number[] = [];
    if (ApsS > 0) ys.push(inp.sY);
    if (ApsH > 0) ys.push(ybsH(x));
    if (inp.As > 0) ys.push(inp.ys);
    return Math.min(...ys);
  };
  const tanH = hpL > 0 ? (inp.hYEnd - inp.hYMid) / (hpL * 12) : 0;
  const sinH = tanH / Math.sqrt(1 + tanH * tanH);
  const ds = H - inp.ys;

  /* ---- desarrollo del torón (§5.11.4.2) ---- */
  const kappa = inp.h > 24 ? 1.6 : 1;
  const fpxAt = (x: number, fps: number) => {
    const xin = x * 12 + inp.endDist;
    const lt = mat.lt;
    const ld = kappa * (fps - (2 / 3) * mat.fpe) * mat.db;
    if (xin <= lt) return (mat.fpe * xin) / lt;
    if (xin >= ld || ld <= lt) return fps;
    return mat.fpe + ((fps - mat.fpe) * (xin - lt)) / (ld - lt);
  };

  /* ---- flexión en la sección x ---- */
  const b = bEff;
  const fcC = inp.fcDeck; // bloque de compresión con f'c de la losa (conservador)
  const b1 = beta1Of(fcC);
  interface Flex { ybs: number; dp: number; fps: number; fpx: number; c: number; a: number; epsT: number; phi: number; Mn: number; rect: boolean; de: number }
  const flexAt = (x: number): Flex => {
    const ybs = ybsAt(x);
    const dp = H - ybs;
    const k = mat.k;
    let cc = (Aps * inp.fpu + inp.As * inp.fyL) / (0.85 * fcC * b1 * b + (k * Aps * inp.fpu) / dp);
    let a = b1 * cc;
    let rect = true;
    if (a > inp.ts && b > inp.bt) {
      cc = (Aps * inp.fpu + inp.As * inp.fyL - 0.85 * fcC * (b - inp.bt) * inp.ts) / (0.85 * fcC * b1 * inp.bt + (k * Aps * inp.fpu) / dp);
      a = b1 * cc;
      rect = false;
    }
    const fpsFull = inp.fpu * (1 - (k * cc) / dp);
    const fpx = Math.min(fpsFull, fpxAt(x, fpsFull));
    let cUse = cc, aUse = a, rectUse = rect;
    if (fpx < fpsFull - 1e-9) {
      const T = Aps * fpx + inp.As * inp.fyL;
      let a2 = T / (0.85 * fcC * b);
      rectUse = true;
      if (a2 > inp.ts && b > inp.bt) { a2 = (T - 0.85 * fcC * (b - inp.bt) * inp.ts) / (0.85 * fcC * inp.bt); rectUse = false; }
      aUse = a2; cUse = a2 / b1;
    }
    const flange = rectUse ? 0 : 0.85 * fcC * (b - inp.bt) * inp.ts * (aUse / 2 - inp.ts / 2);
    const Mn = (Aps * fpx * (dp - aUse / 2) + inp.As * inp.fyL * (ds - aUse / 2) + flange) / 12;
    const dt = H - yLowAt(x);
    const epsT = cUse > 0 ? (0.003 * (dt - cUse)) / cUse : 0.05;
    const phi = Math.min(inp.phiF, Math.max(0.75, 0.75 + ((inp.phiF - 0.75) * (epsT - 0.002)) / 0.003));
    const T2 = Aps * fpx + inp.As * inp.fyL;
    const de = T2 > 0 ? (Aps * fpx * dp + inp.As * inp.fyL * ds) / T2 : dp;
    return { ybs, dp, fps: fpsFull, fpx, c: cUse, a: aUse, epsT, phi, Mn, rect: rectUse, de };
  };
  const dvAt = (x: number) => { const f = flexAt(x); return Math.max(0.9 * f.de, 0.72 * H, f.de - f.a / 2); };

  /* ---- sección crítica de cortante: dv desde la cara interior del apoyo (§5.7.3.2) ---- */
  let dvC = 0.72 * H;
  let xCrit = Math.min(half, inp.supportW / 24 + dvC / 12);
  for (let i = 0; i < 8; i++) { dvC = dvAt(xCrit); xCrit = Math.min(half, inp.supportW / 24 + dvC / 12); }

  /* ---- cargas en la sección x (por viga, sin factorar) ---- */
  const cache = new Map<number, ReturnType<typeof loadsAt>>();
  const IM = 1 + inp.IM / 100;
  function loadsAt(x: number) {
    const lv = liveAt(L, x);
    const dfM = gdf.mGov, dfV = gdf.vGov;
    const MDC1 = dist(w1, x), MDC2 = dist(w2, x) + (inp.diaphragm * x) / 2, MDC3 = dist(loads.wBarrier, x), MDW = dist(loads.wDW, x);
    const MLL = dfM * (IM * lv.Mveh + lv.Mlane);
    const VDC = (w1 + w2 + loads.wBarrier) * (half - x) + inp.diaphragm / 2;
    const VDW = loads.wDW * (half - x);
    const VLL = dfV * (IM * lv.Vveh + lv.Vlane);
    const McLL = dfM * (IM * lv.McVeh + lv.McLane);
    const MfatLL = gdf.fat * 1.15 * lv.Mfat;
    return { x, MDC1, MDC2, MDC3, MDW, MLL, VDC, VDW, VLL, McLL, MfatLL, MLLraw: lv.Mveh };
  }
  const getLoads = (x: number) => { const k = r6(x); let v = cache.get(k); if (!v) { v = loadsAt(x); cache.set(k, v); } return v; };

  /* ---- esfuerzos (compresión positiva) ---- */
  const ltFt = mat.lt;
  const stressAt = (x: number, ld: ReturnType<typeof loadsAt>, ybs: number): StressCheck => {
    const eta = Math.min(1, (x * 12 + inp.endDist) / ltFt);
    const Pi = mat.Pi * eta, Pe = mat.Pe * eta;
    const e = inp.yb - ybs;
    const A = inp.Ag, St = sec.St, Sb = sec.Sb;
    const Mnc = (ld.MDC1 + ld.MDC2) * 12;
    const Mperm = (ld.MDC3 + ld.MDW) * 12;
    const MLLk = ld.MLL * 12;
    const relTop = Pi / A - (Pi * e) / St + (ld.MDC1 * 12) / St;
    const relBot = Pi / A + (Pi * e) / Sb - (ld.MDC1 * 12) / Sb;
    const pTop = Pe / A - (Pe * e) / St + Mnc / St;
    const pBot = Pe / A + (Pe * e) / Sb - Mnc / Sb;
    const dTop = inp.h - ybc, dBot = ybc, dDeck = H - ybc;
    const topPerm = pTop + (Mperm * dTop) / Ic;
    const topTot = pTop + ((Mperm + MLLk) * dTop) / Ic;
    const botIII = pBot - ((Mperm + inp.gLLs3 * MLLk) * dBot) / Ic;
    const deckPerm = (nTr * Mperm * dDeck) / Ic;
    const deckTot = (nTr * (Mperm + MLLk) * dDeck) / Ic;
    const fatTop = 0.5 * topPerm + (inp.gFat * ld.MfatLL * 12 * dTop) / Ic;
    const comp = (s: number, lim: number) => (lim > 0 ? Math.max(0, s) / lim : 0);
    const tens = (s: number, lim: number) => (lim > 0 ? (s < -1e-6 ? -s / lim : 0) : -s > 1e-3 ? 1 + -s : 0);
    const dcRelTop = Math.max(comp(relTop, limits.relComp), tens(relTop, limits.relTens));
    const dcRelBot = Math.max(comp(relBot, limits.relComp), tens(relBot, limits.relTens));
    const dcTopPerm = comp(topPerm, limits.compPerm);
    const dcTopTot = comp(topTot, limits.compTot);
    const dcBotIII = Math.max(tens(botIII, limits.tensIII), 0);
    const dcDeckPerm = comp(deckPerm, limits.deckPerm);
    const dcDeckTot = comp(deckTot, limits.deckTot);
    const dcFat = comp(fatTop, limits.fat);
    const dc = Math.max(dcRelTop, dcRelBot, dcTopPerm, dcTopTot, dcBotIII, dcDeckPerm, dcDeckTot, dcFat);
    return { relTop, relBot, topPerm, topTot, botIII, deckPerm, deckTot, fatTop, dcRelTop, dcRelBot, dcTopPerm, dcTopTot, dcBotIII, dcDeckPerm, dcDeckTot, dcFat, dc, ok: dc <= 1.0001 };
  };

  /* ---- cortante en la sección x (evaluado en xe = máx(x, xCrit)) ---- */
  const phiV = inp.phiV;
  const fcSqrt = Math.sqrt(inp.fc);
  const cotOf = (thetaDeg: number) => 1 / Math.tan((thetaDeg * Math.PI) / 180);
  const shearAt = (x: number): AashtoShear => {
    const xe = Math.max(x, xCrit);
    let bar = inp.stirrupBar, from = -Infinity;
    for (const r of inp.barRanges) if (r.bar in STIRRUP_BARS && r.from <= x + 1e-9 && r.from >= from) { bar = r.bar; from = r.from; }
    const Av = (STIRRUP_BARS[bar]?.area ?? 0) * inp.legs;
    const ld = getLoads(xe);
    const f = flexAt(xe);
    const dv = Math.max(0.9 * f.de, 0.72 * H, f.de - f.a / 2);
    const Vu = inp.eta * (inp.gDC * ld.VDC + inp.gDW * ld.VDW + inp.gLL * ld.VLL);
    const Mu = inp.eta * (inp.gDC * (ld.MDC1 + ld.MDC2 + ld.MDC3) + inp.gDW * ld.MDW + inp.gLL * ld.McLL);
    const Vp = xe < hpL ? ApsH * mat.fpe * sinH : 0;
    const Veff = Math.abs(Vu - Vp);
    const MuIn = Math.max(Math.abs(Mu) * 12, Veff * dv);
    const num = MuIn / dv + Veff - Aps * 0.7 * inp.fpu;
    let eps = num / (ES * inp.As + EP * Aps);
    if (eps < 0) eps = Math.max(-0.0004, num / (ES * inp.As + EP * Aps + mat.Eg * 0.5 * inp.Ag));
    eps = Math.min(eps, 0.006);
    const beta = 4.8 / (1 + 750 * eps);
    const theta = 29 + 3500 * eps;
    const cot = cotOf(theta);
    const Vc = 0.0316 * beta * fcSqrt * inp.bw * dv;
    const VsReq = Vu / phiV - Vc - Vp;
    const sTheo = VsReq > 1e-9 ? (Av * inp.fyv * dv * cot) / VsReq : 0;
    const vuRatio = Math.abs(Vu - phiV * Vp) / (phiV * inp.bw * dv);
    const sMax = vuRatio < 0.125 * inp.fc ? Math.min(0.8 * dv, 24) : Math.min(0.4 * dv, 12);
    const sMin = (Av * inp.fyv) / (0.0316 * fcSqrt * inp.bw);
    const needsMin = Vu > 0.5 * phiV * (Vc + Vp) + 1e-9;
    let sReq = 0;
    if (VsReq > 1e-9) sReq = Math.min(sTheo, sMax, sMin);
    else if (needsMin) sReq = Math.min(sMax, sMin);
    const sReal = sReq > 0 ? Math.floor(sReq / inp.rounding + 1e-9) * inp.rounding : 0;
    const VsProv = sReal > 0 ? (Av * inp.fyv * dv * cot) / sReal : 0;
    const VnMax = 0.25 * inp.fc * inp.bw * dv + Vp;
    const Vn = Math.min(Vc + VsProv + Vp, VnMax);
    const phiVn = phiV * Vn;
    const dc = phiVn > 0 ? Vu / phiVn : 0;
    /* refuerzo longitudinal (§5.7.3.5) */
    const Vs = Math.min(VsProv, Vu / phiV);
    const shearTerm = (Math.abs(Vu / phiV - Vp) - 0.5 * Vs) * cot;
    const fl = flexAt(x < xCrit ? Math.max(x, inp.supportW / 24) : xe);
    const longCap = Aps * fl.fpx + inp.As * inp.fyL;
    const longReq = x < xCrit - 1e-9 ? Math.max(0, shearTerm) : Math.max(0, (Math.abs(Mu) * 12) / (dv * Math.max(f.phi, 0.5)) + shearTerm);
    const longDc = longCap > 0 ? longReq / longCap : longReq > 0 ? Infinity : 0;
    let status: Status = "ok";
    if (Vu > phiV * VnMax + 1e-9 || (sReq > 0 && sReal <= 0) || (VsReq > 1e-9 && dc > 1.0001)) status = "fail";
    else if (VsReq <= 1e-9 && needsMin) status = "min";
    else if (VsReq <= 1e-9 && !needsMin) status = "none";
    return { bar, Av, xe, Vu, Mu, dv, eps, theta, beta, Vc, Vp, VsReq, sTheo, sMax, sMin, sReq, sReal, VsProv, phiVn, phiVnMax: phiV * VnMax, dc, vuRatio, needsMin, longReq, longCap, longDc, longOk: longDc <= 1.0001, status };
  };

  /* ---- fila completa ---- */
  const fr = mat.fr;
  const rowAt = (x: number, isStation: boolean): AashtoRow => {
    const ld = getLoads(x);
    const f = flexAt(x);
    const Mdnc = (ld.MDC1 + ld.MDC2) * 12;
    const eta = Math.min(1, (x * 12 + inp.endDist) / ltFt);
    const e = inp.yb - f.ybs;
    const fcpe = (mat.Pe * eta) / inp.Ag + (mat.Pe * eta * e) / sec.Sb;
    const McrIn = (1.6 * fr + 1.1 * fcpe) * sec.Sbc - Mdnc * (sec.Sbc / sec.Sb - 1);
    const Mcr = McrIn / 12;
    const Mu = inp.eta * (inp.gDC * (ld.MDC1 + ld.MDC2 + ld.MDC3) + inp.gDW * ld.MDW + inp.gLL * ld.MLL);
    const Vu0 = inp.eta * (inp.gDC * ld.VDC + inp.gDW * ld.VDW + inp.gLL * ld.VLL);
    const phiMn = f.phi * f.Mn;
    const Mmin = Math.min(1.33 * Mu, Math.max(Mcr, 0));
    const hasM = Mu > 1e-6;
    const dcM = hasM && phiMn > 0 ? Mu / phiMn : 0;
    const dcMin = hasM && phiMn > 0 ? Mmin / phiMn : 0;
    const flexStatus: FlexStatus = !hasM ? "none" : dcM > 1.0001 || dcMin > 1.0001 ? "fail" : "ok";
    const sh = shearAt(x);
    return {
      x, xe: sh.xe, isStation, isSupport: x < 1e-9, isCritical: Math.abs(x - xCrit) < 1e-6 && xCrit > 1e-6, isMid: Math.abs(x - half) < 1e-6, clamped: x < xCrit - 1e-9,
      MDC1: ld.MDC1, MDC2: ld.MDC2, MDC3: ld.MDC3, MDW: ld.MDW, MLL: ld.MLL, MLLraw: ld.MLLraw,
      VDC: ld.VDC, VDW: ld.VDW, VLL: ld.VLL, Mu, Vu: Vu0,
      MsI: ld.MDC1 + ld.MDC2 + ld.MDC3 + ld.MDW + ld.MLL, MsIII: ld.MDC1 + ld.MDC2 + ld.MDC3 + ld.MDW + inp.gLLs3 * ld.MLL,
      ybs: f.ybs, dp: f.dp, fps: f.fps, fpx: f.fpx, c: f.c, a: f.a, epsT: f.epsT, phi: f.phi, Mn: f.Mn, phiMn,
      Mcr, Mmin, dcM, dcMin, flexStatus,
      stress: stressAt(x, ld, f.ybs), shear: sh,
    };
  };

  /* ---- estaciones ---- */
  const stSet = new Set<number>([0, r6(half)]);
  if (xCrit > 1e-6 && xCrit < half - 1e-6) stSet.add(r6(xCrit));
  for (let x = inp.step; x < half - 1e-6; x += inp.step) if (x > xCrit + 1e-6) stSet.add(r6(x));
  const stations = Array.from(stSet).sort((a, b) => a - b);
  const denseSet = new Set<number>(stations);
  for (let i = 0; i <= 40; i++) denseSet.add(r6((half * i) / 40));
  const allX = Array.from(denseSet).sort((a, b) => a - b);
  const dense = allX.map((x) => rowAt(x, stSet.has(x)));
  const rows = dense.filter((r) => r.isStation);

  /* ---- zonas de estribos ---- */
  const zones: AashtoZone[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const from = rows[i].x, to = rows[i + 1].x, s = rows[i].shear.sReal, bar = rows[i].shear.bar;
    const last = zones[zones.length - 1];
    if (last && last.s === s && last.bar === bar) last.to = to;
    else zones.push({ from, to, s, count: 0, status: rows[i].shear.status, bar, Av: rows[i].shear.Av });
  }
  zones.forEach((z) => { z.count = z.s > 0 ? Math.ceil(((z.to - z.from) * 12) / z.s - 1e-9) : 0; });
  const stirrupsHalf = zones.reduce((a, z) => a + z.count, 0);

  /* ---- deflexión por carga viva (§3.6.1.3.2, §2.5.2.6.2) ---- */
  const Eg = mat.Eg, Lin = L * 12;
  const dPoint = (a: number) => { const aa = Math.min(a, L - a) * 12; return (aa * (3 * Lin * Lin - 4 * aa * aa)) / (48 * Eg * Ic); };
  let dTruck = 0;
  for (const axles of truckConfigs(14)) {
    for (let q = -28; q <= L + 1e-9; q += 0.05) {
      let s = 0;
      for (const ax of axles) { const a = q + ax.d; if (a >= 0 && a <= L) s += ax.P * dPoint(a); }
      if (s > dTruck) dTruck = s;
    }
  }
  const dLane = (5 * (LANE / 12) * Lin ** 4) / (384 * Eg * Ic);
  const nl = df.nLanes;
  const dfDefl = (multiplePresence(nl) * nl) / inp.nb;
  const dT = IM * dTruck, dTL = 0.25 * IM * dTruck + dLane;
  const dMax = Math.max(dT, dTL);
  const dDelta = dfDefl * dMax;
  const dLimit = inp.deflLimit > 0 ? Lin / inp.deflLimit : Infinity;
  const defl: DeflResult = {
    truck: dfDefl * dT, lane: dfDefl * dTL, delta: dDelta, limit: dLimit, dc: isFinite(dLimit) ? dDelta / dLimit : 0, df: dfDefl,
    ok: dDelta <= dLimit + 1e-9, governs: dT >= dTL ? "camión solo" : "25 % camión + carril",
  };

  /* ---- camión crítico a mitad de luz (para el esquema) ---- */
  const mid = scan(TRUCK_V.flatMap((v) => truckConfigs(v)), L, half, milM(half, L), "max");
  const tan = scan([TANDEM], L, half, milM(half, L), "max");
  const useTruck = mid.val >= tan.val;
  const best = useTruck ? mid : tan;
  const truckMid: TruckPosition = {
    name: useTruck ? "Camión de diseño" : "Tándem de diseño",
    axles: best.axles.map((ax) => ({ P: ax.P, pos: best.q + ax.d })),
    M: best.val, v: best.axles.length === 3 ? (best.axles[0].P === 32 ? best.axles[1].d - best.axles[0].d : best.axles[2].d - best.axles[1].d) : 4,
  };

  /* ---- resumen ---- */
  const rMid = dense[dense.length - 1];
  const rCrit = dense.find((r) => r.isCritical) ?? dense[0];
  const failFlex = rows.filter((r) => r.dcM > 1.0001).length;
  const failMin = rows.filter((r) => r.dcMin > 1.0001).length;
  const failShear = rows.filter((r) => r.shear.status === "fail").length;
  const failStress = rows.filter((r) => !r.stress.ok).length;
  const failLong = rows.filter((r) => !r.shear.longOk).length;
  const util = Math.max(0, ...dense.map((r) => Math.max(r.dcM, r.dcMin, r.shear.dc, r.stress.dc, isFinite(r.shear.longDc) ? r.shear.longDc : 5)));
  if (failFlex) warnings.push("La resistencia a flexión φMn es menor que Mu en alguna sección: aumente el número de torones, f'c o la altura.");
  if (failMin) warnings.push("No se cumple el refuerzo mínimo por flexión (φMn ≥ mín(1.33·Mu, Mcr)) en alguna sección (§5.6.3.3).");
  if (failStress) warnings.push("Algún esfuerzo en transferencia o servicio supera los límites de §5.9.2. Revise la excentricidad (harpeo), las pérdidas o f'c / f'ci.");
  if (failShear) warnings.push("Hay secciones de cortante que no cumplen (φVn,máx, separación menor al redondeo o D/C > 1). Aumente la sección, f'c o el refuerzo transversal.");
  if (failLong) warnings.push("El refuerzo longitudinal no basta para resistir el cortante y el momento (§5.7.3.5). Considere más torones o desarrollo adicional en apoyos.");
  if (!defl.ok) warnings.push("La deflexión por carga viva supera el límite L/" + inp.deflLimit + " (§2.5.2.6.2, criterio opcional).");
  if (rows.some((r) => r.shear.sReq > 0 && r.shear.sReq < 2 && r.shear.status !== "fail")) warnings.push("Se requieren separaciones de estribos menores a 2 in en alguna sección: considere una barra mayor o más ramales.");
  if (mat.fpe < 0.5 * inp.fpu) warnings.push("fpe < 0.5·fpu: la expresión aproximada de fps (§5.6.3.1.1) exige fpe ≥ 0.5·fpu.");
  if (inp.fpj > 0.75 * inp.fpu + 1e-6) warnings.push("fpj > 0.75·fpu: excede el límite de tesado de torones de baja relajación (Tabla 5.9.2.2-1).");
  if (mat.fpi > 0.74 * inp.fpu + 1e-6) warnings.push("fpi > 0.74·fpu: excede el esfuerzo permitido inmediatamente después de la transferencia.");
  if (inp.fci > inp.fc) warnings.push("f'ci es mayor que f'c: revise los datos de resistencia.");
  if (inp.fc > 10) warnings.push("f'c > 10 ksi: verifique las limitaciones de √f'c en cortante (§5.7.2.8) y las propiedades del concreto de alta resistencia.");
  if (xCrit >= half - 1e-6) warnings.push("La sección crítica de cortante alcanza el centro de luz: revise la luz y el ancho de apoyo.");

  return {
    ok: true, kind, auto: inp.girder === "auto", inp, mat, sec, df, loads, limits,
    rows, dense, zones, stirrupsHalf, stirrupsTotal: stirrupsHalf * 2, xCrit, dvCrit: dvC, Av, H,
    flex: { phiMnMid: rMid.phiMn, MuMid: rMid.Mu, fpsMid: rMid.fps, cMid: rMid.c, aMid: rMid.a, epsMid: rMid.epsT, phiMid: rMid.phi, rectMid: rMid.a <= inp.ts + 1e-9 },
    defl, truckMid,
    Ru: rows[0].Vu, MuMax: rMid.Mu, VuCrit: rCrit.shear.Vu, VuMax: rows[0].Vu,
    failFlex, failMin, failShear, failStress, failLong,
    allOk: failFlex + failMin + failShear + failStress + failLong === 0 && defl.ok,
    util, compare: [], warnings: [...c.warnings, ...warnings],
  };
}

/* ------------------------------------------------------------------ */
/*  Punto de entrada                                                   */
/* ------------------------------------------------------------------ */

export function calculateAashto(inp: AashtoInputs): AashtoResult | AashtoError {
  const errors = validateAashto(inp);
  if (errors.length) return { ok: false, errors };
  const warnings: string[] = [];

  const Eg = EcOf(inp.fc, inp.wc), Ed = EcOf(inp.fcDeck, inp.wc), Eci = EcOf(inp.fci, inp.wc);
  const ApsS = Math.max(0, inp.sQty) * strandAreaOf(inp.sType);
  const ApsH = Math.max(0, inp.hQty) * strandAreaOf(inp.hType);
  const Aps = ApsS + ApsH;
  const fpe = inp.fpj - inp.lossTot, fpi = inp.fpj - inp.lossT;
  const fpy = 0.9 * inp.fpu;
  const dbs = [inp.sQty > 0 ? strandDiaOf(inp.sType) : 0, inp.hQty > 0 ? strandDiaOf(inp.hType) : 0];
  const db = Math.max(...dbs, 0.375);
  const mat: MaterialProps = {
    Eg, Ed, Eci, n: Ed / Eg, fr: 0.24 * Math.sqrt(inp.fc), beta1: beta1Of(inp.fcDeck), fpe, fpi, fpy,
    k: 2 * (1.04 - fpy / inp.fpu), Pe: Aps * fpe, Pi: Aps * fpi, Aps, ApsS, ApsH, db, lt: 60 * db,
  };

  const H = inp.h + inp.haunch + inp.ts;
  const W = (inp.nb - 1) * inp.S + 2 * inp.overhang;
  const roadway = W - (2 * inp.barrierW) / 12;
  const autoLanes = Math.floor(roadway / 12 + 1e-9);
  const nLanes = inp.nLanes > 0 ? Math.round(inp.nLanes) : autoLanes;
  if (nLanes < 1) return { ok: false, errors: ["El ancho de calzada no permite al menos un carril de diseño de 12 ft: aumente S, el número de vigas o el volado."] };
  if (inp.nLanes > 0 && inp.nLanes > autoLanes) warnings.push(`Se fijaron ${inp.nLanes} carriles pero el ancho de calzada (${roadway.toFixed(1)} ft) solo admite ${autoLanes} (§3.6.1.1.1).`);

  const Av = (STIRRUP_BARS[inp.stirrupBar]?.area ?? 0) * inp.legs;
  if (!(Av > 0)) return { ok: false, errors: ["Defina una barra de estribo y el número de ramales."] };

  const { d: dfr, warnings: dfw } = distribution(inp, nLanes, W, roadway, { A: inp.Ag, I: inp.Ig, yt: inp.h - inp.yb }, Eg, Ed);
  warnings.push(...dfw);

  const sq = (v: number) => Math.sqrt(v);
  const limits: StressLimits = {
    relComp: 0.65 * inp.fci,
    relTens: inp.releaseRule === "bonded" ? 0.24 * sq(inp.fci) : Math.min(0.0948 * sq(inp.fci), 0.2),
    compPerm: 0.45 * inp.fc, compTot: 0.6 * inp.fc,
    tensIII: inp.tensionRule === "019" ? 0.19 * sq(inp.fc) : inp.tensionRule === "severe" ? Math.min(0.0948 * sq(inp.fc), 0.19) : 0,
    deckPerm: 0.45 * inp.fcDeck, deckTot: 0.6 * inp.fcDeck, fat: 0.4 * inp.fc,
  };

  const common: Common = { mat, df: dfr, limits, Av, H, warnings };
  const kinds: AashtoKind[] = inp.girder === "auto" ? ["int", "ext"] : [inp.girder];
  const results = kinds.map((k) => analyze(inp, k, common));
  const gov = results.reduce((a, b) => (b.util > a.util ? b : a));
  const compare = results.map((r) => ({ kind: r.kind, util: r.util, MuMid: r.MuMax, dfM: (r.kind === "int" ? dfr.int : dfr.ext).mGov, dfV: (r.kind === "int" ? dfr.int : dfr.ext).vGov }));
  const out: AashtoResult = { ...gov, compare };
  if (inp.girder !== "auto") {
    const other: AashtoKind = inp.girder === "int" ? "ext" : "int";
    const og = (other === "int" ? dfr.int : dfr.ext), cg = (inp.girder === "int" ? dfr.int : dfr.ext);
    if (og.mGov > cg.mGov * 1.001 || og.vGov > cg.vGov * 1.001) out.warnings = [...out.warnings, `La viga ${other === "int" ? "interior" : "exterior"} tiene factores de distribución mayores; seleccione «Gobernante» para verificar ambas.`];
  }
  return out;
}
