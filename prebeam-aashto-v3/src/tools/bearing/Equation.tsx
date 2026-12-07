import katex from "katex";
import "katex/dist/katex.min.css";

const equations: Record<string,string[]> = {
  "S = L·W / [2·hmax·(L + W)]": [String.raw`S=\frac{LW}{2h_{\max}(L+W)}`],
  "Gmin = G(1 − tol) · Gmax = G(1 + tol)": ["G_{min}=G(1-tol)", "G_{max}=G(1+tol)"],
  "hrt = n·hri + 2·hre · H = hrt + (n+1)·hs": ["h_{rt}=nh_{ri}+2h_{re}", "H=h_{rt}+(n+1)h_s"],
  "σs = (PDC + PDW + PLL)/A · σL = PLL/A": [String.raw`\sigma_s=\frac{P_{DC}+P_{DW}+P_{LL}}{A}`,String.raw`\sigma_L=\frac{P_{LL}}{A}`],
  "hrt ≥ 2·Δs": [String.raw`h_{rt}\geq 2\Delta_s`],
};
export default function Equation({source}:{source:string}){
 const lines=equations[source];
 if(!lines)return <>{source.split(/\s*;\s*|\s+·\s+(?=[^·=]{1,14} =)/).map((line,i)=><div key={i}>{line}</div>)}</>;
 return <div className="space-y-1 overflow-x-auto">{lines.map(tex=><div key={tex} dangerouslySetInnerHTML={{__html:katex.renderToString(tex,{throwOnError:true})}}/>)}</div>;
}
