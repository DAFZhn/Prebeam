import type { BearingResult } from "./engine";
import { fracIn } from "./engine";

/** Esquema a escala: sección longitudinal con capas y placas, y planta con anclajes */
export default function BearingSchematic({ res }: { res: BearingResult }) {
  const { inp, geom } = res;
  const k = Math.min(210 / Math.max(inp.L, 1), 175 / Math.max(geom.H, 1), 26);
  const w = inp.L * k;
  const x0 = 70, yBase = 235;
  const layers: { y: number; h: number; kind: "el" | "st"; cover?: boolean }[] = [];
  let y = yBase;
  const push = (h: number, kind: "el" | "st", cover?: boolean) => {
    const hp = Math.max(kind === "st" ? 1.6 : 3, h * k);
    y -= hp;
    layers.push({ y, h: hp, kind, cover });
  };
  push(inp.hre, "el", true);
  for (let i = 0; i < inp.nInt; i++) { push(inp.hs, "st"); push(inp.hri, "el"); }
  push(inp.hs, "st");
  push(inp.hre, "el", true);
  const yTop = y;

  /* planta */
  const kp = Math.min(150 / Math.max(inp.W, 1), 120 / Math.max(inp.L, 1), 14);
  const px = 78, py = 32, pw = inp.L * kp, ph = inp.W * kp;
  const bolts = res.anchor.required && inp.anchorQty > 0;
  const nb = Math.max(1, Math.round(inp.anchorQty));

  return (
    <figure aria-label="Esquema del apoyo elastomérico" className="grid gap-3" style={{gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,220px),1fr))"}}>
    <div><svg viewBox={`0 ${yTop-50} 328 ${yBase+83-yTop+50}`} className="h-auto w-full" role="img" aria-label="Sección longitudinal del apoyo">
      <defs>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#d9d6cb" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="#9c988b" strokeWidth="1" />
        </pattern>
      </defs>
      {/* viga y cabezal */}
      <rect x={x0 - 30} y={yTop - 26} width={w + 60} height="22" fill="url(#hatch)" stroke="#121412" strokeWidth="1" />
      <rect x={x0 - 30} y={yTop - 4} width={w + 60} height="4" fill="#121412" />
      <rect x={x0 - 30} y={yBase} width={w + 60} height="20" fill="url(#hatch)" stroke="#121412" strokeWidth="1" />
      <text x={x0 - 28} y={yTop - 31} fontSize="9" fill="#555" fontFamily="IBM Plex Mono">Viga (ala inferior)</text>
      <text x={x0 - 28} y={yBase + 33} fontSize="9" fill="#555" fontFamily="IBM Plex Mono">Cabezal / estribo</text>
      {/* capas */}
      {layers.map((l, i) => (
        <rect key={i} x={x0} y={l.y} width={w} height={l.h} fill={l.kind === "st" ? "#5b6670" : l.cover ? "#2b3a2d" : "#1d1f1d"} stroke="#c8f03c" strokeWidth={l.kind === "st" ? 0 : 0.4} />
      ))}
      {layers.filter((l) => l.kind === "st").map((l, i) => (
        <rect key={`s${i}`} x={x0 - 2} y={l.y} width={w + 4} height={l.h} fill="#9aa6b0" />
      ))}
      {/* cotas */}
      <g stroke="#121412" strokeWidth="0.8" fill="none">
        <line x1={x0} y1={yBase + 52} x2={x0 + w} y2={yBase + 52} />
        <line x1={x0} y1={yBase + 47} x2={x0} y2={yBase + 57} />
        <line x1={x0 + w} y1={yBase + 47} x2={x0 + w} y2={yBase + 57} />
        <line x1={x0 - 38} y1={yTop} x2={x0 - 38} y2={yBase} />
        <line x1={x0 - 43} y1={yTop} x2={x0 - 33} y2={yTop} />
        <line x1={x0 - 43} y1={yBase} x2={x0 - 33} y2={yBase} />
      </g>
      <text x={x0 + w / 2} y={yBase + 65} textAnchor="middle" fontSize="11" fontFamily="IBM Plex Mono" fontWeight="600">L = {fracIn(inp.L)} in</text>
      <text x={x0 - 44} y={(yTop + yBase) / 2} textAnchor="middle" fontSize="11" fontFamily="IBM Plex Mono" fontWeight="600" transform={`rotate(-90 ${x0 - 44} ${(yTop + yBase) / 2})`}>H = {fracIn(geom.H)} in</text>
    </svg>
      <p className="px-2 text-xs leading-relaxed">2 cubiertas de {fracIn(inp.hre)}″ · {inp.nInt} capas internas de {fracIn(inp.hri)}″ · {geom.nShims} placas de {inp.hs.toFixed(4)}″</p>
    </div>
    <svg viewBox="0 0 230 225" className="w-full self-center" role="img" aria-label="Planta con cotas de ancho y longitud">
      {/* planta */}
      <text x={px} y={py - 14} fontSize="9" fill="#555" fontFamily="IBM Plex Mono">PLANTA · eje de la viga →</text>
      <rect x={px} y={py} width={pw} height={ph} fill="#1d1f1d" stroke="#c8f03c" strokeWidth="1" />
      {bolts && Array.from({ length: nb }).map((_, i) => (
        <circle key={i} cx={px + pw / 2} cy={py + ph * ((i + 1) / (nb + 1))} r={Math.max(2.5, inp.anchorDia * kp * 0.5)} fill="#c8f03c" stroke="#121412" strokeWidth="0.8" />
      ))}
      <line x1={px - 8} y1={py} x2={px - 8} y2={py + ph} stroke="#121412" strokeWidth="0.8" />
      <text x={px - 12} y={py + ph / 2} textAnchor="end" fontSize="10" fontFamily="IBM Plex Mono" fontWeight="600">W = {fracIn(inp.W)}</text>
      <line x1={px} y1={py + ph + 8} x2={px + pw} y2={py + ph + 8} stroke="#121412" strokeWidth="0.8" />
      <text x={px + pw / 2} y={py + ph + 21} textAnchor="middle" fontSize="10" fontFamily="IBM Plex Mono" fontWeight="600">L = {fracIn(inp.L)}</text>
      {bolts && <text x={px + pw / 2} y={py + ph + 34} textAnchor="middle" fontSize="9" fontFamily="IBM Plex Mono" fill="#555">{nb} anclajes Ø{fracIn(inp.anchorDia)}</text>}
    </svg>
    </figure>
  );
}
