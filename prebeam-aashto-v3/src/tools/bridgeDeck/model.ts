/// <reference types="vite/client" />
import source from "../../../local/model.json";

export type CellValue = string | number | boolean | null;
export type Values = Record<string, CellValue>;
export type Edits = Record<string, string | number>;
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
