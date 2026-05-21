/** Parse user price input like "3000", "3000TL", "₺1,250.50" into a number. */
export function parseTryPrice(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, '').replace(/[^\d.]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}
