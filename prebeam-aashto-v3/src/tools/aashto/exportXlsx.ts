import { STIRRUP_BARS, STRAND_TYPES } from "../../lib/calc";
import { dash, dateLong, flexStatusCell, num, SheetBuilder, statusCell, yesNo } from "../../lib/excelCommon";
import { buildXlsx, colName, downloadXlsx, safeFileName, type Cell, type Sheet } from "../../lib/xlsx";
import { SECTIONS, type AashtoInputs, type AashtoResult, type AashtoRow } from "./engine";
import { computeExtras } from "./extras";
import { kindName } from "./format";

const GIRDER = { auto: "Gobernante (interior y exterior)", int: "Viga interior", ext: "Viga exterior" } as const;
const TENSION = { "019": "0.19·√f'c (condiciones normales)", severe: "0.0948·√f'c ≤ 0.19 ksi (corrosión severa)", none: "Sin tracción" } as const;
const RELEASE = { bonded: "0.24·√f'ci (con refuerzo adherido)", plain: "0.0948·√f'ci ≤ 0.2 ksi (sin refuerzo)" } as const;

/** Construye una hoja de tabla con fila de grupos, encabezados y filas de datos */
function tableSheet(title: string, muted: string, groups: [string, number][], heads: string[], rows: Cell[][], note: string, cols: number) {
  const b = new SheetBuilder(cols);
  b.title(title);
  b.muted(muted);
  const gRow = b.next;
  let c = 0;
  const cells: Cell[] = [];
  groups.forEach(([label, span]) => {
    for (let k = 0; k < span; k++) cells.push({ v: k === 0 ? label : "", s: "headGroup" });
    if (span > 1) b.merges.push(`${colName(c)}${gRow}:${colName(c + span - 1)}${gRow}`);
    c += span;
  });
  b.add(cells);
  b.head(...heads);
  b.heights[b.next - 1] = 30;
  rows.forEach((r) => b.add(r));
  const last = b.next - 1;
  b.blank();
  b.note(note, 220);
  return { b, last };
}
const xCell = (r: AashtoRow): Cell => ({ v: r.x, s: "label" });
const obsOf = (r: AashtoRow) => [r.isSupport ? "Apoyo (reacción)" : "", r.isCritical ? "Sección crítica dv" : "", r.isMid ? "Centro de luz" : "", r.clamped ? "Cortante en x diseño" : ""].filter(Boolean).join(" · ");
const okCell = (ok: boolean): Cell => ({ v: ok ? "Cumple" : "No cumple", s: ok ? "ok" : "fail" });

/** Hojas del libro de Excel para la herramienta de viga de puente AASHTO LRFD (puro, sin DOM) */
export function buildAashtoSheets(inp: AashtoInputs, res: AashtoResult): Sheet[] {
  const { df, mat, sec, loads, limits } = res;

  /* ---------- Resumen ---------- */
  const s1 = new SheetBuilder(4);
  s1.title("PreBeam · Viga de puente según AASHTO LRFD");
  s1.muted("Memoria exportada desde PreBeam. Herramienta de apoyo: los resultados deben ser revisados por el ingeniero responsable.");
  s1.blank();
  s1.band("Proyecto");
  s1.kv("Proyecto", inp.project || "—");
  s1.kv("Elemento", inp.element || "—");
  s1.kv("Calculó", inp.author || "—");
  s1.kv("Fecha", dateLong());
  s1.kv("Norma", "AASHTO LRFD Bridge Design Specifications", "", "carga viva HL-93 · Resistencia I, Servicio I/III, Fatiga I");
  s1.kv("Unidades", "kip · ft · in · ksi");
  s1.kv("Modelo", `Viga simplemente apoyada · L = ${inp.L.toFixed(2)} ft`, "", `${inp.nb} vigas @ ${inp.S.toFixed(2)} ft · ${df.nLanes} carril(es) · esviaje ${inp.skew}°`);
  s1.kv("Viga de diseño", `Viga ${kindName(res.kind)}`, "", res.auto ? "seleccionada automáticamente (mayor utilización)" : "elegida por el usuario");
  s1.blank();
  s1.band("Estado del diseño");
  s1.kv("Verificación", { v: res.allOk ? "CUMPLE" : "NO CUMPLE", s: res.allOk ? "ok" : "fail" }, "",
    res.allOk ? `${res.stirrupsTotal} estribos en la viga` : `flexión ${res.failFlex + res.failMin} · cortante ${res.failShear} · longitudinal ${res.failLong} · esfuerzos ${res.failStress}${res.defl.ok ? "" : " · deflexión"}`);
  s1.blank();
  s1.band("Resultados generales");
  s1.head("Parámetro", "Valor", "Unidad", "Nota");
  s1.kv("g momento (gobernante)", num(df[res.kind].mGov, "n3"), "", df[res.kind].mGovLabel);
  s1.kv("g cortante (gobernante)", num(df[res.kind].vGov, "n3"), "", df[res.kind].vGovLabel);
  s1.kv("Mu máximo (mitad de luz)", num(res.MuMax, "n1"), "kip·ft", `φMn = ${res.flex.phiMnMid.toFixed(1)} kip·ft`);
  s1.kv("Reacción última Ru", num(res.Ru), "kip", "Resistencia I en el eje del apoyo");
  s1.kv("Vu en sección crítica", num(res.VuCrit), "kip", `x = ${res.xCrit.toFixed(2)} ft (dv = ${res.dvCrit.toFixed(2)} in)`);
  s1.kv("fps a mitad de luz", num(res.flex.fpsMid, "n1"), "ksi", `εt = ${res.flex.epsMid.toFixed(4)} · φ = ${res.flex.phiMid.toFixed(3)}`);
  s1.kv("Aps total", num(mat.Aps, "n3"), "in²", `Pe = ${mat.Pe.toFixed(1)} kip`);
  s1.kv("Av estribos", num(res.Av), "in²", `${inp.stirrupBar} × ${inp.legs} ramales`);
  s1.kv("Deflexión por carga viva", num(res.defl.delta, "n3"), "in", isFinite(res.defl.limit) ? `límite L/${inp.deflLimit} = ${res.defl.limit.toFixed(3)} in · ${res.defl.governs}` : "sin límite");
  s1.kv("Estribos por semi-luz", { v: res.stirrupsHalf, s: "int" });
  s1.kv("Estribos en toda la viga", { v: res.stirrupsTotal, s: "int" });
  s1.kv("Secciones que no cumplen (flexión)", { v: res.failFlex + res.failMin, s: res.failFlex + res.failMin ? "fail" : "int" });
  s1.kv("Secciones que no cumplen (cortante)", { v: res.failShear, s: res.failShear ? "fail" : "int" });
  s1.kv("Secciones que no cumplen (longitudinal)", { v: res.failLong, s: res.failLong ? "fail" : "int" });
  s1.kv("Secciones que no cumplen (esfuerzos)", { v: res.failStress, s: res.failStress ? "fail" : "int" });
  s1.blank();
  s1.band("Advertencias");
  if (res.warnings.length) res.warnings.forEach((w) => s1.note(w, 70));
  else s1.note("Sin advertencias.");

  /* ---------- Datos de entrada ---------- */
  const s2 = new SheetBuilder(4);
  s2.title("Datos de entrada");
  s2.muted("Valores ingresados en PreBeam para este cálculo.");
  s2.blank();
  const put = (label: string, v: Cell, unit = "", note = "") => s2.kv(label, typeof v === "number" || typeof v === "string" ? { v, s: "text" } : v, unit, note);
  s2.band("Proyecto");
  s2.head("Variable", "Valor", "Unidad", "Descripción");
  put("Proyecto", inp.project || "—"); put("Elemento", inp.element || "—"); put("Calculó", inp.author || "—");
  s2.blank();
  s2.band("Geometría del puente");
  put("Luz de diseño L", inp.L, "ft", "eje a eje de apoyos"); put("Separación entre vigas S", inp.S, "ft"); put("Número de vigas Nb", inp.nb);
  put("Volado", inp.overhang, "ft", "eje de viga exterior a borde de losa"); put("Base de barrera", inp.barrierW, "in");
  put("Esviaje", inp.skew, "°"); put("Ancho total", num(df.W), "ft"); put("Ancho de calzada", num(df.roadway), "ft");
  put("Carriles de diseño", { v: df.nLanes, s: "text" }, "", inp.nLanes > 0 ? "fijado por el usuario" : "automático: floor(calzada / 12 ft)");
  put("Viga de diseño", GIRDER[inp.girder]); put("Verificación de cuerpo rígido", yesNo(inp.rigid), "", "C4.6.2.2.2d");
  s2.blank();
  s2.band("Losa");
  put("Espesor ts", inp.ts, "in"); put("Acartelamiento", inp.haunch, "in"); put("f'c losa", inp.fcDeck, "ksi");
  s2.blank();
  s2.band("Viga prefabricada");
  put("Sección", inp.section in SECTIONS ? SECTIONS[inp.section].label : "Personalizada");
  put("Área Ag", inp.Ag, "in²"); put("Inercia Ig", inp.Ig, "in⁴"); put("Altura h", inp.h, "in"); put("yb", inp.yb, "in", "fibra inferior al centroide");
  put("Ala superior bt", inp.bt, "in"); put("Ala inferior bb", inp.bb, "in"); put("Ancho del alma bw", inp.bw, "in");
  put("f'c viga", inp.fc, "ksi"); put("f'ci transferencia", inp.fci, "ksi"); put("Peso unitario del concreto", inp.wc, "kcf");
  put("Ancho del apoyo", inp.supportW, "in"); put("Extremo de viga a eje de apoyo", inp.endDist, "in");
  s2.blank();
  s2.band("Pretensado y acero pasivo");
  put("fpu", inp.fpu, "ksi"); put("fpj", inp.fpj, "ksi"); put("Pérdidas por transferencia", inp.lossT, "ksi"); put("Pérdidas totales", inp.lossTot, "ksi");
  put("fpi", num(mat.fpi, "n1"), "ksi"); put("fpe", num(mat.fpe, "n1"), "ksi");
  put("Torones rectos", { v: inp.sQty, s: "text" }, "torones", `${STRAND_TYPES[inp.sType]?.label ?? inp.sType} · y = ${inp.sY} in`);
  put("Torones harpeados", { v: inp.hQty, s: "text" }, "torones", `${STRAND_TYPES[inp.hType]?.label ?? inp.hType} · y centro = ${inp.hYMid} in · y extremo = ${inp.hYEnd} in · harpeo a ${inp.hHp}·L`);
  put("Aps total", num(mat.Aps, "n3"), "in²");
  put("As pasivo", inp.As, "in²", `ys = ${inp.ys} in · fy = ${inp.fyL} ksi`); put("φ flexión máximo", inp.phiF);
  s2.blank();
  s2.band("Cargas permanentes y carga viva");
  put("Barrera (cada una)", inp.wBarrier, "kip/ft"); put("Diafragma a centro de luz", inp.diaphragm, "kip");
  put("Superficie de rodadura", inp.tws, "in"); put("Peso de la superficie", inp.gws, "kcf"); put("Incremento dinámico IM", inp.IM, "%", "camión y tándem");
  s2.blank();
  s2.band("Factores de carga y resistencia");
  put("γDC", inp.gDC); put("γDW", inp.gDW); put("γLL (Resistencia I)", inp.gLL); put("γLL (Servicio III)", inp.gLLs3); put("γ Fatiga I", inp.gFat); put("φ cortante", inp.phiV);
  s2.blank();
  s2.band("Refuerzo transversal");
  put("Barra de estribo", STIRRUP_BARS[inp.stirrupBar]?.label ?? inp.stirrupBar); put("Ramales", inp.legs); put("Av", num(res.Av), "in²"); put("fy estribos", inp.fyv, "ksi");
  s2.blank();
  s2.band("Opciones de verificación");
  put("Paso entre secciones", inp.step, "ft"); put("Redondeo de s", inp.rounding, "in");
  put("Tracción en Servicio III", TENSION[inp.tensionRule]); put("Tracción en transferencia", RELEASE[inp.releaseRule]);
  put("Límite de deflexión", inp.deflLimit > 0 ? `L/${inp.deflLimit}` : "omitido");

  /* ---------- Factores de distribución ---------- */
  const s3 = new SheetBuilder(4);
  s3.title("Factores de distribución y propiedades");
  s3.muted("AASHTO LRFD §4.6.2.2 · vigas prefabricadas con losa colada en sitio (tipo k).");
  s3.blank();
  s3.band("Factores de distribución de carga viva");
  s3.head("Caso", "Interior", "Exterior", "Nota");
  const dfRow = (label: string, a: number | string, b: number | string, note = "") => s3.add([{ v: label, s: "label" }, typeof a === "number" ? num(a, "n3") : { v: a, s: "textC" }, typeof b === "number" ? num(b, "n3") : { v: b, s: "textC" }, { v: note, s: "text" }]);
  dfRow("Momento · un carril", df.int.m1, df.ext.lever, "ext.: regla de la palanca con presencia múltiple 1.2");
  dfRow("Momento · dos o más carriles", df.int.m2, df.ext.m2, "ext.: e·g interior");
  dfRow("Momento · cuerpo rígido", "—", df.ext.rigid > 0 ? df.ext.rigid : "omitido", "C4.6.2.2.2d");
  dfRow("Cortante · un carril", df.int.v1, df.ext.v1);
  dfRow("Cortante · dos o más carriles", df.int.v2, df.ext.v2);
  dfRow("g momento gobernante", df.int.mGov, df.ext.mGov, `int.: ${df.int.mGovLabel} · ext.: ${df.ext.mGovLabel}`);
  dfRow("g cortante gobernante", df.int.vGov, df.ext.vGov, `int.: ${df.int.vGovLabel} · ext.: ${df.ext.vGovLabel}`);
  dfRow("g fatiga (un carril sin 1.2)", df.int.fat, df.ext.fat);
  s3.blank();
  s3.band("Parámetros");
  s3.head("Variable", "Valor", "Unidad", "Nota");
  s3.kv("Kg", num(df.Kg, "n1"), "in⁴", "n·(I + A·eg²)"); s3.kv("eg", num(df.eg), "in"); s3.kv("n = Ec viga / Ec losa (Kg)", num(df.n, "n3"));
  s3.kv("de", num(df.de), "ft"); s3.kv("Factor de esviaje (momento)", num(df.skewM, "n3")); s3.kv("Factor de esviaje (cortante)", num(df.skewV, "n3"));
  s3.blank();
  s3.band(`Propiedades · viga ${kindName(res.kind)}`);
  s3.head("Variable", "Valor", "Unidad", "Nota");
  s3.kv("Ec viga", num(mat.Eg, "n1"), "ksi"); s3.kv("Ec losa", num(mat.Ed, "n1"), "ksi"); s3.kv("Ec transferencia", num(mat.Eci, "n1"), "ksi"); s3.kv("fr", num(mat.fr, "n3"), "ksi", "0.24·√f'c");
  s3.kv("Ancho efectivo b", num(sec.bEff), "in", "§4.6.2.6.1"); s3.kv("Ancho transformado", num(sec.bTr), "in"); s3.kv("Altura total H", num(sec.H), "in");
  s3.kv("Ac compuesta", num(sec.Ac), "in²"); s3.kv("ybc compuesta", num(sec.ybc), "in"); s3.kv("Ic compuesta", num(sec.Ic, "n1"), "in⁴"); s3.kv("Sbc", num(sec.Sbc, "n1"), "in³");
  s3.kv("Sb viga", num(sec.Sb, "n1"), "in³"); s3.kv("St viga", num(sec.St, "n1"), "in³");
  s3.kv("Longitud de transferencia", num(mat.lt), "in", "60·db");
  s3.blank();
  s3.band("Cargas permanentes por viga");
  s3.head("Carga", "Valor", "Unidad", "Nota");
  s3.kv("Peso de la viga (DC1)", num(loads.wGirder, "n3"), "kip/ft"); s3.kv("Losa (DC2)", num(loads.wSlab, "n3"), "kip/ft", `ancho tributario ${loads.slabTrib.toFixed(2)} ft`);
  s3.kv("Acartelamiento (DC2)", num(loads.wHaunch, "n3"), "kip/ft"); s3.kv("Diafragma (DC2)", num(loads.Pdia), "kip", "a centro de luz");
  s3.kv("Barreras (DC3)", num(loads.wBarrier, "n3"), "kip/ft", "repartidas por igual"); s3.kv("Superficie de rodadura (DW)", num(loads.wDW, "n3"), "kip/ft");
  s3.blank();
  s3.band("Límites de esfuerzo");
  s3.head("Verificación", "Límite", "Unidad", "Nota");
  s3.kv("Transferencia · compresión", num(limits.relComp, "n3"), "ksi", "0.65·f'ci"); s3.kv("Transferencia · tracción", num(-limits.relTens, "n3"), "ksi");
  s3.kv("Servicio · compresión permanente", num(limits.compPerm, "n3"), "ksi", "0.45·f'c"); s3.kv("Servicio · compresión total", num(limits.compTot, "n3"), "ksi", "0.60·φw·f'c");
  s3.kv("Servicio III · tracción", num(-limits.tensIII, "n3"), "ksi"); s3.kv("Losa · permanente / total", `${limits.deckPerm.toFixed(2)} / ${limits.deckTot.toFixed(2)}`, "ksi");
  s3.kv("Fatiga I", num(limits.fat, "n3"), "ksi", "0.40·f'c con ½ (pretensado + permanentes)");

  /* ---------- Solicitaciones ---------- */
  const a = tableSheet("Solicitaciones por viga · HL-93", `Semi-luz · momentos en kip·ft, cortantes en kip · viga ${kindName(res.kind)} · g momento ${df[res.kind].mGov.toFixed(3)} · g cortante ${df[res.kind].vGov.toFixed(3)}`,
    [["Sección", 1], ["Momento no factorado (kip·ft)", 6], ["Momento factorado (kip·ft)", 3], ["Cortante (kip)", 4], ["Observación", 1]],
    ["x (ft)", "M DC1", "M DC2", "M DC3", "M DW", "M LL+IM", "M LL sin g", "M Serv. I", "M Serv. III", "Mu Res. I", "V DC", "V DW", "V LL+IM", "Vu Res. I", "Observación"],
    res.rows.map((r) => [xCell(r), num(r.MDC1), num(r.MDC2), num(r.MDC3), num(r.MDW), num(r.MLL), num(r.MLLraw), num(r.MsI), num(r.MsIII), num(r.Mu), num(r.VDC), num(r.VDW), num(r.VLL), num(r.Vu), { v: obsOf(r), s: "text" }]),
    "LL+IM = g·[(1+IM)·máx(camión, tándem) + carril] con la posición exacta de los ejes en cada sección. «M LL sin g» = máx(camión, tándem) por carril sin IM. La fila x = 0 contiene la reacción en el apoyo.", 15);
  const sheetA = a.b.toSheet("Solicitaciones", { widths: [11, 11, 11, 11, 11, 12, 12, 12, 12, 12, 11, 11, 11, 12, 26], freeze: { rows: 4, cols: 1 }, tabColor: "C7F36B" });

  /* ---------- Flexión ---------- */
  const fx = tableSheet("Resistencia a flexión · §5.6.3", `Sección compuesta con f'c de la losa · fps = fpu·(1 − k·c/dp) · k = ${mat.k.toFixed(3)} · β1 = ${mat.beta1.toFixed(3)}`,
    [["Sección", 1], ["Geometría (in)", 4], ["Torón (ksi)", 2], ["Deformación y φ", 2], ["Capacidad y demanda (kip·ft)", 4], ["Refuerzo mínimo (kip·ft)", 4]],
    ["x (ft)", "ȳps", "dp", "c", "a", "fps", "fpx", "εt", "φ", "Mn", "φMn", "Mu", "Mu/φMn", "Mcr", "mín(1.33Mu, Mcr)", "Mmín/φMn", "Estado"],
    res.rows.map((r) => [xCell(r), num(r.ybs), num(r.dp), num(r.c), num(r.a), num(r.fps, "n1"), num(r.fpx, "n1"), num(r.epsT, "n4"), num(r.phi, "n3"), num(r.Mn, "n1"), num(r.phiMn, "n1"), num(r.Mu, "n1"),
      r.Mu > 1e-6 ? num(r.dcM, "n3") : dash, num(r.Mcr, "n1"), num(r.Mmin, "n1"), r.Mu > 1e-6 ? num(r.dcMin, "n3") : dash, flexStatusCell(r.flexStatus)]),
    "fpx = esfuerzo del torón dentro de la longitud de desarrollo (§5.11.4.2) · φ por deformación (εt 0.002 → 0.75; 0.005 → φ máx.) · Mcr = (γ1·fr + γ2·fcpe)·Sc − Mdnc·(Sc/Snc − 1) con γ1 = 1.6, γ2 = 1.1.", 17);
  const sheetF = fx.b.toSheet("Flexión", { widths: [11, 9, 9, 9, 9, 9, 9, 10, 9, 11, 11, 11, 10, 11, 14, 11, 12], freeze: { rows: 4, cols: 1 }, tabColor: "111310" });

  /* ---------- Esfuerzos ---------- */
  const sc = (v: number, dcv: number): Cell => ({ v, s: dcv > 1.0001 ? "fail" : "n3" });
  const stx = tableSheet("Esfuerzos en transferencia y servicio · §5.9.2", "Compresión positiva (+) · tracción negativa (−) · ksi",
    [["Sección", 1], ["Transferencia", 2], ["Servicio I (viga)", 2], ["Servicio III", 1], ["Losa", 2], ["Fatiga I", 1], ["Verificación", 2]],
    ["x (ft)", "Sup. viga", "Inf. viga", "Sup. perm.", "Sup. total", "Inf. Serv. III", "Losa perm.", "Losa total", "Fatiga sup.", "D/C máx", "Estado"],
    res.rows.map((r) => [xCell(r), sc(r.stress.relTop, r.stress.dcRelTop), sc(r.stress.relBot, r.stress.dcRelBot), sc(r.stress.topPerm, r.stress.dcTopPerm), sc(r.stress.topTot, r.stress.dcTopTot), sc(r.stress.botIII, r.stress.dcBotIII),
      sc(r.stress.deckPerm, r.stress.dcDeckPerm), sc(r.stress.deckTot, r.stress.dcDeckTot), sc(r.stress.fatTop, r.stress.dcFat), num(r.stress.dc, "n3"), okCell(r.stress.ok)]),
    `Límites (ksi) · transferencia: +${limits.relComp.toFixed(3)} / −${limits.relTens.toFixed(3)} · servicio: +${limits.compPerm.toFixed(3)} (permanentes), +${limits.compTot.toFixed(3)} (totales), −${limits.tensIII.toFixed(3)} (Servicio III) · losa ${limits.deckPerm.toFixed(2)} / ${limits.deckTot.toFixed(2)} · fatiga ${limits.fat.toFixed(3)}.`, 11);
  const sheetS = stx.b.toSheet("Esfuerzos", { widths: [11, 11, 11, 11, 11, 13, 11, 11, 12, 10, 13], freeze: { rows: 4, cols: 1 }, tabColor: "C7F36B" });

  /* ---------- Cortante ---------- */
  const sh = tableSheet("Cortante · método general (MCFT simplificado) · §5.7.3", `Sección crítica a dv = ${res.dvCrit.toFixed(2)} in de la cara interior del apoyo (x = ${res.xCrit.toFixed(2)} ft) · φv = ${inp.phiV}`,
    [["Sección", 2], ["Demanda (kip, kip·ft)", 3], ["Parámetros MCFT", 3], ["Resistencia (kip)", 4], ["Separación de estribos (in)", 4], ["Verificación", 4]],
    ["x (ft)", "x diseño", "Vu", "Mu conc.", "dv (in)", "εs ×10³", "θ (°)", "β", "Vc", "Vp", "Vs req.", "φVn", "s teórico", "s máx", "s mín Av", "s real", "D/C", "D/C long.", "Estado", "Observación"],
    res.rows.map((r) => [xCell(r), num(r.xe), num(r.shear.Vu), num(r.shear.Mu, "n1"), num(r.shear.dv), num(r.shear.eps * 1000, "n3"), num(r.shear.theta, "n1"), num(r.shear.beta), num(r.shear.Vc), num(r.shear.Vp), num(Math.max(0, r.shear.VsReq)), num(r.shear.phiVn),
      num(r.shear.sTheo, "n2", true), num(r.shear.sMax), num(r.shear.sMin, "n1"), r.shear.sReal > 0 ? { v: r.shear.sReal, s: "n2" } : dash, r.shear.dc > 0 ? num(r.shear.dc, "n3") : dash, isFinite(r.shear.longDc) ? num(r.shear.longDc, "n3") : dash, statusCell(r.shear.status), { v: obsOf(r), s: "text" }]),
    "εs = (|Mu|/dv + |Vu−Vp| − Aps·fpo)/(Es·As + Ep·Aps), fpo = 0.7·fpu · β = 4.8/(1+750εs) · θ = 29+3500εs · Vc = 0.0316·β·λ√f'c·bv·dv · Vs = Av·fy·dv·cotθ/s · s máx según §5.7.2.6 · D/C long. = demanda / capacidad de refuerzo longitudinal §5.7.3.5.", 20);
  const sheetV = sh.b.toSheet("Cortante", { widths: [11, 10, 10, 11, 9, 10, 9, 8, 10, 10, 10, 10, 10, 9, 10, 9, 9, 10, 13, 26], freeze: { rows: 4, cols: 1 }, autoFilter: `A4:${colName(19)}${sh.last}`, tabColor: "111310" });

  /* ---------- Armado ---------- */
  const s8 = new SheetBuilder(7);
  s8.title("Distribución de estribos");
  s8.muted(`Estribos ${Array.from(new Set(res.zones.map((z) => z.bar))).join(", ")} de ${inp.legs} ramales (Av = ${Array.from(new Set(res.zones.map((z) => z.Av.toFixed(2)))).join(" / ")} in²). Cada zona tiene separación constante; la viga es simétrica respecto al centro de luz.`);
  s8.blank();
  s8.band("Zonas de la semi-luz");
  s8.head("Zona", "De x (ft)", "A x (ft)", "Longitud (ft)", "s (in)", "Estribos", "Estado");
  const z0 = s8.next;
  res.zones.forEach((z, i) => s8.add([{ v: `Z${i + 1} · ${z.bar}`, s: "label" }, num(z.from), num(z.to), num(z.to - z.from), z.s > 0 ? { v: z.s, s: "n2" } : dash, z.count > 0 ? { v: z.count, s: "int" } : dash, statusCell(z.status)]));
  const z1 = s8.next - 1;
  const blank7 = (label: string, v: number, f: string): Cell[] => [{ v: label, s: "label" }, { v: "", s: "text" }, { v: "", s: "text" }, { v: "", s: "text" }, { v: "", s: "text" }, { v, s: "int", f }, { v: "", s: "text" }];
  const rHalf = s8.add(blank7("Estribos por semi-luz", res.stirrupsHalf, z1 >= z0 ? `SUM(F${z0}:F${z1})` : "0"));
  s8.add(blank7("Estribos en toda la viga (×2)", res.stirrupsTotal, `2*F${rHalf}`));
  s8.blank();
  s8.band("Pretensado");
  s8.head("Grupo", "Cantidad", "y centro (in)", "y extremo (in)", "Aps (in²)", "Pe (kip)", "");
  const g = (label: string, qty: number, type: string, ym: number, ye: number): Cell[] => { const ap = qty * (STRAND_TYPES[type]?.area ?? 0); return [{ v: label, s: "label" }, { v: qty, s: "int" }, num(ym), num(ye), num(ap, "n3"), num(ap * mat.fpe, "n1"), { v: STRAND_TYPES[type]?.label ?? type, s: "text" }]; };
  s8.add(g("Torones rectos", inp.sQty, inp.sType, inp.sY, inp.sY));
  s8.add(g("Torones harpeados", inp.hQty, inp.hType, inp.hYMid, inp.hYEnd));
  s8.blank();
  s8.band("Deflexión por carga viva · §3.6.1.3.2");
  s8.head("Concepto", "Valor", "Unidad", "", "", "", "");
  const d = res.defl;
  const dl = (label: string, v: Cell, u: string): Cell[] => [{ v: label, s: "label" }, v, { v: u, s: "text" }, { v: "", s: "text" }, { v: "", s: "text" }, { v: "", s: "text" }, { v: "", s: "text" }];
  s8.add(dl("Factor de distribución de deflexión", num(d.df, "n3"), "m·NL/Nb"));
  s8.add(dl("Camión solo (1+IM)", num(d.truck, "n3"), "in"));
  s8.add(dl("25 % camión + carril", num(d.lane, "n3"), "in"));
  s8.add(dl("Deflexión máxima", num(d.delta, "n3"), "in"));
  s8.add(dl("Límite", isFinite(d.limit) ? num(d.limit, "n3") : dash, "in"));
  s8.add(dl("Estado", d.ok ? { v: "Cumple", s: "ok" } : { v: "No cumple", s: "fail" }, ""));

  /* ---------- Complementarias ---------- */
  const ex = computeExtras(res);
  const T = (v: string): Cell => ({ v, s: "text" });
  const stTxt = { ok: "Cumple", warn: "Revisar", fail: "No cumple", na: "No aplica" } as const;
  const scx = new SheetBuilder(4);
  scx.title("Verificaciones complementarias");
  scx.muted("Operaciones de la hoja de Excel: pérdidas, torones requeridos, contraflecha, interfaz, carga peatonal, fatiga, extremos y cantidades. No modifican el estado global del diseño.");
  scx.blank();
  scx.band("Resumen");
  scx.head("Verificación", "Estado", "", "Detalle");
  ex.checks.forEach((c) => scx.add([{ v: c.label, s: "label" }, { v: stTxt[c.state], s: c.state === "ok" ? "ok" : c.state === "fail" ? "fail" : c.state === "warn" ? "warn" : "info" }, T(""), T(c.note)]));
  scx.blank();
  scx.band("Sección desde dimensiones");
  if (ex.geom.ok) {
    scx.kv("Área Ag", num(ex.geom.A), "in²", `ingresada ${inp.Ag.toFixed(2)}`);
    scx.kv("Inercia Ig", num(ex.geom.I, "n1"), "in⁴", `ingresada ${inp.Ig.toFixed(1)}`);
    scx.kv("yb", num(ex.geom.yb), "in", `ingresada ${inp.yb.toFixed(2)}`);
    ex.geom.pieces.forEach((p) => scx.kv(p.name, num(p.area), "in²", `y = ${p.y.toFixed(3)} in`));
  } else scx.kv("Dimensiones", T("Incompletas"), "", ex.geom.errors.join(" "));
  scx.blank();
  const l = ex.losses;
  scx.band(`Pérdidas de presfuerzo por componentes (RH = ${inp.rh} %, relajación ${inp.relax === "pci" ? "PCI" : "AASHTO"})`);
  scx.kv("fcir", num(l.fcir, "n3"), "ksi");
  scx.kv("fcds", num(l.fcds, "n3"), "ksi");
  scx.kv("Acortamiento elástico ES", num(l.ES), "ksi", `ingresada ${inp.lossT}`);
  scx.kv("Contracción SH", num(l.SH), "ksi", "17 − 0.15·RH");
  scx.kv("Flujo plástico CRc", num(l.CRc), "ksi", "12·fcir − 7·fcds");
  scx.kv("Relajación CRs", num(l.CRs), "ksi");
  scx.kv("Pérdidas totales", num(l.total), "ksi", `${(l.pctTot * 100).toFixed(2)} % de fpj · ingresadas ${inp.lossTot}`);
  scx.kv("fpe calculado", num(l.fpeCalc, "n1"), "ksi");
  scx.blank();
  scx.band("Número de torones requerido");
  scx.kv("Pe requerida", num(ex.strands.PeReq, "n1"), "kip", `provista ${res.mat.Pe.toFixed(1)}`);
  scx.kv("Torones requeridos", num(ex.strands.nReq, "int"), "", `provistos ${ex.strands.nProv}`);
  scx.blank();
  scx.band("Contraflecha y deflexiones (↑ positivo)");
  const c = ex.camber;
  scx.head("Efecto", "Corto plazo (in)", "Largo plazo (in)", "Multiplicador PCI");
  ([["Contraflecha CI", c.CI, c.ltCamber, "2.2"], ["Peso propio DPP", c.DPP, c.ltPP, "2.4"], ["Losa y diafragma DL", c.DL, c.ltSlab, "2.3"], ["Sobreimpuestas DSI", c.DSI, c.ltSI, "3.0"]] as [string, number, number, string][])
    .forEach(([a2, v, w, m]) => scx.add([{ v: a2, s: "label" }, num(v, "n3"), num(w, "n3"), { v: m, s: "textC" }]));
  scx.add([{ v: "En montaje (1.8·CI + 1.85·DPP)", s: "label" }, num(c.erection, "n3"), T(""), T("")]);
  scx.add([{ v: "Tras construcción / neta a largo plazo", s: "label" }, num(c.afterConstruction, "n3"), num(c.longTerm, "n3"), T("")]);
  scx.blank();
  const i = ex.iface;
  scx.band("Cortante de interfaz losa–viga");
  scx.kv("Coeficientes", T(i.coef.label), "", `c = ${i.coef.c} ksi · μ = ${i.coef.mu} · K1 = ${i.coef.K1} · K2 = ${i.coef.K2} ksi`);
  scx.kv("Vui = Vu1 / dv", num(i.Vui, "n3"), "kip/in", `Vu1 = ${i.Vu1.toFixed(2)} kip · dv = ${i.dv.toFixed(2)} in`);
  scx.kv("Vn requerido", num(i.VnReq, "n3"), "kip/in");
  scx.kv("Avf requerido", num(i.AvfReq * 12, "n3"), "in²/ft");
  scx.kv("Avf provisto (estribos)", num(i.AvfProv * 12, "n3"), "in²/ft");
  scx.kv("Avf mínimo", num(i.AvfMin * 12, "n3"), "in²/ft");
  scx.kv("Refuerzo adicional", num(i.AvfExtra, "n3"), "in²/ft", `${i.legsExtra} ramales adicionales`);
  scx.kv("Límite Vn máx.", num(i.VnLimit), "kip/in", { ok: "Cumple con estribos", extra: "Requiere refuerzo adicional", fail: "No cumple" }[i.status]);
  scx.blank();
  scx.band("Carga peatonal");
  if (ex.ped.active) {
    scx.kv("w peatonal", num(ex.ped.wp, "n3"), "kip/ft", `${inp.pedP} psf × ${inp.pedW} ft`);
    scx.kv("Mu total / φMn (máx.)", num(ex.ped.dcMax, "n3"), "", ex.ped.ok ? "Cumple" : "No cumple");
    scx.kv("Fibra inferior Serv. III + peatonal", num(ex.ped.botTotal, "n3"), "ksi");
    scx.kv("Fibra superior total + peatonal", num(ex.ped.topTotal, "n3"), "ksi");
  } else scx.kv("Estado", T("No considerada"), "", "ancho de acera o carga = 0");
  scx.blank();
  scx.band("Fatiga de los torones y c/de");
  scx.kv("M fatiga", num(ex.fat.Mfat, "n1"), "kip·ft");
  scx.kv("γ·Δfp", num(ex.fat.dFfac, "n3"), "ksi", `umbral ${ex.fat.limit} ksi · ${ex.fat.ok ? "Cumple" : "No cumple"}`);
  scx.kv("Esfuerzo neto fibra inferior", num(ex.fat.netBot, "n3"), "ksi", ex.fat.cracked ? "sección agrietada" : "sección sin fisurar");
  scx.kv("c / de", num(ex.cde.ratio, "n3"), "", `límite 0.42 · ${ex.cde.ok ? "Cumple" : "No cumple"}`);
  scx.blank();
  scx.band("Extremo: fuerza completa y desadherencia");
  scx.kv("Esfuerzo superior", num(ex.ends.ftop, "n3"), "ksi", `permitido −${res.limits.relTens.toFixed(3)}`);
  scx.kv("Esfuerzo inferior", num(ex.ends.fbot, "n3"), "ksi", `permitido ${res.limits.relComp.toFixed(3)}`);
  scx.kv("As pasivo requerido", num(ex.ends.AsReq), "in²", `T = ${ex.ends.T.toFixed(1)} kip · fs = ${ex.ends.fs.toFixed(0)} ksi`);
  scx.kv("Torones a desadherir (máx.)", num(ex.ends.maxDebond, "int"));
  scx.blank();
  scx.band("Cantidades por viga");
  scx.kv("Concreto de la viga", num(ex.qty.Vgirder, "n1"), "ft³", `${ex.qty.VgirderM3.toFixed(2)} m³`);
  scx.kv("Concreto de la losa", num(ex.qty.Vslab, "n1"), "ft³");
  scx.kv("Peso de la viga", num(ex.qty.weight, "n1"), "kip");
  scx.kv("Torón total", num(ex.qty.strandLen, "n1"), "ft", `${ex.qty.strandLenPerM.toFixed(1)} m`);

  return [
    s1.toSheet("Resumen", { widths: [36, 30, 12, 56], tabColor: "C7F36B" }),
    s2.toSheet("Datos de entrada", { widths: [44, 26, 12, 52], tabColor: "111310" }),
    s3.toSheet("Factores y propiedades", { widths: [38, 14, 14, 54], tabColor: "C7F36B" }),
    sheetA, sheetF, sheetS, sheetV,
    s8.toSheet("Armado", { widths: [30, 12, 14, 14, 12, 12, 26], tabColor: "111310" }),
    scx.toSheet("Complementarias", { widths: [42, 18, 18, 62], tabColor: "C7F36B" }),
  ];
}

/** Genera y descarga el libro; devuelve el nombre del archivo */
export function exportAashtoXlsx(inp: AashtoInputs, res: AashtoResult): string {
  const bytes = buildXlsx(buildAashtoSheets(inp, res), { title: `PreBeam · ${inp.project || "Viga de puente AASHTO LRFD"}`, author: inp.author });
  return downloadXlsx(bytes, safeFileName(inp.project, inp.element, "aashto") + ".xlsx");
}
