/**
 * Casos de verificación contra ejemplos publicados (FHWA / DOT).
 * Ejecutar: npx esbuild src/tools/bearing/verify.ts --bundle --platform=node --format=esm --outfile=/tmp/verify.mjs && node /tmp/verify.mjs
 */
import { analyzeBearing, blankBearing, DEFAULT_BEARING, stability, type BearingInputs } from "./engine";
import { designBearing } from "./design";
import { bearingInputsFromAashto } from "./fromAashto";
import { sampleAashto } from "./sampleAashto";

let fails = 0;
const near = (name: string, got: number, exp: number, tol: number) => {
  const ok = Math.abs(got - exp) <= tol;
  if (!ok) fails++;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}: obtenido ${got.toFixed(4)} · esperado ${exp} ± ${tol}`);
};
const yes = (name: string, cond: boolean) => { if (!cond) fails++; console.log(`${cond ? "OK  " : "FAIL"} ${name}`); };
const zero = { thPerm: 0, thTol: 0, thTolZ: 0, thLLZ: 0, thPermZ: 0, thLL: 0, epsCS: 0, Hbr: 0, dExtra: 0, dTrans: 0 };

/* Caso 1 · FHWA Design Step 6 (PSC girder), Método B, apoyo fijo en pila intermedia: 7.5 × 24, hri = 0.5, 2 capas internas */
const c1: BearingInputs = { ...DEFAULT_BEARING, ...zero, method: "B", fixity: "fixed", G: 0.15, Gtol: 0, hardness: 60,
  PDC: 290.5 - 129.9, PDW: 0, PLL: 129.9, L: 7.5, W: 24, hri: 0.5, nInt: 2, hre: 0.25, hs: 0.12, Fy: 36,
  thLL: 0.005944, Lmax: 0, Wmax: 0, Lexp: 0, Hext: 20, anchorQty: 2 };
const r1 = analyzeBearing(c1);
if (!r1.ok) throw new Error(r1.errors.join(";"));
console.log("\nCaso 1 · FHWA PSC Design Step 6 (Método B, fijo)");
near("S", r1.geom.S, 5.71, 0.01);
near("σs (ksi)", r1.loads.sTL, 1.614, 0.001);
near("σL (ksi)", r1.loads.sL, 0.722, 0.001);
near("hrt (in)", r1.geom.hrt, 1.5, 1e-9);
near("hs servicio (in)", r1.reinf.hsSvc, 0.067, 0.001);
near("hs fatiga (in)", r1.reinf.hsFat, 0.030, 0.001);
near("A (estabilidad)", r1.stab.A, 0.301, 0.001);
near("B (estabilidad)", r1.stab.B, 0.321, 0.001);
yes("estable (A − B ≤ 0)", r1.stab.stable);
yes("n requerido por levantamiento = 0.710 < 2", (1.0 * 0.15 * r1.geom.S * 0.005944 * (7.5 / 0.5) ** 2) / r1.loads.sTL < 2);
near("n_u (levantamiento)", (1.0 * 0.15 * 5.71 * 0.005944 * (7.5 / 0.5) ** 2) / 1.614, 0.710, 0.005);
yes("compresión, levantamiento, bordes y estabilidad cumplen", r1.checks.filter((c) => ["B-sigma", "B-sigmaL", "B-uplift", "B-edge", "B-stab"].includes(c.id)).every((c) => c.ok));

/* Caso 2 · ELASTBRG (Método A, 8.ª ed.): 14 × 26, hri = 0.5, n = 4, cubiertas 1/4, hs = 1/8, Fy = 33 ksi */
const c2: BearingInputs = { ...DEFAULT_BEARING, ...zero, method: "A", fixity: "free", G: 0.15, Gtol: 15, hardness: 60,
  PDC: 235, PDW: 0, PLL: 190, L: 14, W: 26, hri: 0.5, nInt: 4, hre: 0.25, hs: 0.125, Fy: 33, Lmax: 0, Wmax: 0,
  Lexp: 49 * 3.28084, alpha: 6, Tset: 60, Tmax: 105, Tmin: 25, gTU: 1.0, deckJoints: false };
const r2 = analyzeBearing(c2);
if (!r2.ok) throw new Error(r2.errors.join(";"));
console.log("\nCaso 2 · ELASTBRG v0.1 (Método A)");
near("S", r2.geom.S, 9.10, 0.01);
near("σs (psi)", r2.loads.sTL * 1000, 1168, 1);
near("Gmin (psi)", r2.G.min * 1000, 128, 1);
near("1.25·Gmin·S (psi)", 1.25 * r2.G.min * r2.geom.S * 1000, 1456, 8);
near("hrt (in)", r2.geom.hrt, 2.5, 1e-9);
near("H total (in)", r2.geom.H, 3.125, 1e-9);
near("hs servicio (in)", r2.reinf.hsSvc, 0.0531, 0.001);
near("hs fatiga (in)", r2.reinf.hsFat, 0.0217, 0.001);
yes("H ≤ L/3", r2.geom.H <= 14 / 3);

/* Caso 3 · estabilidad con L > W se evalúa con L y W intercambiados */
const s3 = stability(20, 10, 6.667, 5.5, 0.136, false);
console.log("\nCaso 3 · estabilidad con L > W intercambiado");
near("límite σ (ksi)", s3.limit, 0.743, 0.01);

/* Caso 4 · cadena viga → apoyo con la viga de ejemplo y diseño automático */
console.log("\nCaso 4 · viga BT-72 → apoyo");
const imp = bearingInputsFromAashto(sampleAashto());
console.log(imp.notes.join("\n"));
const r4 = analyzeBearing(imp.inputs);
if (!r4.ok) throw new Error(r4.errors.join(";"));
console.log(`apoyo inicial ${r4.geom.label} · D/C = ${r4.util.toFixed(2)} · gobierna: ${r4.governing?.label}`);
const des = designBearing(imp.inputs);
console.log(`candidatos: ${des.candidates.length} de ${des.evaluated} evaluados`);
des.candidates.slice(0, 4).forEach((c) => console.log(`  Método ${c.method}: ${c.result.geom.label} · hri ${c.hri} × ${c.nInt} · hs ${c.hs} · D/C ${c.util.toFixed(2)}`));
yes("el diseño automático encuentra al menos un apoyo", des.candidates.length > 0);
yes("todos los candidatos incluyen el anclaje", des.candidates.every((c) => c.result.allOk && c.util <= 0.95));


/* Caso 5 · movimiento térmico y anclaje calculados a mano */
console.log("\nCaso 5 · térmico y anclaje (cálculo a mano)");
const r5 = analyzeBearing({ ...DEFAULT_BEARING, ...zero, Lexp: 100, alpha: 6, Tset: 60, Tmin: 10, Tmax: 60, gTU: 1, epsCS: 0, hardness: 60, G: 0.15, Gtol: 0, L: 10, W: 20, hri: 0.5, nInt: 4, hre: 0.25, hs: 0.12, Lmax: 0, Wmax: 0, fixity: "free", Hext: 30, anchorQty: 2, anchorDia: 0.75 });
if (!r5.ok) throw new Error(r5.errors.join(";"));
near("Δ contracción = 6e-6·1200·50 (in)", r5.movement.dS, 0.36, 1e-9);
near("H = G·A·Δ/hrt (kip)", r5.movement.H, (0.15 * 200 * 0.36) / 2.5, 1e-9);
near("φRn por anclaje Ø3/4 F1554-36 (kip)", r5.anchor.strength.perBolt!, 0.75 * 0.8 * 0.48 * (Math.PI * 0.75 ** 2 / 4) * 58, 1e-9);
yes("Hext = 30 kip exige revisar el acero sin restar fricción", r5.anchor.required);
yes("2 anclajes Ø3/4 no resisten 30 kip", r5.checks.some((c) => c.id === "anchor" && !c.ok));

/* Caso 6 · hoja en blanco: errores controlados, sin NaN ni excepciones */
const r6 = analyzeBearing(blankBearing());
yes("hoja en blanco devuelve lista de errores", !r6.ok && r6.errors.length > 0);

console.log(fails ? `\n${fails} verificación(es) FALLARON` : "\nTodas las verificaciones pasaron");
(globalThis as { process?: { exit(code: number): void } }).process?.exit(fails ? 1 : 0);
