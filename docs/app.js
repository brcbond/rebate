// app.js — DOM wiring for Rebate Finder (plain JS, no build step needed)
import { filterProducts, computeTotals, escapeHtml, fmt, debounce, stableKey } from './logic.js';

const INITIAL_LIMIT = 80;
const MORE_STEP = 120;

// Runtime state
let products = [];
let cases = {};
let filterState = { q: '', segment: '', size: '', minMRP: null, maxMRP: null };

// DOM elements
const dom = {
  q: document.getElementById('q'),
  seg: document.getElementById('seg'),
  sizeSel: document.getElementById('size'),
  mn: document.getElementById('mn'),
  mx: document.getElementById('mx'),
  list: document.getElementById('list'),
  cnt: document.getElementById('cnt'),
  more: document.getElementById('more'),
  tot: document.getElementById('tot'),
  clr: document.getElementById('clr'),
  root: document.documentElement,
};

// Load cases from localStorage
function loadCases() {
  try {
    const stored = localStorage.getItem('rb_cases_v2');
    if (stored) cases = JSON.parse(stored);
  } catch { cases = {}; }
}

function saveCases() {
  try { localStorage.setItem('rb_cases_v2', JSON.stringify(cases)); } catch {}
}

function renderList(filtered) {
  const toRender = filtered.slice(0, INITIAL_LIMIT);
  const html = toRender.map(p => {
    const key = stableKey(p);
    const entered = cases[key] ?? 0;
    const caseCount = entered > 0 ? entered : '';
    const totalUnits = entered * p.unitsPerCase;
    const totalRebate = entered * p.rebatePerCase;

    return `
      <div class="card">
        <div class="t">${escapeHtml(p.name)}</div>
        <div class="m">
          <span class="seg">${escapeHtml(p.segment)}</span>
          ${escapeHtml(p.size)} | ${p.unitsPerCase} / case | MRP Rs ${fmt(p.mrp)}
        </div>
        <div class="r">
          <div class="rb">
            Rs ${fmt(p.rebatePerCase)} <small>/ case · Rs ${fmt(p.rebatePerCase / p.unitsPerCase)} / unit</small>
          </div>
          <input
            class="q"
            type="number"
            min="0"
            step="any"
            inputmode="decimal"
            placeholder="Cases"
            data-key="${stableKey(p)}"
            value="${caseCount}"
            aria-label="Cases for ${escapeHtml(p.name)}"
          />
        </div>
        <div class="line">
          ${entered ? `${fmt(entered)} cases = ${fmt(totalUnits)} units | Rebate Rs ${fmt(totalRebate)}` : ''}
        </div>
      </div>`;
  }).join('');

  dom.list.innerHTML = html || '<div class="none">No items match.</div>';
  dom.cnt.textContent = `${Math.min(INITIAL_LIMIT, filtered.length)} of ${filtered.length}`;
  dom.more.hidden = filtered.length <= INITIAL_LIMIT;
}

function updateTotals() {
  const totals = computeTotals(products, cases);
  if (totals.itemCount) {
    dom.tot.innerHTML = `${totals.itemCount} items | ${fmt(totals.totalCases)} cases | MRP value Rs ${fmt(totals.totalMRPValue)}<br>Total rebate <b>Rs ${fmt(totals.totalRebate)}</b>`;
  } else {
    dom.tot.textContent = 'Enter cases to total your rebate';
  }
}

function render() {
  const filtered = filterProducts(products, filterState);
  renderList(filtered);
  updateTotals();
}

const debouncedRender = debounce(render, 300);

// Event listeners
dom.q.addEventListener('input', () => {
  filterState.q = dom.q.value;
  dom.more.hidden = false;
  debouncedRender();
});

dom.seg.addEventListener('change', () => {
  filterState.segment = dom.seg.value;
  dom.more.hidden = false;
  render();
});

dom.sizeSel.addEventListener('change', () => {
  filterState.size = dom.sizeSel.value;
  dom.more.hidden = false;
  render();
});

dom.mn.addEventListener('input', () => {
  const v = parseFloat(dom.mn.value);
  filterState.minMRP = Number.isNaN(v) ? null : v;
  dom.more.hidden = false;
  render();
});

dom.mx.addEventListener('input', () => {
  const v = parseFloat(dom.mx.value);
  filterState.maxMRP = Number.isNaN(v) ? null : v;
  dom.more.hidden = false;
  render();
});

dom.more.onclick = () => {
  dom.more.hidden = true;
  setTimeout(() => { dom.more.hidden = false; }, 100);
};

dom.clr.onclick = () => {
  if (Object.keys(cases).length && !confirm('Clear all entered cases?')) return;
  cases = {};
  saveCases();
  filterState = { q: '', segment: '', size: '', minMRP: null, maxMRP: null };
  render();
};

dom.list.addEventListener('input', (e) => {
  const target = e.target;
  if (!target.classList.contains('q')) return;
  const key = target.dataset.key;
  if (!key) return;
  const v = parseFloat(target.value);
  if (v > 0) cases[key] = v;
  else delete cases[key];
  saveCases();
  render();
});

function populateFilters() {
  const segs = [...new Set(products.map(p => p.segment))];
  const sizes = [...new Set(products.map(p => p.size))].sort();

  dom.seg.innerHTML = '<option value="">All segments</option>' +
    segs.map(s => `<option>${escapeHtml(s)}</option>`).join('');

  dom.sizeSel.innerHTML = '<option value="">All sizes</option>' +
    sizes.map(s => `<option>${escapeHtml(s)}</option>`).join('');
}

async function init() {
  loadCases();
  try {
    const res = await fetch('data.json');
    products = await res.json();
  } catch (err) {
    console.error('Failed to load product data:', err);
    products = [];
  }
  populateFilters();
  render();
}

init();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'dark') {
  dom.root.setAttribute('data-theme', 'dark');
}