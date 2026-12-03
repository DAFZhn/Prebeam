/// <reference types="vite/client" />
import source from "../../../local/model.json";

export type CellValue = string | number | boolean | null;
export type Values = Record<string, CellValue>;
export type Edits = Record<string, string | number>;
export interface DeckResult { values: Values; errors: string[]; workbook: string }
export const sheets = source;
export type Sheet = (typeof sheets)[number];
export const keyOf = (sheet: number, address: string) => sheet + ":" + address;

const original: Values = Object.fromEntries(
  sheets.flatMap((sheet) => sheet.cells.map((cell) => [keyOf(sheet.id, cell.a), cell.v])),
);

export function readCell(sheet: number, address: string, values: Values): CellValue {
  const key = keyOf(sheet, address);
  return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : original[key] ?? null;
}

export async function calculateDeck(edits: Edits): Promise<DeckResult> {
  
  if (!import.meta.env.DEV) throw new Error("Para calcular con Excel, inicia PreBeam con npm run dev.");
  const response = await fetch("/api/bridge-deck", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-PreBeam-Local": "1" },
    body: JSON.stringify(edits),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "No se pudo calcular el caso.");
  return result;
}

export function downloadWorkbook(workbook: string) {
  const bytes = Uint8Array.from(atob(workbook), (char) => char.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.ms-excel.sheet.macroEnabled.12" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "PreBeam-Losa-Barrera-Diafragma-Baranda.xlsm";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}