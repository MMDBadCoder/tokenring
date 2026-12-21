export type Slice = { name: string; value: number; url?: string };
export function usageShares(items: Slice[], total: number) {
  if (!total) return [];
  const sorted = items.filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
  const shown = sorted.slice(0, 6);
  const other = total - shown.reduce((n, x) => n + x.value, 0);
  if (other > 0) shown.push({ name: 'Other / unassigned', value: other });
  return shown.map(item => ({ ...item, percent: item.value * 100 / total }));
}
