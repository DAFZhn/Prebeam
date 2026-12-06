// Store UTC milliseconds in both databases. Renewals preserve unused time.
export function expiry(term, previous = null, now = Date.now()) {
  if (term === "keep") return previous;
  if (term === "unlimited") return null;
  if (!/^(?:[1-9]|1[0-2])$/.test(term)) throw Error("Selecciona una vigencia válida.");
  const date = new Date(Math.max(now, Number(previous) || 0));
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + Number(term));
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
  return date.getTime();
}
export function permitted(row, now = Date.now()) {
  return !!row?.active && (row.role === "admin" || row.valid_until == null || Number(row.valid_until) > now);
}
