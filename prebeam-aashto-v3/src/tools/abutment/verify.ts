import { analyze, DEFAULT_INPUT, isResult, activeK, pressureProfile } from "./engine/abutment";
const r = analyze(DEFAULT_INPUT);
if (!isResult(r)) { console.log(r.errors); process.exit(1); }
const f = (n: number, d = 2) => n.toFixed(d);
console.log("Ka", f(r.Ka, 4), "esperado", f(Math.tan((45 - 16) * Math.PI / 180) ** 2, 4), " Hp", r.Hp, " heq", f(r.heq), " Pa", f(r.Pa), " Rankine β=0 Coulomb δ=0 iguales:", f(activeK("coulomb", 32, 0, 0), 4));
for (const c of r.combos) {
  const integ = c.profile.reduce((s, p, i, a) => i ? s + (p.q + a[i - 1].q) / 2 * (p.x - a[i - 1].x) : s, 0);
  console.log(c.def.id.padEnd(4), "V", f(c.V), "H", f(c.H), "xbar", f(c.xbar), "e", f(c.e), "FSv", f(c.fsOvert), "slide", f(c.slideRatio), "qmax", f(c.qmax), "qmin", f(c.qmin), "qeq", f(c.qeq), "lim", f(c.qLimit), "| ∫q=V?", f(integ), "ok:", c.eOk, c.slideOk, c.bearingOk);
}
for (const s of [r.stem, r.heel, r.toe]) console.log(s.label, "Mu", f(s.Mu), "Vu", f(s.Vu), "AsReq", f(s.AsReq, 0), "s", s.s, "phiMn", f(s.phiMn), "phiVc", f(s.phiVc), "flex", s.flexOk, "shear", s.shearOk, "crack", s.crackOk, f(s.fss, 0), f(s.smax, 0), s.notes);
// Mu manual vástago: EH=0.5*Ka*γ*hs²
const Ka = r.Ka, hs = 5; const EH = .5 * Ka * 18 * hs * hs; const LS = Ka * 18 * r.heq * hs;
console.log("manual EH", f(EH), "LS", f(LS), " M(EH+LS) fact:", f(1.5 * EH * hs / 3 + 1.75 * LS * hs / 2), " +BR", f(1.75 * 10 * (7.6 - .8)));
console.log("estaciones", r.stemStations.map(s => f(s.Mu, 0)).join(" "));
// Equilibrio talón: M diag en x=0 == Mu calculado
console.log("heel M(0)", f(r.heelDiagram[0].M), "toe M(0)", f(r.toeDiagram[0].M), "vol", f(r.concreteVolume), "allOk", r.allOk, r.warnings);
// Sismo + talud + Coulomb
const r2 = analyze({ ...DEFAULT_INPUT, kh: 0.15, beta: 10, method: "coulomb", delta: 16, usePassive: true });
if (isResult(r2)) { console.log("Kae", f(r2.Kae, 3), "Ka", f(r2.Ka, 3), r2.combos.map(c => c.def.id + ":" + f(c.e) + "/" + f(c.slideRatio)).join(" "), r2.warnings); }
console.log("perfil triangular", pressureProfile(100, 1, 5).kind, pressureProfile(100, 4.5, 5).kind);
// robustez: entradas inválidas
console.log(analyze({ ...DEFAULT_INPUT, B: 1.5 }));
