// logic.mjs — pure, dependency-free business logic
// Plain JS for direct Node.js execution (no TS transpilation needed)

export function filterProducts(products, state) {
  return products.filter((p) => {
    if (state.segment && p.segment !== state.segment) return false;
    if (state.size && p.size !== state.size) return false;
    if (state.minMRP !== null && p.mrp < state.minMRP) return false;
    if (state.maxMRP !== null && p.mrp > state.maxMRP) return false;
    if (!isMatch(p, state.q)) return false;
    return true;
  });
}

export function computeTotals(products, cases) {
  let itemCount = 0;
  let totalCases = 0;
  let totalMRPValue = 0;
  let totalRebate = 0;

  for (const key in cases) {
    const p = products.find((item) => stableKey(item) === key);
    if (!p) continue;

    const entered = cases[key];
    itemCount++;
    totalCases += entered;
    totalMRPValue += entered * p.unitsPerCase * p.mrp;
    totalRebate += entered * p.rebatePerCase;
  }

  return { itemCount, totalCases, totalMRPValue, totalRebate };
}

export function escapeHtml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function fmt(n) {
  return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function isMatch(p, search) {
  if (!search) return true;
  return p.name.toLowerCase().includes(search);
}

export function debounce(fn, delay = 300) {
  let timeout = null;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), delay);
  };
}

export function stableKey(p) {
  return `${p.segment}|${p.name}|${p.size}|${p.unitsPerCase}|${p.mrp}|${p.rebatePerCase}`;
}