/**
 * Viga de ejemplo (BT-72, L = 110 ft, S = 9 ft, 5 vigas) con la misma forma que `AashtoResult` de PreBeam.
 * Solo existe para esta demostración: en PreBeam los datos vienen del motor de la viga AASHTO.
 */
import type { AashtoLike, AashtoRowLike } from "./fromAashto";

export function sampleAashto(): AashtoLike {
  const L = 110, S = 9, nb = 5, overhang = 3.5, barrierW = 15;
  const wc = 0.15, Ag = 767, ts = 8, haunch = 1, bt = 42;
  const wGirder = (Ag / 144) * wc;
  const wSlab = (ts / 12) * S * wc;
  const wHaunch = (haunch / 12) * (bt / 12) * wc;
  const wBarrier = (2 * 0.4) / nb;
  const W = (nb - 1) * S + 2 * overhang;
  const roadway = W - (2 * barrierW) / 12;
  const wDW = ((2.5 / 12) * 0.14 * roadway) / nb;
  const Pdia = 1.2;
  const half = L / 2;
  const IM = 33, dfV = 0.884;

  const rows: AashtoRowLike[] = [];
  for (let x = 0; x <= half + 1e-9; x += 5) {
    const VDC = (wGirder + wSlab + wHaunch + wBarrier) * (half - x) + Pdia / 2;
    const VDW = wDW * (half - x);
    const truck = 32 + (32 * (L - x - 14)) / L + (8 * (L - x - 28)) / L; // reacción aproximada en x=0 del camión 8-32-32
    const lane = (0.64 * (L - x) ** 2) / (2 * L);
    const VLL = dfV * ((1 + IM / 100) * (x === 0 ? truck : truck * (1 - x / L)) + lane);
    /* torones harpeados: ybs de 60 in en el extremo a 7.9 in a 0.4L, luego recto */
    const hp = 0.4 * L;
    const ybs = x >= hp ? 6.7 : (22 * 4.5 + 6 * (60 + ((10 - 60) * x) / hp)) / 28;
    rows.push({ x, isSupport: x === 0, VDC, VDW, VLL, ybs });
  }
  return {
    kind: "int",
    inp: { L, IM, supportW: 10, endDist: 6, bb: 26, yb: 36.6 },
    mat: { Eg: 33000 * 0.15 ** 1.5 * Math.sqrt(7), Pe: 28 * 0.217 * 160 },
    sec: { Ic: 1_080_000, Ig: 545_894 },
    loads: { wGirder, wSlab, wHaunch, wBarrier, wDW, Pdia },
    defl: { df: (0.85 * 3) / nb },
    rows,
  };
}
