import type {AbutmentInput,AbutmentResult} from "./engine/abutment";
const fmt=(n:number,d=2)=>Number.isFinite(n)?n.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d}):"—";
export function memory(i:AbutmentInput,r:AbutmentResult){
  const s1 = r.combos[0];
  const ra = r.combos.find((c) => c.def.id === "R1a")!;
  const rb = r.combos.find((c) => c.def.id === "R1b")!;
  const xs = i.Lt + i.tBot;
  return [
    {title:"1. Geometría",lines:[
      `Lh = B − Lt − tBot = ${fmt(i.B)} − ${fmt(i.Lt)} − ${fmt(i.tBot)} = ${fmt(r.Lh)} m`,
      `H' = hf + hs + Lh·tanβ = ${fmt(i.hf)} + ${fmt(i.hs)} + ${fmt(r.Lh)}·tan(${i.beta}°) = ${fmt(r.Hp)} m`,
      `Cara posterior del vástago: x = Lt + tBot = ${fmt(xs)} m`,
    ]},
    {title:"2. Empuje de tierras",lines:[
      ...(i.method==="rankine"?[`Ka (Rankine) = cosβ·(cosβ − √(cos²β − cos²φ)) / (cosβ + √(cos²β − cos²φ)) = ${fmt(r.Ka, 4)}`]:[]),
      ...(i.method==="coulomb"?[`Ka (Coulomb, θ = 90°) = cos²φ / [cosδ·(1 + √(sin(φ+δ)·sin(φ−β)/(cosδ·cosβ)))²] = ${fmt(r.Ka, 4)}`]:[]),
      `Pa = ½·Ka·γ·H'² = ½·${fmt(r.Ka, 4)}·${fmt(i.gammaB, 1)}·${fmt(r.Hp)}² = ${fmt(r.Pa)} kN/m`,
      `Ph = Pa·cosα = ${fmt(r.Ph)} kN/m (en H'/3 = ${fmt(r.Hp / 3)} m) · Pv = Pa·senα = ${fmt(r.Pv)} kN/m`,
      ...(i.useLS?[`h_eq (AASHTO Tabla 3.11.6.4-1, H' = ${fmt(r.Hp)} m) = ${fmt(r.heq)} m → LSh = Ka·γ·h_eq·H'·cosα = ${fmt(r.Ka * i.gammaB * r.heq * r.Hp * Math.cos(r.alpha))} kN/m (en H'/2)`]:[]),
      ...(i.kh > 0?[`Mononobe-Okabe: θ = atan(kh/(1−kv)); Kae = ${fmt(r.Kae, 4)}; ΔPAE = ½(Kae−Ka)γH'²(1−kv)cosα (en 0.6H')`]:[]),
      ...(i.usePassive?[`Kp = tan²(45+φ/2) = ${fmt(r.Kp, 3)}; Rp = ½·Kp·γ·(Df+hf)² = ${fmt(r.Rep)} kN/m`]:[]),
    ]},
    {title:"3. Cargas verticales y horizontales",lines:[
      ...r.items.map(it=>`${it.name}: V = ${fmt(it.V)} · H = ${fmt(it.H)} kN/m · x = ${fmt(it.x)} m · y = ${fmt(it.y)} m`),
    ]},
    {title:"4. Estabilidad — Servicio I",lines:[
      `ΣV = ${fmt(s1.V)} · ΣH = ${fmt(s1.H)} · ΣMr = ${fmt(s1.Mr)} · ΣMo = ${fmt(s1.Mo)}`,
      `x̄ = (ΣMr − ΣMo)/ΣV = ${fmt(s1.xbar, 3)} m · e = B/2 − x̄ = ${fmt(s1.e, 3)} m (límite B/6 = ${fmt(s1.eLim, 3)} m)`,
      `FS volcamiento = ΣMr/ΣMo = ${fmt(s1.fsOvert)} (mín. ${i.fsOvertMin})`,
      `FS deslizamiento = (μ·ΣV + Rp)/ΣH = ${fmt(s1.slideRatio)} (mín. ${i.fsSlideMin})`,
      `q_max = máx(q_puntera, q_talón) = ${fmt(s1.qmax)} kPa · q_min = ${fmt(s1.qmin)} kPa · qa = ${fmt(i.qa)} kPa`,
    ]},
    {title:"5. Estabilidad — Resistencia",lines:[
      `Ia: ΣV = ${fmt(ra.V)} · ΣH = ${fmt(ra.H)} · x̄ = ${fmt(ra.xbar, 3)} · e = ${fmt(ra.e, 3)} (≤ B/3 = ${fmt(ra.eLim, 3)}) · q = ΣV/(B−2|e|) = ${fmt(ra.qeq)} · límite φqn = ${fmt(ra.qLimit)} kPa`,
      `Ib: ΣV = ${fmt(rb.V)} · ΣH = ${fmt(rb.H)} · x̄ = ${fmt(rb.xbar, 3)} · e = ${fmt(rb.e, 3)} · φ·μ·ΣV + φRp = ${fmt(rb.slideCap)} · demanda ΣH = ${fmt(rb.H)} (razón ${fmt(rb.slideRatio)})`,
    ]},
    {title:"6. Diseño del vástago (base)",lines:[
      `Mu = ${fmt(Math.abs(r.stem.Mu))} kN·m/m · Vu = ${fmt(Math.abs(r.stem.Vu))} kN/m · d = ${fmt(r.stem.d, 0)} mm`,
      `Mcr = fr·S = 0.63√f'c·b·h²/6 = ${fmt(r.stem.Mcr)} kN·m/m → M diseño = ${fmt(r.stem.Md)} kN·m/m`,
      `ρ = (0.85f'c/fy)(1 − √(1 − 2Rn/0.85f'c)) → As = ${fmt(r.stem.AsReq, 0)} mm²/m → Ø${r.stem.db} @ ${fmt(r.stem.s / 1000, 3)} m (As = ${fmt(r.stem.AsProv, 0)} mm²/m)`,
      `φVc = 0.9·0.083·β·√f'c·b·dv = ${fmt(r.stem.phiVc)} kN/m (β = 2)`,
    ]},
    {title:"7. Diseño de la zapata",lines:[
      `Talón: Mu = ${fmt(Math.abs(r.heel.Mu))} kN·m/m · Vu = ${fmt(Math.abs(r.heel.Vu))} kN/m → As = ${fmt(r.heel.AsReq, 0)} mm²/m → Ø${r.heel.db} @ ${fmt(r.heel.s / 1000, 3)} m`,
      `Puntera: Mu = ${fmt(Math.abs(r.toe.Mu))} kN·m/m · Vu = ${fmt(Math.abs(r.toe.Vu))} kN/m → As = ${fmt(r.toe.AsReq, 0)} mm²/m → Ø${r.toe.db} @ ${fmt(r.toe.s / 1000, 3)} m`,
    ]},
    {title:"8. Fisuración (5.6.7) y desarrollo",lines:[
      `smax = 123000·γe/(βs·fss) − 2dc, γe = 0.75 · vástago: fss = ${fmt(r.stem.fss, 0)} MPa → smax = ${Number.isFinite(r.stem.smax) ? fmt(r.stem.smax, 0) : "—"} mm`,
      `ld,b = máx(0.02·Ab·fy/√f'c; 0.06·db·fy) = ${fmt(r.stem.ldb, 0)} mm (vástago)`,
    ]},
  ];
}
