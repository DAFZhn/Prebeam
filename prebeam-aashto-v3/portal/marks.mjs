import { readFileSync } from "node:fs";
export const brandMark = readFileSync(new URL("./prebeam.svg", import.meta.url), "utf8");
const drawings = {
  "bridge-abutment": '<path d="M9 38h44v6H9zm9 0 4-28h6v28"/><path class="load" d="M28 16h26m-23 8h20m-18 7h15"/>',
  "aashto-elastomeric-bearing": '<path d="M5 10h54v6H5zM5 37h54v5H5z"/><path class="load" d="M13 19h38v15H13zM13 24h38m-38 5h38"/>',
  "shear-simple": '<path d="M8 34h48M12 37l-5 7h10zM52 37l-5 7h10z"/><path class="load" d="M22 9v17m-4-4 4 4 4-4m13-13v17m-4-4 4 4 4-4"/>',
  "continuous-beam": '<path d="M5 32h54M9 36l-4 6h8zm23 0-4 6h8zm23 0-4 6h8z"/><path class="load" d="M8 23q12 16 24-5 12 21 24 5"/>',
  "aashto-bridge-girder": '<path d="M5 34h54M12 35l2 8h6l2-8m19 0 2 8h6l2-8"/><path class="load" d="M10 22V12h26v14H10zm26-6h9l7 8v2H36"/><circle cx="18" cy="27" r="3"/><circle cx="45" cy="27" r="3"/>',
  "bridge-deck": '<path d="m5 30 30-13 24 8-31 14zM5 30v5l23 9 31-14v-5M28 39v5"/><path class="load" d="M8 28v-9l27-12v10M10 24l23-10m-12 5v4m11-9v4"/>'
};
export function toolMark(id) {return '<svg viewBox="0 0 64 50" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">'+drawings[id]+'</svg>';}
export const bridgeDrawing='<svg class="bridge-drawing" viewBox="0 0 360 150" fill="none" aria-hidden="true"><g transform="rotate(-8 180 85)" stroke="#191c16"><path d="M5 85h350" stroke-width="10"/><path d="M7 85h346" stroke="#fff" stroke-dasharray="14 9"/><path d="M30 90v28m-10-7 10 7 10-7m68-21v28m-10-7 10 7 10-7m68-21v28m-10-7 10 7 10-7m68-21v28m-10-7 10 7 10-7M25 66l37-28m36 28 37-28m36 28 37-28m36 28 37-28" stroke-width="2.7"/></g></svg>';
