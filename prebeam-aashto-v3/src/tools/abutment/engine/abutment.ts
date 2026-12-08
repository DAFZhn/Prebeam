/**
 * MOTOR DE CÁLCULO · ESTRIBO DE PUENTE EN VOLADIZO (AASHTO LRFD)
 * ---------------------------------------------------------------
 * Funciones puras, sin dependencias de React. Unidades internas SI:
 *   longitudes m · fuerzas kN (por metro de ancho de estribo) · momentos kN·m/m
 *   presiones kPa · pesos unitarios kN/m³ · resistencias MPa · acero mm²/m
 *
 * Alcance: estabilidad (volcamiento / excentricidad, deslizamiento, capacidad
 * portante), presiones de tierra (Rankine / Coulomb / Mononobe-Okabe),
 * sobrecarga viva LS, combinaciones de carga y diseño estructural de vástago,
 * talón y puntera (flexión, cortante, acero mínimo, temperatura, control de
 * fisuración, longitud de desarrollo).
 */

export type Method = "rankine" | "coulomb";

export interface AbutmentInput {
  // Proyecto
  projectName: string;
  engineer: string;
  date: string;
  // Geometría (m)
  hs: number; // altura del vástago (sobre la zapata)
  tTop: number; // espesor del vástago arriba
  tBot: number; // espesor del vástago en la base
  B: number; // ancho total de la zapata
  Lt: number; // longitud de puntera
  hf: number; // espesor de zapata
  Df: number; // relleno sobre la puntera
  // Relleno
  gammaB: number; // kN/m³
  phiB: number; // °
  delta: number; // ° fricción muro-suelo (Coulomb)
  beta: number; // ° pendiente del relleno
  method: Method;
  // Suelo de fundación
  gammaF: number;
  phiF: number;
  mu: number; // coeficiente de fricción base-suelo (tan δb)
  qa: number; // kPa capacidad admisible (servicio)
  qn: number; // kPa resistencia nominal (LRFD)
  phiBearing: number; // factor de resistencia por capacidad portante
  phiSliding: number;
  phiPassive: number;
  usePassive: boolean;
  includeToeSoil: boolean;
  // Superestructura (kN por metro de ancho de estribo)
  DCsup: number;
  DWsup: number;
  LLsup: number; // incluye impacto
  xb: number; // posición del eje de apoyos desde la punta de la puntera
  BR: number; // frenado
  yBR: number; // altura de aplicación sobre la base de la zapata
  // Sobrecarga de suelo LS
  useLS: boolean;
  heqOverride: number; // 0 = automático (AASHTO Tabla 3.11.6.4-1)
  // Sismo (pseudo-estático Mononobe-Okabe). kh = 0 desactiva
  kh: number;
  kv: number;
  // Materiales
  fc: number; // MPa
  fy: number; // MPa
  gammaC: number; // kN/m³
  coverStem: number; // m
  coverFoot: number; // m
  dbStem: number; // mm
  dbHeel: number;
  dbToe: number;
  // Criterios clásicos (servicio)
  fsOvertMin: number;
  fsSlideMin: number;
}

export type Status = "ok" | "fail" | "info";
export type LoadKey = "DC" | "DW" | "EV" | "EH" | "LSh" | "LSv" | "LL" | "BR" | "EQ";

export interface LoadItem {
  key: LoadKey;
  name: string;
  V: number; // kN/m (+ hacia abajo)
  H: number; // kN/m (+ hacia la puntera)
  x: number; // brazo horizontal desde la punta de la puntera
  y: number; // altura sobre la base de la zapata
}

export interface ComboDef {
  id: string;
  name: string;
  kind: "service" | "strength" | "extreme";
  f: Partial<Record<LoadKey, number>>;
}

export interface ComboResult {
  def: ComboDef;
  V: number;
  H: number;
  Mr: number;
  Mo: number;
  xbar: number;
  e: number; // + hacia la puntera
  eLim: number;
  eOk: boolean;
  fsOvert: number;
  slideCap: number;
  slideRatio: number;
  slideOk: boolean;
  qmax: number; // presión máxima (trapecio/triángulo)
  qmin: number;
  qeq: number; // presión uniforme equivalente Meyerhof
  qLimit: number;
  bearingRatio: number;
  bearingOk: boolean;
  profile: { x: number; q: number }[];
  rows: { name: string; key: LoadKey; f: number; V: number; H: number; x: number; y: number }[];
}

export interface SectionDesign {
  label: string;
  face: string;
  h: number; // mm
  d: number;
  Mu: number; // kN·m/m
  Vu: number; // kN/m
  Ms: number;
  Mcr: number;
  Md: number; // momento de diseño con mínimo
  AsFlex: number; // mm²/m
  AsReq: number;
  db: number;
  s: number; // mm separación
  AsProv: number;
  phiMn: number;
  flexOk: boolean;
  dv: number;
  phiVc: number;
  shearOk: boolean;
  AsTemp: number; // mm²/m por cara
  ldb: number; // mm
  fss: number;
  smax: number;
  crackOk: boolean;
  notes: string[];
}

export interface StemStation {
  z: number; // profundidad desde la corona
  t: number;
  Mu: number;
  Vu: number;
  Ms: number;
  AsReq: number;
}

export interface AbutmentResult {
  errors: string[];
  warnings: string[];
  Lh: number;
  Hp: number; // altura del plano virtual
  Ka: number;
  Kae: number;
  Kp: number;
  alpha: number;
  heq: number;
  Pa: number;
  Ph: number;
  Pv: number;
  Rep: number;
  items: LoadItem[];
  combos: ComboResult[];
  stem: SectionDesign;
  heel: SectionDesign;
  toe: SectionDesign;
  stemStations: StemStation[];
  heelDiagram: { x: number; M: number; V: number; q: number; w: number }[];
  toeDiagram: { x: number; M: number; V: number; q: number; w: number }[];
  concreteVolume: number;
  weightWall: number;
  governing: { overturning: string; sliding: string; bearing: string };
  allOk: boolean;
}

const rad = (d: number) => (d * Math.PI) / 180;
const EPS = 1e-9;

export const DEFAULT_INPUT: AbutmentInput = {
  projectName: "Proyecto de Ejemplo",
  engineer: "",
  date: new Date().toISOString().slice(0, 10),
  hs: 5.0,
  tTop: 0.6,
  tBot: 0.8,
  B: 5.0,
  Lt: 1.0,
  hf: 0.8,
  Df: 0.6,
  gammaB: 18,
  phiB: 32,
  delta: 0,
  beta: 0,
  method: "rankine",
  gammaF: 18,
  phiF: 32,
  mu: 0.55,
  qa: 250,
  qn: 700,
  phiBearing: 0.45,
  phiSliding: 0.8,
  phiPassive: 0.5,
  usePassive: false,
  includeToeSoil: true,
  DCsup: 120,
  DWsup: 15,
  LLsup: 90,
  xb: 1.5,
  BR: 10,
  yBR: 7.6,
  useLS: true,
  heqOverride: 0,
  kh: 0,
  kv: 0,
  fc: 28,
  fy: 420,
  gammaC: 24,
  coverStem: 0.05,
  coverFoot: 0.075,
  dbStem: 25,
  dbHeel: 25,
  dbToe: 25,
  fsOvertMin: 2,
  fsSlideMin: 1.5,
};

/* ------------------------------------------------------------------ */
/* Presiones de tierra                                                 */
/* ------------------------------------------------------------------ */

export function activeK(method: Method, phiDeg: number, betaDeg: number, deltaDeg: number): number {
  const phi = rad(phiDeg);
  const beta = rad(betaDeg);
  const delta = rad(deltaDeg);
  if (method === "rankine") {
    const c = Math.cos(beta);
    const root = Math.sqrt(Math.max(0, c * c - Math.cos(phi) ** 2));
    return (c * (c - root)) / (c + root);
  }
  // Coulomb, muro vertical (θ = 90°)
  const inner = (Math.sin(phi + delta) * Math.sin(phi - beta)) / (Math.cos(delta) * Math.cos(beta));
  const den = Math.cos(delta) * (1 + Math.sqrt(Math.max(0, inner))) ** 2;
  return Math.cos(phi) ** 2 / den;
}

export function passiveKRankine(phiDeg: number): number {
  return Math.tan(rad(45 + phiDeg / 2)) ** 2;
}

/** Mononobe-Okabe (muro vertical, relleno con pendiente i) */
export function activeKSeismic(phiDeg: number, deltaDeg: number, iDeg: number, kh: number, kv: number): number {
  const phi = rad(phiDeg);
  const delta = rad(deltaDeg);
  const i = rad(iDeg);
  const th = Math.atan(kh / Math.max(1 - kv, EPS));
  const arg = (Math.sin(phi + delta) * Math.sin(phi - th - i)) / (Math.cos(delta + th) * Math.cos(i));
  const root = Math.sqrt(Math.max(0, arg));
  return Math.cos(phi - th) ** 2 / (Math.cos(th) * Math.cos(delta + th) * (1 + root) ** 2);
}

/** Altura equivalente de suelo por sobrecarga viva (AASHTO 3.11.6.4, estribos ⟂ tráfico) */
export function heqAashto(H: number): number {
  if (H <= 1.5) return 1.2;
  if (H <= 3) return 1.2 - ((H - 1.5) / 1.5) * 0.3;
  if (H <= 6) return 0.9 - ((H - 3) / 3) * 0.3;
  return 0.6;
}

/* ------------------------------------------------------------------ */
/* Distribución de presiones bajo la zapata                            */
/* ------------------------------------------------------------------ */

export function pressureProfile(V: number, xbar: number, B: number) {
  const e = B / 2 - xbar;
  let qToe = 0;
  let qHeel = 0;
  let kind: "trapezoid" | "triangleToe" | "triangleHeel" | "invalid" = "trapezoid";
  let fn: (x: number) => number = () => 0;
  if (V <= 0) return { e, qToe, qHeel, kind: "invalid" as const, fn };
  if (Math.abs(e) <= B / 6 + EPS) {
    qToe = (V / B) * (1 + (6 * e) / B);
    qHeel = (V / B) * (1 - (6 * e) / B);
    fn = (x) => qToe + ((qHeel - qToe) * x) / B;
  } else if (e > 0) {
    kind = "triangleToe";
    const L = Math.max(3 * xbar, 1e-3);
    qToe = (2 * V) / L;
    fn = (x) => (x < L ? qToe * (1 - x / L) : 0);
  } else {
    kind = "triangleHeel";
    const L = Math.max(3 * (B - xbar), 1e-3);
    qHeel = (2 * V) / L;
    fn = (x) => (x > B - L ? qHeel * (1 - (B - x) / L) : 0);
  }
  return { e, qToe, qHeel, kind, fn };
}

/* ------------------------------------------------------------------ */
/* Combinaciones de carga                                              */
/* ------------------------------------------------------------------ */

export const COMBOS: ComboDef[] = [
  { id: "S1", name: "Servicio I", kind: "service", f: { DC: 1, DW: 1, EV: 1, EH: 1, LSh: 1, LSv: 1, LL: 1, BR: 1 } },
  { id: "R1a", name: "Resistencia Ia (máx. cargas verticales)", kind: "strength", f: { DC: 1.25, DW: 1.5, EV: 1.35, EH: 1.5, LSh: 1.75, LSv: 1.75, LL: 1.75, BR: 1.75 } },
  { id: "R1b", name: "Resistencia Ib (mín. cargas verticales)", kind: "strength", f: { DC: 0.9, DW: 0.65, EV: 1.0, EH: 1.5, LSh: 1.75, LSv: 0, LL: 0, BR: 1.75 } },
  { id: "EE1", name: "Evento Extremo I (sismo)", kind: "extreme", f: { DC: 0.9, DW: 0.65, EV: 1.0, EH: 1.5, LL: 0.5, EQ: 1.0 } },
];

/* ------------------------------------------------------------------ */
/* Diseño de sección de concreto (b = 1 m)                             */
/* ------------------------------------------------------------------ */

interface DesignArgs {
  label: string;
  face: string;
  hm: number; // m
  cover: number; // m
  db: number; // mm
  Mu: number;
  Vu: number;
  Ms: number;
  fc: number;
  fy: number;
  s0?: number;
}

function designSection(a: DesignArgs): SectionDesign {
  const notes: string[] = [];
  const h = a.hm * 1000;
  const b = 1000;
  const d = h - a.cover * 1000 - a.db / 2;
  const Ab = (Math.PI * a.db ** 2) / 4;
  const phiF = 0.9;
  const phiV = 0.9;
  const fr = 0.63 * Math.sqrt(a.fc);
  const Mcr = (fr * (b * h * h) / 6) / 1e6;
  const MuAbs = Math.abs(a.Mu);
  const Md = Math.max(MuAbs, Math.min(1.2 * Mcr, 1.33 * MuAbs));
  // Flexión
  const Rn = (Md * 1e6) / (phiF * b * d * d);
  const arg = 1 - (2 * Rn) / (0.85 * a.fc);
  let AsFlex = 0;
  let flexOk = true;
  if (arg < 0) {
    flexOk = false;
    AsFlex = Infinity;
    notes.push("Sección insuficiente a flexión: aumentar espesor o f'c.");
  } else {
    const rho = ((0.85 * a.fc) / a.fy) * (1 - Math.sqrt(arg));
    AsFlex = rho * b * d;
  }
  const AsReq = AsFlex;
  let s = Infinity;
  let AsProv = 0;
  if (Number.isFinite(AsReq) && AsReq > 0) {
    s = Math.min(300, Math.floor(((Ab * 1000) / AsReq) / 25) * 25);
    if (s < 75) {
      notes.push("Separación < 75 mm: usar barra de mayor diámetro o doble capa.");
      s = 75;
    }
    AsProv = (Ab * 1000) / s;
  } else if (AsReq === 0) {
    s = 300;
    AsProv = (Ab * 1000) / s;
  }
  const aBlock = (AsProv * a.fy) / (0.85 * a.fc * b);
  const phiMn = Number.isFinite(AsProv) ? (phiF * AsProv * a.fy * (d - aBlock / 2)) / 1e6 : 0;
  if (flexOk && phiMn + 1e-6 < Md) {
    flexOk = false;
    notes.push("φMn < Mu con la separación mínima permitida.");
  }
  // Cortante (β = 2, θ = 45°, sin estribos)
  const dv = Math.max(0.9 * d, 0.72 * h, d - aBlock / 2);
  const Vc = 0.083 * 2 * Math.sqrt(a.fc) * b * dv / 1000; // kN/m
  const phiVc = phiV * Vc;
  const shearOk = Math.abs(a.Vu) <= phiVc;
  if (!shearOk) notes.push("Vu > φVc: aumentar espesor (no se usan estribos en elementos de este tipo).");
  // Temperatura y retracción (por cara)
  const AsTemp = Math.min(1.27, Math.max(0.233, (0.75 * h) / a.fy)) * 1000;
  // Desarrollo (barras ≤ #11)
  const ldb = Math.max(0.02 * Ab * a.fy / Math.sqrt(a.fc), 0.06 * a.db * a.fy);
  // Control de fisuración (clase 2, γe = 0.75)
  const dc = a.cover * 1000 + a.db / 2;
  const betaS = 1 + dc / (0.7 * (h - dc));
  const n = Math.round(200000 / (4700 * Math.sqrt(a.fc)));
  const rho = AsProv / (b * d);
  const k = -n * rho + Math.sqrt((n * rho) ** 2 + 2 * n * rho);
  let fss = 0;
  if (AsProv > 0 && Math.abs(a.Ms) > 0) fss = (Math.abs(a.Ms) * 1e6) / (AsProv * d * (1 - k / 3));
  const fssEff = Math.min(fss, 0.6 * a.fy);
  const smax = fssEff > 0 ? (123000 * 0.75) / (betaS * fssEff) - 2 * dc : Infinity;
  const crackOk = fss === 0 || (Number.isFinite(s) && s <= smax);
  if (!crackOk) notes.push("Separación mayor que la máxima por control de fisuración (5.6.7).");
  return {
    label: a.label,
    face: a.face,
    h,
    d,
    Mu: a.Mu,
    Vu: a.Vu,
    Ms: a.Ms,
    Mcr,
    Md,
    AsFlex,
    AsReq,
    db: a.db,
    s,
    AsProv,
    phiMn,
    flexOk,
    dv,
    phiVc,
    shearOk,
    AsTemp,
    ldb,
    fss,
    smax,
    crackOk,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Validación                                                          */
/* ------------------------------------------------------------------ */

export function validate(i: AbutmentInput): string[] {
  const e: string[] = [];
  const pos: [keyof AbutmentInput, string][] = [
    ["hs", "Altura del vástago"], ["tTop", "Espesor superior del vástago"], ["tBot", "Espesor del vástago en la base"],
    ["B", "Ancho de zapata"], ["hf", "Espesor de zapata"], ["gammaB", "Peso unitario del relleno"],
    ["fc", "f'c"], ["fy", "fy"], ["gammaC", "Peso unitario del concreto"],
  ];
  pos.forEach(([k, n]) => { if (!(Number(i[k]) > 0)) e.push(`${n} debe ser mayor que cero.`); });
  if (i.tTop > i.tBot) e.push("El espesor superior no puede exceder el espesor en la base.");
  if (i.Lt < 0) e.push("La puntera no puede ser negativa.");
  if (i.B - i.Lt - i.tBot <= 0) e.push("B debe ser mayor que Lt + espesor de base: el talón resulta nulo o negativo.");
  if (!(i.phiB > 0 && i.phiB < 60)) e.push("φ del relleno fuera de rango (0–60°).");
  if (i.beta >= i.phiB) e.push("La pendiente del relleno debe ser menor que φ.");
  if (i.xb < 0 || i.xb > i.B) e.push("El eje de apoyos (xb) debe estar dentro de la zapata.");
  if (i.coverStem * 1000 + i.dbStem / 2 >= i.tBot * 500) e.push("Recubrimiento y diámetro del vástago incompatibles con el espesor.");
  if (i.coverFoot * 1000 + Math.max(i.dbHeel, i.dbToe) / 2 >= i.hf * 500) e.push("Recubrimiento y diámetro de zapata incompatibles con el espesor.");
  return e;
}

/* ------------------------------------------------------------------ */
/* Análisis principal                                                  */
/* ------------------------------------------------------------------ */

export function analyze(inp: AbutmentInput): AbutmentResult | { errors: string[] } {
  const errors = validate(inp);
  if (errors.length) return { errors };
  const warnings: string[] = [];
  const { hs, tTop, tBot, B, Lt, hf, Df, gammaB: gB, gammaC: gC } = inp;
  const Lh = B - Lt - tBot;
  const tanB = Math.tan(rad(inp.beta));
  const Hp = hf + hs + Lh * tanB; // altura del plano virtual en el extremo del talón
  const xs = Lt + tBot; // cara posterior del vástago
  const alpha = inp.method === "rankine" ? rad(inp.beta) : rad(inp.delta);
  const Ka = activeK(inp.method, inp.phiB, inp.beta, inp.delta);
  const Kp = passiveKRankine(inp.phiF);
  const seismic = inp.kh > 0;
  const Kae = seismic ? activeKSeismic(inp.phiB, inp.method === "rankine" ? inp.beta : inp.delta, inp.beta, inp.kh, inp.kv) : Ka;
  if (seismic && inp.phiB - Math.atan(inp.kh / (1 - inp.kv)) * (180 / Math.PI) - inp.beta < 0) warnings.push("M-O: φ − θ − i < 0, el coeficiente sísmico es excesivo para este relleno.");
  const heq = inp.useLS ? (inp.heqOverride > 0 ? inp.heqOverride : heqAashto(Hp)) : 0;

  /* ---- Cargas (por metro) ---- */
  const items: LoadItem[] = [];
  const vFac = 1 - inp.kv;
  const Wf = gC * B * hf;
  const WsRect = gC * tTop * hs;
  const a = tBot - tTop;
  const WsTri = gC * 0.5 * a * hs;
  const xRect = xs - tTop / 2;
  const xTri = Lt + (2 * a) / 3;
  items.push({ key: "DC", name: "Zapata", V: Wf, H: 0, x: B / 2, y: hf / 2 });
  items.push({ key: "DC", name: "Vástago (rectángulo)", V: WsRect, H: 0, x: xRect, y: hf + hs / 2 });
  if (a > EPS) items.push({ key: "DC", name: "Vástago (triángulo)", V: WsTri, H: 0, x: xTri, y: hf + hs / 3 });
  const Wheel = gB * Lh * hs;
  items.push({ key: "EV", name: "Relleno sobre el talón", V: Wheel, H: 0, x: B - Lh / 2, y: hf + hs / 2 });
  let Wwedge = 0;
  if (tanB > EPS) {
    Wwedge = gB * 0.5 * Lh * Lh * tanB;
    items.push({ key: "EV", name: "Cuña de relleno inclinado", V: Wwedge, H: 0, x: B - Lh / 3, y: hf + hs + (Lh * tanB) / 3 });
  }
  if (inp.includeToeSoil && Df > 0 && Lt > 0) items.push({ key: "EV", name: "Relleno sobre la puntera", V: gB * Lt * Df, H: 0, x: Lt / 2, y: hf + Df / 2 });
  const Pa = 0.5 * Ka * gB * Hp * Hp;
  const Ph = Pa * Math.cos(alpha);
  const Pv = Pa * Math.sin(alpha);
  items.push({ key: "EH", name: `Empuje activo (${inp.method === "rankine" ? "Rankine" : "Coulomb"})`, V: Pv, H: Ph, x: B, y: Hp / 3 });
  if (inp.useLS && heq > 0) {
    items.push({ key: "LSh", name: "Sobrecarga viva LS (horizontal)", V: 0, H: Ka * gB * heq * Hp * Math.cos(alpha), x: B, y: Hp / 2 });
    items.push({ key: "LSv", name: "Sobrecarga viva LS (sobre talón)", V: gB * heq * Lh, H: 0, x: B - Lh / 2, y: hf + hs });
  }
  items.push({ key: "DC", name: "Superestructura DC", V: inp.DCsup, H: 0, x: inp.xb, y: hf + hs });
  items.push({ key: "DW", name: "Superficie de rodadura DW", V: inp.DWsup, H: 0, x: inp.xb, y: hf + hs });
  items.push({ key: "LL", name: "Carga viva LL+IM", V: inp.LLsup, H: 0, x: inp.xb, y: hf + hs });
  items.push({ key: "BR", name: "Frenado BR", V: 0, H: inp.BR, x: inp.xb, y: inp.yBR });
  let Pae = 0;
  if (seismic) {
    Pae = 0.5 * (Kae - Ka) * gB * Hp * Hp * (1 - inp.kv) * Math.cos(alpha);
    items.push({ key: "EQ", name: "Incremento sísmico del empuje ΔPAE (M-O)", V: 0, H: Pae, x: B, y: 0.6 * Hp });
    const wallInertia = (Wf + WsRect + WsTri + Wheel + Wwedge) * inp.kh;
    const yInertia =
      ((Wf * hf) / 2 + WsRect * (hf + hs / 2) + WsTri * (hf + hs / 3) + Wheel * (hf + hs / 2) + Wwedge * (hf + hs)) /
      Math.max(Wf + WsRect + WsTri + Wheel + Wwedge, EPS);
    items.push({ key: "EQ", name: "Inercia del muro y del relleno (kh·W)", V: 0, H: wallInertia, x: B / 2, y: yInertia });
  }
  const weightWall = Wf + WsRect + WsTri;
  const Rep = inp.usePassive ? 0.5 * Kp * inp.gammaF * (Df + hf) ** 2 : 0;

  /* ---- Combinaciones ---- */
  const combos: ComboResult[] = COMBOS.filter((c) => c.kind !== "extreme" || seismic).map((def) => {
    let V = 0, H = 0, Mr = 0, Mo = 0;
    const rows: ComboResult["rows"] = [];
    items.forEach((it) => {
      const f = def.f[it.key] ?? 0;
      const fV = it.key === "DC" || it.key === "EV" ? f * (def.kind === "extreme" ? vFac : 1) : f;
      if (f === 0) return;
      V += fV * it.V;
      H += f * it.H;
      Mr += fV * it.V * it.x;
      Mo += f * it.H * it.y;
      rows.push({ name: it.name, key: it.key, f, V: fV * it.V, H: f * it.H, x: it.x, y: it.y });
    });
    const xbar = V > 0 ? (Mr - Mo) / V : 0;
    const prof = pressureProfile(V, xbar, B);
    const eLim = def.kind === "service" ? B / 6 : B / 3;
    const eOk = V > 0 && xbar > 0 && Math.abs(prof.e) <= eLim + 1e-9;
    const fsOvert = Mo > EPS ? Mr / Mo : 999;
    // deslizamiento
    const phiS = def.kind === "extreme" ? 1.0 : inp.phiSliding;
    const phiP = def.kind === "extreme" ? 1.0 : inp.phiPassive;
    const slideCap = def.kind === "service" ? inp.mu * V + Rep : phiS * inp.mu * V + phiP * Rep;
    const slideRatio = H > EPS ? slideCap / H : 999;
    const slideOk = def.kind === "service" ? slideRatio >= inp.fsSlideMin : slideRatio >= 1;
    // capacidad portante
    const Bp = B - 2 * Math.abs(prof.e);
    const qeq = V > 0 && Bp > EPS ? V / Bp : Infinity;
    const qmax = Math.max(prof.qToe, prof.qHeel);
    const qmin = Math.min(prof.qToe, prof.qHeel);
    const qLimit = def.kind === "service" ? inp.qa : def.kind === "extreme" ? inp.qn : inp.phiBearing * inp.qn;
    const qDemand = def.kind === "service" ? qmax : qeq;
    const bearingRatio = qDemand / qLimit;
    const bearingOk = V > 0 && bearingRatio <= 1;
    const N = 60;
    const profile = Array.from({ length: N + 1 }, (_, k) => ({ x: (B * k) / N, q: prof.fn((B * k) / N) }));
    return { def, V, H, Mr, Mo, xbar, e: prof.e, eLim, eOk, fsOvert, slideCap, slideRatio, slideOk, qmax, qmin, qeq, qLimit, bearingRatio, bearingOk, profile, rows };
  });

  const serviceC = combos.find((c) => c.def.id === "S1")!;
  const structCombos = combos.filter((c) => c.def.kind !== "service");

  // Servicio: criterios clásicos adicionales
  if (serviceC.fsOvert < inp.fsOvertMin) warnings.push(`FS al volcamiento en servicio (${serviceC.fsOvert.toFixed(2)}) < ${inp.fsOvertMin}.`);
  combos.forEach((c) => { if (c.V <= 0) warnings.push(`${c.def.name}: la resultante vertical es nula o negativa.`); });

  /* ---- Zapata: integración numérica ---- */
  const N = 120;
  const heelDiag: AbutmentResult["heelDiagram"] = [];
  const toeDiag: AbutmentResult["toeDiagram"] = [];
  const profFn = (c: ComboResult) => pressureProfile(c.V, c.xbar, B).fn;

  const heelCalc = (c: ComboResult, dvVal: number) => {
    const fn = profFn(c);
    const fDC = c.def.f.DC ?? 0, fEV = c.def.f.EV ?? 0, fLS = c.def.f.LSv ?? 0;
    const vf = c.def.kind === "extreme" ? vFac : 1;
    const dx = Lh / N;
    let M = 0, Vd = 0;
    for (let k = 0; k < N; k++) {
      const x = xs + (k + 0.5) * dx;
      const w = fDC * vf * gC * hf + fEV * vf * gB * (hs + (x - xs) * tanB) + (inp.useLS ? fLS * gB * heq : 0) - fn(x);
      M += w * (x - xs) * dx;
      if (x - xs >= dvVal) Vd += w * dx;
    }
    return { M, V: Vd };
  };
  const toeCalc = (c: ComboResult, dvVal: number) => {
    const fn = profFn(c);
    const fDC = c.def.f.DC ?? 0, fEV = c.def.f.EV ?? 0;
    const vf = c.def.kind === "extreme" ? vFac : 1;
    const dx = Lt / N;
    let M = 0, Vd = 0;
    for (let k = 0; k < N; k++) {
      const x = (k + 0.5) * dx;
      const w = fn(x) - fDC * vf * gC * hf - (inp.includeToeSoil ? fEV * vf * gB * Df : 0);
      M += w * (Lt - x) * dx;
      if (Lt - x >= dvVal) Vd += w * dx;
    }
    return { M, V: Vd };
  };

  const dHeelGuess = (hf - inp.coverFoot - inp.dbHeel / 2000) * 0.9;
  const dToeGuess = (hf - inp.coverFoot - inp.dbToe / 2000) * 0.9;
  let heelMu = 0, heelVu = 0, toeMu = 0, toeVu = 0;
  structCombos.forEach((c) => {
    const h = heelCalc(c, dHeelGuess);
    if (Math.abs(h.M) > Math.abs(heelMu)) heelMu = h.M;
    if (Math.abs(h.V) > Math.abs(heelVu)) heelVu = h.V;
    const t = Lt > 0 ? toeCalc(c, dToeGuess) : { M: 0, V: 0 };
    if (Math.abs(t.M) > Math.abs(toeMu)) toeMu = t.M;
    if (Math.abs(t.V) > Math.abs(toeVu)) toeVu = t.V;
  });
  const heelS = heelCalc(serviceC, 0).M;
  const toeS = Lt > 0 ? toeCalc(serviceC, 0).M : 0;

  // Diagramas de la combinación gobernante (mayor momento del talón)
  const govHeel = structCombos.reduce((p, c) => (Math.abs(heelCalc(c, 0).M) > Math.abs(heelCalc(p, 0).M) ? c : p), structCombos[0]);
  const govToe = structCombos.reduce((p, c) => (Math.abs(toeCalc(c, 0).M) > Math.abs(toeCalc(p, 0).M) ? c : p), structCombos[0]);
  {
    const fn = profFn(govHeel);
    const fDC = govHeel.def.f.DC ?? 0, fEV = govHeel.def.f.EV ?? 0, fLS = govHeel.def.f.LSv ?? 0;
    const vf = govHeel.def.kind === "extreme" ? vFac : 1;
    const dx = Lh / N;
    const w = (x: number) => fDC * vf * gC * hf + fEV * vf * gB * (hs + (x - xs) * tanB) + (inp.useLS ? fLS * gB * heq : 0) - fn(x);
    for (let k = 0; k <= 20; k++) {
      const u = (Lh * k) / 20; // distancia desde la cara del vástago
      let M = 0, V = 0;
      const n = Math.max(2, Math.round((Lh - u) / dx));
      const dd = (Lh - u) / n;
      for (let j = 0; j < n; j++) { const x = xs + u + (j + 0.5) * dd; V += w(x) * dd; M += w(x) * (x - xs - u) * dd; }
      heelDiag.push({ x: u, M, V, q: fn(xs + u), w: w(xs + u) });
    }
  }
  if (Lt > 0) {
    const fn = profFn(govToe);
    const fDC = govToe.def.f.DC ?? 0, fEV = govToe.def.f.EV ?? 0;
    const vf = govToe.def.kind === "extreme" ? vFac : 1;
    const w = (x: number) => fn(x) - fDC * vf * gC * hf - (inp.includeToeSoil ? fEV * vf * gB * Df : 0);
    for (let k = 0; k <= 20; k++) {
      const u = (Lt * k) / 20; // distancia desde la punta
      let M = 0, V = 0;
      const n = Math.max(2, Math.round(((Lt - u) / Lt) * N));
      const dd = (Lt - u) / n;
      for (let j = 0; j < n; j++) { const x = u + (j + 0.5) * dd; V += w(x) * dd; M += w(x) * (Lt - x) * dd; }
      toeDiag.push({ x: u, M, V, q: fn(u), w: w(u) });
    }
  }

  /* ---- Vástago ---- */
  const NS = 10;
  const stemAt = (z: number, c: ComboDef) => {
    const f = c.f;
    const t = tTop + ((tBot - tTop) * z) / hs;
    const xc = xs - t / 2;
    const cosA = Math.cos(alpha);
    const EHv = 0.5 * Ka * gB * z * z * cosA;
    let M = (f.EH ?? 0) * EHv * (z / 3);
    let V = (f.EH ?? 0) * EHv;
    if (inp.useLS && heq > 0) {
      const LS = Ka * gB * heq * z * cosA;
      M += (f.LSh ?? 0) * LS * (z / 2);
      V += (f.LSh ?? 0) * LS;
    }
    const arm = inp.yBR - hf - (hs - z);
    if (arm > 0) { M += (f.BR ?? 0) * inp.BR * arm; V += (f.BR ?? 0) * inp.BR; }
    const armV = xc - inp.xb; // + si el apoyo está al frente del centroide
    M += ((f.DC ?? 0) * inp.DCsup + (f.DW ?? 0) * inp.DWsup + (f.LL ?? 0) * inp.LLsup) * armV;
    if (seismic && (f.EQ ?? 0) > 0) {
      const dP = 0.5 * (Kae - Ka) * gB * z * z * (1 - inp.kv) * cosA;
      const Wab = gC * ((tTop + t) / 2) * z;
      M += (f.EQ ?? 0) * (dP * 0.6 * z + inp.kh * Wab * (z / 2));
      V += (f.EQ ?? 0) * (dP + inp.kh * Wab);
    }
    return { M, V, t };
  };
  const stemStations: StemStation[] = [];
  for (let k = 0; k <= NS; k++) {
    const z = (hs * k) / NS;
    let Mu = 0, Vu = 0, t = tTop;
    structCombos.forEach((c) => {
      const r = stemAt(z, c.def);
      t = r.t;
      if (Math.abs(r.M) > Math.abs(Mu)) Mu = r.M;
      if (Math.abs(r.V) > Math.abs(Vu)) Vu = r.V;
    });
    const Ms = stemAt(z, COMBOS[0]).M;
    const des = z > 0
      ? designSection({ label: "", face: "", hm: t, cover: inp.coverStem, db: inp.dbStem, Mu, Vu, Ms, fc: inp.fc, fy: inp.fy })
      : null;
    stemStations.push({ z, t, Mu, Vu, Ms, AsReq: des ? des.AsReq : 0 });
  }
  const sb = stemStations[NS];
  const stemD = designSection({ label: "Vástago (base)", face: "Cara posterior (relleno)", hm: tBot, cover: inp.coverStem, db: inp.dbStem, Mu: sb.Mu, Vu: sb.Vu, Ms: sb.Ms, fc: inp.fc, fy: inp.fy });
  const heelD = designSection({ label: "Talón", face: "Cara superior", hm: hf, cover: inp.coverFoot, db: inp.dbHeel, Mu: heelMu, Vu: heelVu, Ms: heelS, fc: inp.fc, fy: inp.fy });
  const toeD = designSection({ label: "Puntera", face: "Cara inferior", hm: hf, cover: inp.coverFoot, db: inp.dbToe, Mu: toeMu, Vu: toeVu, Ms: toeS, fc: inp.fc, fy: inp.fy });
  if (heelMu < 0) heelD.face = "Cara inferior (momento neto hacia arriba)";
  if (Lt <= 0) toeD.notes.push("Sin puntera: sección no aplica.");

  const pick = (key: "eOk" | "slideOk" | "bearingOk", ratio: (c: ComboResult) => number) => {
    const bad = combos.filter((c) => !c[key]);
    const list = bad.length ? bad : combos;
    return list.reduce((p, c) => (ratio(c) > ratio(p) ? c : p), list[0]).def.name;
  };
  const governing = {
    overturning: pick("eOk", (c) => Math.abs(c.e) / c.eLim),
    sliding: pick("slideOk", (c) => 1 / Math.max(c.slideRatio, EPS)),
    bearing: pick("bearingOk", (c) => c.bearingRatio),
  };
  const concreteVolume = B * hf + 0.5 * (tTop + tBot) * hs;
  const allOk = combos.every((c) => c.eOk && c.slideOk && c.bearingOk) && [stemD, heelD, toeD].every((s) => (s === toeD && Lt <= 0) || (s.flexOk && s.shearOk));

  return {
    errors: [], warnings, Lh, Hp, Ka, Kae, Kp, alpha, heq, Pa, Ph, Pv, Rep, items, combos,
    stem: stemD, heel: heelD, toe: toeD, stemStations, heelDiagram: heelDiag, toeDiagram: toeDiag,
    concreteVolume, weightWall, governing, allOk,
  };
}

export const isResult = (r: AbutmentResult | { errors: string[] }): r is AbutmentResult => "combos" in r;
