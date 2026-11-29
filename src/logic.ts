// logic.ts — pure, testable business logic (no DOM)
import type { Product } from './types';

export interface FilterState {
  q: string;
  segment: string;
  size: string;
  minMRP: number | null;
  maxMRP: number | null;
}

export interface Totals {
  itemCount: number;
  totalCases: number;
  totalMRPValue: number;
  totalRebate: number;
}

export function productKey(p: Product): string {
  return `${p.segment}|${p.name}|${p.size}|${p.unitsPerCase}|${p.mrp}|${p.rebatePerCase}`;
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function fmt(n: number): string {
  return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function isMatch(p: Product, search: string): boolean {
  if (!search) return true;
  return p.name.toLowerCase().includes(search);
}

export function filterProducts(
  products: Product[],
  state: FilterState
): Product[] {
  return products.filter(p => {
    if (state.segment && p.segment !== state.segment) return false;
    if (state.size && p.size !== state.size) return false;
    if (state.minMRP !== null && p.mrp < state.minMRP) return false;
    if (state.maxMRP !== null && p.mrp > state.maxMRP) return false;
    if (!isMatch(p, state.q)) return false;
    return true;
  });
}

export function computeTotals(
  products: Product[],
  cases: Record<string, number>
): Totals {
  let itemCount = 0;
  let totalCases = 0;
  let totalMRPValue = 0;
  let totalRebate = 0;

  for (const key in cases) {
    const p = products.find(productKey) as Product | undefined;
    if (!p) continue;

    const entered = cases[key];
    itemCount++;
    totalCases += entered;
    totalMRPValue += entered * p.unitsPerCase * p.mrp;
    totalRebate += entered * p.rebatePerCase;
  }

  return { itemCount, totalCases, totalMRPValue, totalRebate };
}

export function debounce<F extends (...args: any[]) => void>(
  fn: F,
  delay = 300
): (...args: Parameters<F>) => void {
  let timeout: ReturnType<typeof setTimeout>;
  return (...args: Parameters<F>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), delay);
  };
}

export function stableKey(p: Product): string {
  return productKey(p);
}