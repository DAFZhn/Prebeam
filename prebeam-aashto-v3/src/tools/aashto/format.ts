export function f2(n: number, d = 2): string {
  if (!isFinite(n)) return "∞";
  const s = n.toFixed(d);
  return /^-0(\.0+)?$/.test(s) ? s.slice(1) : s;
}
export const kindName = (k: "int" | "ext") => (k === "int" ? "interior" : "exterior");
