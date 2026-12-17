import katex from "katex";
import "katex/dist/katex.min.css";

const equations: Record<string,string[]> = {
  "γa,st = Da σD/(Gmin S) ≤ 3.0": ["\\gamma_{a,st}=\\frac{D_a\\sigma_D}{G_{min}S}\\le3.0"],
  "γ = Σ γst + 1.75 Σ γcy ; γa = Da σ/(Gmin S) ; γr = Dr (b/hri)² θ/(n + η) ; γs = Δ/hrt": [
    "\\gamma=\\sum\\gamma_{st}+1.75\\sum\\gamma_{cy}",
    "\\gamma_a=\\frac{D_a\\sigma}{G_{min} S}",
    "\\gamma_r=D_r\\left(\\frac{b}{h_{ri}}\\right)^2\\frac{\\theta}{n+\\eta}",
    "\\gamma_s=\\frac{\\Delta}{h_{rt}}"
  ],
  "λ = S √(3 Gmin/K) ; Da = máx(da1, da2 + da3 r) ; Dr = mín(0.5, (1.552 − 0.627 λ)/(2.233 + 0.156 λ + r))": [
    "\\lambda = S\\sqrt{3G_{min}/K}",
    "D_a=\\max(d_{a1},d_{a2}+d_{a3} r)",
    "D_r=\\min\\left(0.5,\\frac{1.552-0.627\\lambda}{2.233+0.156\\lambda+r}\\right)"
  ],
  "δ = nint εi hri + 2 εc hre": ["\\delta=n_{int}\\varepsilon_i h_{ri}+2\\varepsilon_c h_{re}"],
  "Ec = 3 Gmin (1 + 2κS²) ; Eeff = 1/(1/Ec + 1/K) ; ε = f σ/Eeff": ["E_c=3G_{min}(1+2\\kappa S^2)", "E_{eff}=\\left(1/E_c+1/K\\right)^{-1}","\\varepsilon=f\\sigma/E_{eff}"],
  "S = L·W / [2·hmax·(L + W)]": [String.raw`S=\frac{LW}{2h_{\max}(L+W)}`],
  "Gmin = G(1 − tol) · Gmax = G(1 + tol)": ["G_{min}=G(1-tol)", "G_{max}=G(1+tol)"],
  "hrt = n·hri + 2·hre · H = hrt + (n+1)·hs": ["h_{rt}=nh_{ri}+2h_{re}", "H=h_{rt}+(n+1)h_s"],
  "σs = (PDC + PDW + PLL)/A · σL = PLL/A": [String.raw`\sigma_s=\frac{P_{DC}+P_{DW}+P_{LL}}{A}`,String.raw`\sigma_L=\frac{P_{LL}}{A}`],
  "θ = |θpermanente| + θtolerancia + pendiente adversa + |θviva|": [
    String.raw`\theta_{st}=|\theta_{perm}|+\theta_{tol}+i`,
    String.raw`\theta=\theta_{st}+|\theta_{LL}|`
  ],
  "γa,st = 1.4 σD/(Gmin S) ≤ 3.0": [String.raw`\gamma_{a,st}=\frac{1.4\,\sigma_D}{G_{min} S}\leq 3.0`],
  "HL = k ΔL + Hbr ; HW = k |ΔW| ; Hs = máx(√(HL² + HW²), Hs externa)": [
    "H_L=k\\Delta_L+H_{br}", "H_W=k|\\Delta_W|", "H_s=\\max\\left(\\sqrt{H_L^2+H_W^2},H_{s,ext}\\right)"],
  "N = máx(0, Pmin − P↑) ; FR = μ N":["N=\\max(0,P_{min}-P_{\\uparrow})","F_R=\\mu N"],
  "Ab = π d² / 4 ; Rn = 0.48 Ab Fub ; Rgrupo = n φ kg Rn":["A_b=\\pi d^2/4","R_n=0.48 A_b F_{ub}","R_{grupo}=n\\phi k_g R_n"],
  "Hu ≤ Rgrupo":["H_u\\le R_{grupo}"],
  "Δs = √((ΔL + Δbr)² + ΔW²)":["\\Delta_s=\\sqrt{(\\Delta_L+\\Delta_{br})^2+\\Delta_W^2}"],
  "EB = 6 Gmax S² ; εa = (σD + 1.75 σL)/EB ; R = (θst + 1.75 θcy) S/(3 n εa)": [
    String.raw`E_B=6G_{max}S^2`,String.raw`\varepsilon_a=\frac{\sigma_D+1.75\sigma_L}{E_B}`,String.raw`R=\frac{(\theta_{st}+1.75\theta_{cy})S}{3n\varepsilon_a}`],
  "hs ≥ k·3·hri·σs/Fy ; hs ≥ k·2·hri·σL/ΔFTH ; hs ≥ 0.0625":[String.raw`h_s\ge k\frac{3h_{ri}\sigma_s}{F_y}`,String.raw`h_s\ge k\frac{2h_{ri}\sigma_L}{\Delta F_{TH}}`,String.raw`h_s\ge0.0625\,\text{in}`],
  "hrt ≥ 2·Δs": [String.raw`h_{rt}\geq 2\Delta_s`],
};
export default function Equation({source}:{source:string}){
 const lines=equations[source];
 if(!lines)return <>{source.split(/\s*;\s*|\s+·\s+(?=[^·=]{1,14} =)/).map((line,i)=><div key={i}>{line}</div>)}</>;
 return <div className="space-y-1 overflow-x-auto">{lines.map(tex=><div key={tex} dangerouslySetInnerHTML={{__html:katex.renderToString(tex,{throwOnError:true})}}/>)}</div>;
}
