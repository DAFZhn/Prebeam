import type { AbutmentInput, AbutmentResult } from "./engine/abutment";

export function chartData(i: AbutmentInput, r: AbutmentResult) {
  // 1. Presiones bajo la zapata
  const pData = r.combos[0].profile.map((p, k) => {
    const row: Record<string, number> = { x: +p.x.toFixed(3) };
    r.combos.forEach((c) => { row[c.def.id] = +c.profile[k].q.toFixed(2); });
    return row;
  });
  // 2. Vástago
  const stem = r.stemStations.map((s) => ({ z: +s.z.toFixed(2), Mu: +s.Mu.toFixed(1), Vu: +s.Vu.toFixed(1), Ms: +s.Ms.toFixed(1) }));
  const stemAs = r.stemStations.filter((s) => s.z > 0).map((s) => ({ z: +s.z.toFixed(2), req: +s.AsReq.toFixed(0), prov: +r.stem.AsProv.toFixed(0) }));
  // 3. Razones demanda/capacidad
  const ratios = r.combos.map((c) => ({
    name: c.def.id,
    Excentricidad: +(Math.abs(c.e) / c.eLim).toFixed(3),
    Deslizamiento: +(1 / Math.max(c.slideRatio, 1e-6) * (c.def.kind === "service" ? i.fsSlideMin : 1)).toFixed(3),
    "Capacidad portante": +c.bearingRatio.toFixed(3),
  }));
  // 4. Aporte de cada carga en la combinación de Resistencia Ia
  const sel = r.combos.find((c) => c.def.id === "R1a") ?? r.combos[0];
  const contrib = sel.rows.map((row) => ({ name: row.name.length > 22 ? row.name.slice(0, 21) + "…" : row.name, Resistente: +(row.V * row.x).toFixed(1), Volcante: +(row.H * row.y).toFixed(1) }));
  // 5. Presión de tierra sobre el plano
  const earth = Array.from({ length: 21 }, (_, k) => {
    const z = (r.Hp * k) / 20;
    return { z: +z.toFixed(2), Tierra: +(r.Ka * i.gammaB * z * Math.cos(r.alpha)).toFixed(2), LS: i.useLS ? +(r.Ka * i.gammaB * r.heq * Math.cos(r.alpha)).toFixed(2) : 0 };
  });

  return { pData, stem, stemAs, ratios, contrib, earth };
}
