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

export const ANCHOR_GRADES: Record<AnchorGrade, { label: string; Fub: number; phi: number }> = {
  "F1554-36": { label: "ASTM F1554 Gr. 36", Fub: 58, phi: 0.65 },
  "F1554-55": { label: "ASTM F1554 Gr. 55", Fub: 75, phi: 0.65 },
  "F1554-105": { label: "ASTM F1554 Gr. 105", Fub: 125, phi: 0.8 },
  A307: { label: "ASTM A307", Fub: 60, phi: 0.65 },
  A325: { label: "ASTM A325", Fub: 120, phi: 0.8 },
};

/** Coeficientes normativos centralizados (verificar contra la edición de AASHTO LRFD vigente en el proyecto) */
export const LIM = {
  A: {
    sigmaMax: 1.25, // ksi, laminado (14.7.6.3.2)
    sigmaGS: 1.25, // σs ≤ 1.25·G·S
    fixedBoost: 1.1, // +10 % si se impide la deformación por cortante
    strainMax: 0.07, // ε instantánea por capa, servicio sin IM (14.7.6.3.3)
    uplift: 0.5, // σs ≥ 0.5·G·S·(L/hri)²·θ/n (14.7.6.3.5)
    slender: 1 / 3, // H ≤ L/3 y W/3 (14.7.6.3.6)
    sOverN: { few: 22, many: 20 }, // aplicabilidad: S²/n < 22 (≤2 capas internas) ó 20 (≥3)
  },
  B: {
    free: { max: 1.6, gs: 1.66, ll: 0.66 }, // 14.7.5.3.2-1/2
    fixed: { max: 1.75, gs: 2.0, ll: 1.0 }, // 14.7.5.3.2-3/4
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
    slipFrac: 0.2, // asegurar si H > 0.2·Pmin
    bulk: 450, // ksi, módulo volumétrico del elastómero
    gTolDefault: 15, // % tolerancia de G (M251)
    jointLL: 0.125, // in, deflexión relativa admisible por carga viva en juntas
  },
} as const;

export interface BearingInputs {
  project: string;
  element: string;
  author: string;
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
  Hext: number; // kip, fuerza horizontal externa de diseño (sismo, viento, frenado)
  anchorGrade: AnchorGrade;
  anchorDia: number; // in
  anchorQty: number;
  threadsInShear: boolean;
}

export const DEFAULT_BEARING: BearingInputs = {
  project: "Proyecto de Ejemplo",
  element: "Apoyo extremo · viga V-01",
  author: "",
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
  estimated?: boolean; // basado en un modelo analítico, no en curvas de ensayo
  advisory?: boolean; // informativo: no gobierna el veredicto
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
  strain: { Ec: number; Eeff: number; epsTL: number; epsLL: number; epsTLcover: number; dTL: number; dLL: number; dCreep: number; estimated: boolean };
  combined: { gaSt: number; gaCy: number; grSt: number; grCy: number; gsSt: number; gsCy: number; total: number };
  stab: StabilityResult;
  reinf: { hsSvc: number; hsFat: number; hsReq: number; hsProv: number };
  anchor: { required: boolean; reason: string; slipLimit: number; Hslip: number; Hd: number; Ab: number; phiRn1: number; nReq: number; nProv: number; grade: string };
  checks: Check[];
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
const mk = (inp: BearingInputs) => inp;

export function validateBearing(inp: BearingInputs): string[] {
  const e: string[] = [];
  const pos = (v: number, m: string) => { if (!(v > 0)) e.push(m); };
  if (!(inp.PDC >= 0 && inp.PDW >= 0 && inp.PLL >= 0)) e.push("Las reacciones no pueden ser negativas.");
  if (!(inp.PDC + inp.PDW + inp.PLL > 0)) e.push("Ingrese al menos una reacción vertical (PDC, PDW o PLL).");
  pos(inp.L, "La longitud L del apoyo debe ser mayor que cero.");
  pos(inp.W, "El ancho W del apoyo debe ser mayor que cero.");
  pos(inp.hri, "El espesor de capa interna hri debe ser mayor que cero.");
  if (!(inp.nInt >= 1) || Math.abs(inp.nInt - Math.round(inp.nInt)) > 1e-9) e.push("El número de capas internas debe ser un entero ≥ 1.");
  pos(inp.hre, "El espesor de capa de cubierta hre debe ser mayor que cero.");
  pos(inp.hs, "El espesor de placa de acero hs debe ser mayor que cero.");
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

export function analyzeBearing(raw: BearingInputs): BearingResult | BearingError {
  const inp = mk(raw);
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
  const dLong = inp.gTU * dO * inp.subFactor + inp.dExtra;
  const dRes = Math.hypot(dLong, inp.dTrans);
  const dBr = inp.Hbr > 0 ? (inp.Hbr * hrt) / (Gmin * A) : 0;
  const dS = dRes + dBr;
  const kShear = (Gmax * A) / hrt;
  const Hth = kShear * dRes; // fuerza térmica transmitida (G máximo)
  const Hbu = Hth;

  /* ---- rotaciones ---- */
  const slope = inp.bevel ? 0 : Math.abs(inp.slopePct) / 100;
  const thxSt = Math.max(0, inp.thPerm + inp.thTol + slope);
  const thxCy = Math.max(0, inp.thLL);
  const thzSt = Math.max(0, inp.thPermZ + inp.thTolZ);
  const thzCy = Math.max(0, inp.thLLZ);
  const thx = thxSt + thxCy, thz = thzSt + thzCy;
  const rotTerm = (tx: number, tz: number) => (tx * sq(inp.L / inp.hri) + tz * sq(inp.W / inp.hri)) / nEff;
  const rotS = rotTerm(thx, thz);
  if (!inp.bevel && slope > 0.01) warnings.push(`El asiento está fuera de nivel ${(slope * 100).toFixed(2)} % (> 1 %): AASHTO exige placa de asiento biselada que deje el apoyo horizontal.`);
  if (thx + thz > 0.04) warnings.push("La rotación de diseño supera 0.04 rad: revise los datos o considere otro tipo de apoyo.");

  /* ---- deformación axial (modelo analítico; sustituible por curvas del Art. C14.7.5.3.3) ---- */
  const kappa = hd.kappa;
  const Ec = 3 * Gnom * (1 + 2 * kappa * sq(S));
  const Eeff = 1 / (1 / Ec + 1 / LIM.common.bulk);
  const epsOf = (sig: number, Sx: number) => {
    const E1 = 3 * Gnom * (1 + 2 * kappa * sq(Sx));
    return (inp.epsFactor * sig) / (1 / (1 / E1 + 1 / LIM.common.bulk));
  };
  const sTLn = (PD + PLLn) / A, sLLn = PLLn / A;
  const modelTL = inp.epsTL <= 0, modelLL = inp.epsLL <= 0;
  const estimated = modelTL || modelLL;
  const epsTL = modelTL ? epsOf(sTLn, S) : inp.epsTL;
  const epsLL = modelLL ? epsOf(sLLn, S) : inp.epsLL;
  const epsTLcover = modelTL ? epsOf(sTLn, Sc) : inp.epsTL;
  const dTL = inp.nInt * epsTL * inp.hri + 2 * epsTLcover * inp.hre;
  const dLL = inp.nInt * epsLL * inp.hri + 2 * (modelLL ? epsOf(sLLn, Sc) : inp.epsLL) * inp.hre;
  const epsDL = (Sx: number) => (modelTL ? epsOf(sD, Sx) : (inp.epsTL * sD) / Math.max(sTLn, 1e-9));
  const dDL = inp.nInt * epsDL(S) * inp.hri + 2 * epsDL(Sc) * inp.hre;
  const dCreep = hd.creep * dDL;

  /* ---- deformaciones de corte combinadas (Método B) ---- */
  const Gs = Gmin * S;
  const gaSt = (LIM.B.Da * sD) / Gs, gaCy = (LIM.B.Da * sL) / Gs;
  const grSt = LIM.B.Dr * rotTerm(thxSt, thzSt), grCy = LIM.B.Dr * rotTerm(thxCy, thzCy);
  const gsSt = dRes / hrt, gsCy = dBr / hrt;
  const gTotal = gaSt + grSt + gsSt + LIM.B.cyAmp * (gaCy + grCy + gsCy);

  /* ---- estabilidad ---- */
  const stab = stability(inp.L, inp.W, S, hrt, Gmin, fixed);

  /* ---- refuerzo ---- */
  const hsSvc = (3 * hmax * sTL) / inp.Fy;
  const hsFat = (2 * hmax * sL) / LIM.common.dFth;
  const hsReq = Math.max(hsSvc, hsFat, LIM.common.hsMin);

  /* ---- anclaje (Art. 14.7.x.4 y 14.8.3) ---- */
  const slipLimit = LIM.common.slipFrac * Pmin;
  const Hslip = Hth + inp.Hbr;
  const needAnchor = fixed || Hslip > slipLimit + 1e-9 || inp.Hext > slipLimit + 1e-9;
  const reason = fixed ? "apoyo fijo contra traslación" : Hslip > slipLimit + 1e-9 ? `H = ${Hslip.toFixed(2)} kip > 0.2·Pmin = ${slipLimit.toFixed(2)} kip (deslizamiento)` : inp.Hext > slipLimit + 1e-9 ? "fuerza horizontal externa > 0.2·Pmin" : "no requerido";
  const Hd = fixed ? inp.Hext : Math.max(Hslip, inp.Hext);
  const ag = ANCHOR_GRADES[inp.anchorGrade];
  const Ab = (Math.PI * sq(inp.anchorDia)) / 4;
  const phiRn1 = ag.phi * (inp.threadsInShear ? 0.38 : 0.48) * Ab * ag.Fub;
  const nReq = phiRn1 > 0 ? Math.ceil(Hd / phiRn1 - 1e-9) : 0;

  /* ================= verificaciones ================= */
  const checks: Check[] = [];
  const add = (c: Omit<Check, "dc" | "ok" | "scope"> & { scope?: Check["scope"] }) => {
    const dc = c.capacity === Infinity ? 0 : c.capacity > 0 ? c.demand / c.capacity : c.demand > 0 ? Infinity : 0;
    checks.push({ scope: "bearing", ...c, dc, ok: dc <= 1.0001 });
  };
  const Gm = (v: number) => v.toFixed(3);

  /* geometría general */
  add({ id: "geo-cover", group: "Geometría", clause: "14.7.5.1 / 14.7.6.1", label: "Capa de cubierta ≤ 70 % de la capa interna", expr: "hre ≤ 0.7·hri", demand: inp.hre, capacity: LIM.common.cover * inp.hri, unit: "in" });
  if (inp.Lmax > 0) add({ id: "geo-L", group: "Geometría", clause: "Proyecto", label: "Longitud L ≤ espacio disponible", expr: "L ≤ Lmax", demand: inp.L, capacity: inp.Lmax, unit: "in" });
  if (inp.Wmax > 0) add({ id: "geo-W", group: "Geometría", clause: "Proyecto", label: "Ancho W ≤ ala inferior − holguras", expr: "W ≤ Wmax", demand: inp.W, capacity: inp.Wmax, unit: "in" });

  if (method === "A") {
    const n = inp.nInt;
    const lim = n <= 2 ? LIM.A.sOverN.few : LIM.A.sOverN.many;
    add({ id: "A-applic", group: "Geometría", clause: "14.7.6.1", label: "Aplicabilidad del Método A: S²/n", expr: `S²/n < ${lim}`, demand: sq(S) / n, capacity: lim, unit: "", note: "Si no se cumple, use el Método B." });
    const boost = fixed ? LIM.A.fixedBoost : 1;
    const sLim = Math.min(LIM.A.sigmaMax, LIM.A.sigmaGS * Gs) * boost;
    add({ id: "A-sigma", group: "Compresión", clause: "14.7.6.3.2", label: "Esfuerzo de compresión por carga total", expr: `σs ≤ min(1.25 ksi, 1.25·G·S)${fixed ? " ×1.10" : ""}`, demand: sTL, capacity: sLim, unit: "ksi", note: `Gmin = ${Gm(Gmin)} ksi, S = ${S.toFixed(2)}` });
    add({ id: "A-defl", group: "Servicio", clause: "14.7.6.3.3", label: "Deformación axial instantánea por capa (sin IM)", expr: "εi ≤ 0.07", demand: epsTL, capacity: LIM.A.strainMax, unit: "in/in", estimated: modelTL, advisory: modelTL, note: modelTL ? "Estimada con modelo analítico: contraste con la curva de AASHTO C14.7.5.3.3 o datos del fabricante." : undefined });
    add({ id: "A-shear", group: "Corte", clause: "14.7.6.3.4", label: "Deformación por cortante", expr: "hrt ≥ 2·Δs", demand: 2 * dS, capacity: hrt, unit: "in" });
    add({ id: "A-uplift", group: "Rotación", clause: "14.7.6.3.5", label: "Sin levantamiento por rotación", expr: "σs ≥ 0.5·G·S·[(L/hri)²θx + (W/hri)²θz]/n", demand: LIM.A.uplift * Gmax * S * rotS, capacity: sTL, unit: "ksi", note: `θx = ${thx.toFixed(4)} rad, θz = ${thz.toFixed(4)} rad, Gmax = ${Gm(Gmax)} ksi` });
    add({ id: "A-stab", group: "Estabilidad", clause: "14.7.6.3.6", label: "Espesor total del apoyo", expr: "H ≤ min(L, W)/3", demand: H, capacity: LIM.A.slender * Math.min(inp.L, inp.W), unit: "in" });
  } else {
    const lm = fixed ? LIM.B.fixed : LIM.B.free;
    add({ id: "B-sigma", group: "Compresión", clause: "14.7.5.3.2", label: "Esfuerzo de compresión por carga total", expr: fixed ? "σs ≤ min(2.00·G·S, 1.75 ksi)" : "σs ≤ min(1.66·G·S, 1.60 ksi)", demand: sTL, capacity: Math.min(lm.gs * Gs, lm.max), unit: "ksi", note: `Gmin = ${Gm(Gmin)} ksi, S = ${S.toFixed(2)}` });
    add({ id: "B-sigmaL", group: "Compresión", clause: "14.7.5.3.2", label: "Esfuerzo por carga viva", expr: fixed ? "σL ≤ 1.00·G·S" : "σL ≤ 0.66·G·S", demand: sL, capacity: lm.ll * Gs, unit: "ksi" });
    add({ id: "B-gamma", group: "Compresión", clause: "14.7.5.3.3", label: "Deformación por cortante combinada", expr: "γa,st+γr,st+γs,st + 1.75(γa,cy+γr,cy+γs,cy) ≤ 5.0", demand: gTotal, capacity: LIM.B.gammaMax, unit: "", note: `estático ${(gaSt + grSt + gsSt).toFixed(3)} · cíclico ${(gaCy + grCy + gsCy).toFixed(3)}×1.75` });
    add({ id: "B-shear", group: "Corte", clause: "14.7.5.3.4", label: "Deformación por cortante", expr: "hrt ≥ 2·Δs", demand: 2 * dS, capacity: hrt, unit: "in" });
    add({ id: "B-uplift", group: "Rotación", clause: "14.7.5.3.5", label: "Sin levantamiento por rotación", expr: "σs ≥ 1.0·G·S·[(L/hri)²θx + (W/hri)²θz]/n", demand: LIM.B.uplift * Gmax * S * rotS, capacity: sTL, unit: "ksi", note: `θx = ${thx.toFixed(4)} rad, θz = ${thz.toFixed(4)} rad, Gmax = ${Gm(Gmax)} ksi` });
    if (fixed) {
      const cap = LIM.B.edge.c * Gmin * S * (1 - LIM.B.edge.k * rotS);
      add({ id: "B-edge", group: "Rotación", clause: "14.7.5.3.5", label: "Esfuerzo en bordes (apoyo fijo)", expr: "σs ≤ 2.25·G·S·[1 − 0.167·(θ/n)(B/hri)²]", demand: sTL, capacity: cap > 0 ? cap : 0, unit: "ksi" });
    }
    add({ id: "B-stab", group: "Estabilidad", clause: "14.7.5.3.6", label: "Estabilidad del apoyo", expr: stab.mode, demand: sTL, capacity: stab.limit, unit: "ksi", note: `A = ${stab.A.toFixed(3)}, B = ${stab.B.toFixed(3)}, 2A = ${(2 * stab.A).toFixed(3)}` });
  }

  /* refuerzo (ambos métodos) */
  const sect = method === "A" ? "14.7.6.3.7 / 14.7.5.3.7" : "14.7.5.3.7";
  add({ id: "hs-svc", group: "Refuerzo", clause: sect, label: "Placa de acero · servicio", expr: "hs ≥ 3·hmax·σs/Fy", demand: hsSvc, capacity: inp.hs, unit: "in" });
  add({ id: "hs-fat", group: "Refuerzo", clause: sect, label: "Placa de acero · fatiga", expr: "hs ≥ 2.0·hmax·σL/ΔFTH", demand: hsFat, capacity: inp.hs, unit: "in", note: `ΔFTH = ${LIM.common.dFth} ksi (categoría A)` });
  add({ id: "hs-min", group: "Refuerzo", clause: "14.7.6.3.7", label: "Espesor mínimo de placa", expr: "hs ≥ 0.0625 in", demand: LIM.common.hsMin, capacity: inp.hs, unit: "in" });

  /* deflexión relativa en juntas */
  if (inp.deckJoints) {
    add({ id: "joint", group: "Servicio", clause: "C14.7.5.3.6", label: "Deflexión por carga viva (juntas de tablero)", expr: "δLL ≤ 1/8 in", demand: dLL, capacity: LIM.common.jointLL, unit: "in", estimated: modelLL, advisory: modelLL });
  }

  /* anclaje */
  if (needAnchor) {
    const prov = inp.anchorQty * phiRn1;
    add({ id: "anchor", group: "Anclaje", clause: "14.8.3 / 14.7.x.4", label: "Anclaje o dovelas al cortante horizontal", expr: "Hd ≤ n·φ·Rn", demand: Hd, capacity: prov, unit: "kip", scope: "anchorage", note: `${inp.anchorQty} × Ø${fracIn(inp.anchorDia)} ${ag.label}; φRn = ${phiRn1.toFixed(2)} kip c/u; requeridos ${nReq}` });
    if (fixed && inp.Hext <= 0) warnings.push("Apoyo fijo: ingrese la fuerza horizontal externa de diseño (sismo, viento, frenado) para dimensionar el anclaje.");
  }

  if (estimated) warnings.push("La deformación axial se estimó con un modelo analítico (Ec = 3G(1+2κS²), K = 450 ksi, × factor de no linealidad). Para verificar juntas, ingrese ε de la curva AASHTO C14.7.5.3.3 o del fabricante.");
  if (inp.PLLnoIM <= 0) warnings.push("Deflexión axial calculada con la carga viva incluyendo IM (conservador). Ingrese PLL sin IM para afinar.");
  if (sMin < 0.2 && !needAnchor) warnings.push(`Esfuerzo mínimo permanente σmin = ${(sMin * 1000).toFixed(0)} psi: baja precompresión; confirme la fricción del asiento.`);
  if (S < 4) warnings.push(`Factor de forma S = ${S.toFixed(2)} bajo: el apoyo será muy flexible a compresión.`);
  if (inp.L > inp.W) warnings.push("L > W: la longitud paralela al eje de la viga es mayor que el ancho; verifique la orientación (la rotación longitudinal gobierna con L).");
  if (hrt / inp.L > 0.5) warnings.push("hrt/L > 0.5: apoyo esbelto; revise la estabilidad lateral durante el montaje.");

  const live = checks.filter((c) => !c.advisory);
  const finiteDc = (c: Check) => (isFinite(c.dc) ? c.dc : 99);
  const gov = live.filter((c) => c.group !== "Geometría" || c.dc > 1.0001);
  const util = Math.max(0, ...gov.filter((c) => c.scope === "bearing").map(finiteDc));
  const governing = gov.length ? gov.reduce((p, c) => (finiteDc(c) > finiteDc(p) ? c : p)) : null;

  return {
    ok: true,
    inp,
    method,
    G: { min: Gmin, max: Gmax, nom: Gnom, source: gSource },
    geom: { A, S, Sc, hmax, hrt, H, nLayers, nShims, nEff, slender, label, volume: A * H },
    loads: { PTL, PD, Pu, Pmin, sTL, sD, sL, sMin, sU },
    movement: { dFall, dRise, dTempContr, dTempExp, dCS, dO, governs: governsMove, dLong, dRes, dBr, dS, H: Hth, Hbu, k: kShear },
    rotation: { thxSt, thxCy, thzSt, thzCy, thx, thz, slope, tot: thx + thz },
    strain: { Ec, Eeff, epsTL, epsLL, epsTLcover, dTL, dLL, dCreep, estimated },
    combined: { gaSt, gaCy, grSt, grCy, gsSt, gsCy, total: gTotal },
    stab,
    reinf: { hsSvc, hsFat, hsReq, hsProv: inp.hs },
    anchor: { required: needAnchor, reason, slipLimit, Hslip, Hd, Ab, phiRn1, nReq, nProv: inp.anchorQty, grade: ag.label },
    checks,
    allOk: checks.filter((c) => !c.advisory).every((c) => c.ok),
    bearingOk: checks.filter((c) => !c.advisory && c.scope === "bearing").every((c) => c.ok),
    util,
    governing,
    warnings,
  };
}
