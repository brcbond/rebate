// app.ts — DOM wiring; delegates pure logic to logic.ts
import type { Product } from './types';
import {
  filterProducts,
  computeTotals,
  escapeHtml,
  fmt,
  debounce,
  stableKey,
} from './logic';

const INITIAL_LIMIT = 80;
const MORE_STEP = 120;
const CUSTOM_PRODUCTS_KEY = 'rb_custom_products_v1';

// Runtime state
let products: Product[] = [];
let customProducts: Product[] = [];
let cases: Record<string, number> = {};
let filterState: { q: string; segment: string; size: string; minMRP: number | null; maxMRP: number | null } = {
  q: '', segment: '', size: '', minMRP: null, maxMRP: null,
};

// DOM elements (all wired, minimal business logic here)
const dom = {
  q: document.getElementById('q') as HTMLInputElement,
  seg: document.getElementById('seg') as HTMLSelectElement,
  sizeSel: document.getElementById('size') as HTMLSelectElement,
  mn: document.getElementById('mn') as HTMLInputElement,
  mx: document.getElementById('mx') as HTMLInputElement,
  list: document.getElementById('list') as HTMLElement,
  cnt: document.getElementById('cnt') as HTMLElement,
  more: document.getElementById('more') as HTMLButtonElement,
  tot: document.getElementById('tot') as HTMLElement,
  clr: document.getElementById('clr') as HTMLButtonElement,
  root: document.documentElement as HTMLElement,
  settingsBtn: document.getElementById('settings') as HTMLButtonElement,
  settingsModal: document.getElementById('settingsModal') as HTMLDialogElement,
  closeSettings: document.getElementById('closeSettings') as HTMLButtonElement,
  customSegment: document.getElementById('customSegment') as HTMLSelectElement,
  customName: document.getElementById('customName') as HTMLInputElement,
  customSize: document.getElementById('customSize') as HTMLSelectElement,
  customUnits: document.getElementById('customUnits') as HTMLInputElement,
  customMrp: document.getElementById('customMrp') as HTMLInputElement,
  customRebate: document.getElementById('customRebate') as HTMLInputElement,
  addProductForm: document.getElementById('addProductForm') as HTMLFormElement,
  customProductsList: document.getElementById('customProductsList') as HTMLElement,
  clearCases: document.getElementById('clearCases') as HTMLButtonElement,
  clearCustomProducts: document.getElementById('clearCustomProducts') as HTMLButtonElement,
  resetAll: document.getElementById('resetAll') as HTMLButtonElement,
};

// Load cases from localStorage
function loadCases() {
  try {
    const stored = localStorage.getItem('rb_cases_v2');
    if (stored) cases = JSON.parse(stored);
  } catch {
    cases = {};
  }
}

function saveCases() {
  try {
    localStorage.setItem('rb_cases_v2', JSON.stringify(cases));
  } catch {
    // quota exceeded
  }
}

// Custom products persistence
function loadCustomProducts() {
  try {
    const stored = localStorage.getItem(CUSTOM_PRODUCTS_KEY);
    if (stored) customProducts = JSON.parse(stored);
  } catch {
    customProducts = [];
  }
}

function saveCustomProducts() {
  try {
    localStorage.setItem(CUSTOM_PRODUCTS_KEY, JSON.stringify(customProducts));
  } catch {
    // quota exceeded
  }
}

function populateCustomSegmentOptions() {
  const builtInSegs = [...new Set(products.map(p => p.segment))];
  const customSegs = [...new Set(customProducts.map(p => p.segment))];
  const allSegs = [...new Set([...builtInSegs, ...customSegs])].sort();
  dom.customSegment.innerHTML = '<option value="">Select segment</option>' +
    allSegs.map(s => `<option>${escapeHtml(s)}</option>`).join('');
}

function populateCustomSizeOptions() {
  const builtInSizes = [...new Set(products.map(p => p.size))];
  const customSizes = [...new Set(customProducts.map(p => p.size))];
  const allSizes = [...new Set([...builtInSizes, ...customSizes])].sort();
  dom.customSize.innerHTML = '<option value="">Select size</option>' +
    allSizes.map(s => `<option>${escapeHtml(s)}</option>`).join('');
}

let editingProductKey: string | null = null;

function renderCustomProductsList() {
  if (customProducts.length === 0) {
    dom.customProductsList.innerHTML = '<p class="settings-hint">No custom products added yet</p>';
    return;
  }

  dom.customProductsList.innerHTML = customProducts.map(p => {
    const key = stableKey(p);
    const entered = cases[key] ?? 0;
    const isEditing = editingProductKey === key;
    if (isEditing) {
      return `
        <div class="custom-product-item editing">
          <div class="custom-product-info">
            <div class="product-form">
              <div class="form-row">
                <select class="edit-segment" required aria-label="Segment">${segmentOptions(p.segment)}</select>
                <input class="edit-name" type="text" value="${escapeHtml(p.name)}" required aria-label="Product name" maxlength="100">
              </div>
              <div class="form-row">
                <select class="edit-size" required aria-label="Size">${sizeOptions(p.size)}</select>
                <input class="edit-units" type="number" min="1" value="${p.unitsPerCase}" required aria-label="Units per case">
              </div>
              <div class="form-row">
                <input class="edit-mrp" type="number" min="0" step="0.01" value="${p.mrp}" required aria-label="MRP" inputmode="decimal">
                <input class="edit-rebate" type="number" min="0" step="0.01" value="${p.rebatePerCase}" required aria-label="Rebate per case" inputmode="decimal">
              </div>
              <div class="form-row">
                <button class="primary" data-action="save-edit" data-key="${key}">Save</button>
                <button class="g" data-action="cancel-edit">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }
    return `
      <div class="custom-product-item">
        <div class="custom-product-info">
          <div class="custom-product-name">${escapeHtml(p.name)}</div>
          <div class="custom-product-meta">
            ${escapeHtml(p.segment)} | ${escapeHtml(p.size)} | ${p.unitsPerCase} units/case | MRP Rs ${fmt(p.mrp)} | Rebate Rs ${fmt(p.rebatePerCase)}/case
            ${entered ? ` | ${fmt(entered)} cases entered` : ''}
          </div>
        </div>
        <div class="custom-product-actions">
          <button class="g" data-action="edit" data-key="${key}" aria-label="Edit ${escapeHtml(p.name)}">Edit</button>
          <button class="g danger" data-action="delete" data-key="${key}" aria-label="Delete ${escapeHtml(p.name)}">Delete</button>
        </div>
      </div>
    `;
  }).join('');
}

function segmentOptions(selected: string): string {
  const builtInSegs = [...new Set(products.map(p => p.segment))];
  const customSegs = [...new Set(customProducts.map(p => p.segment))];
  const allSegs = [...new Set([...builtInSegs, ...customSegs])].sort();
  return allSegs.map(s => `<option${s === selected ? ' selected' : ''}>${escapeHtml(s)}</option>`).join('');
}

function sizeOptions(selected: string): string {
  const builtInSizes = [...new Set(products.map(p => p.size))];
  const customSizes = [...new Set(customProducts.map(p => p.size))];
  const allSizes = [...new Set([...builtInSizes, ...customSizes])].sort();
  return allSizes.map(s => `<option${s === selected ? ' selected' : ''}>${escapeHtml(s)}</option>`).join('');
}

// Render the list from filtered products + case data
function renderList(filtered: Product[]) {
  const toRender = filtered.slice(0, INITIAL_LIMIT);
  const html = toRender
    .map(p => {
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
        </div>
      `;
    })
    .join('');

  dom.list.innerHTML = html || '<div class="none">No items match.</div>';
  dom.cnt.textContent = `${Math.min(INITIAL_LIMIT, filtered.length)} of ${filtered.length}`;
  dom.more.hidden = filtered.length <= INITIAL_LIMIT;
}

// Update footer totals from case data + product list
function updateTotals() {
  const totals = computeTotals(products, cases);
  if (totals.itemCount) {
    dom.tot.innerHTML = `${totals.itemCount} items | ${fmt(totals.totalCases)} cases | MRP value Rs ${fmt(totals.totalMRPValue)}<br>Total rebate <b>Rs ${fmt(totals.totalRebate)}</b>`;
  } else {
    dom.tot.textContent = 'Enter cases to total your rebate';
  }
}

// Public — call with updated filter state
function setFilterState(updates: Partial<typeof filterState>) {
  Object.assign(filterState, updates);
}

// Event delegation with debounce for search
const debouncedRender = debounce(render, 300);

function render() {
  const filtered = filterProducts(products, filterState);
  renderList(filtered);
  updateTotals();
}

// --- Event listeners ---
dom.q.addEventListener('input', () => {
  filterState.q = dom.q.value;
  dom.more.hidden = false; // reset show-more state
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
  dom.more.hidden = true; // hide during load
  setFilterState({ ...filterState }); // re-render stays same limit
  // extend limit in next render cycle
  dom.list.dataset.extended = 'true';
  setTimeout(() => {
    dom.list.removeAttribute('data-extended');
  }, 100);
};

dom.clr.onclick = () => {
  if (Object.keys(cases).length && !confirm('Clear all entered cases?')) return;
  cases = {};
  saveCases();
  setFilterState({ q: '', segment: '', size: '', minMRP: null, maxMRP: null });
  render();
};

dom.list.addEventListener('input', (e: Event) => {
  const target = e.target as HTMLInputElement;
  if (!target.classList.contains('q')) return;

  const key = target.dataset.key;
  if (!key) return;

  const v = parseFloat(target.value);
  if (v > 0) {
    cases[key] = v;
  } else {
    delete cases[key];
  }

  saveCases();
  render();
});

// Initialize segment & size filter options
function populateFilters() {
  const segs = [...new Set(products.map(p => p.segment))].sort();
  const customSegs = [...new Set(customProducts.map(p => p.segment))].sort();
  const allSegs = [...new Set([...segs, ...customSegs])];
  const sizes = [...new Set(products.map(p => p.size))].sort();
  const customSizes = [...new Set(customProducts.map(p => p.size))].sort();
  const allSizes = [...new Set([...sizes, ...customSizes])];

  dom.seg.innerHTML = '<option value="">All segments</option>' +
    allSegs.map(s => `<option>${escapeHtml(s)}</option>`).join('');

  dom.sizeSel.innerHTML = '<option value="">All sizes</option>' +
    allSizes.map(s => `<option>${escapeHtml(s)}</option>`).join('');
}

// Built-in dataset; `products` is the merged active list
let baseProducts: Product[] = [];

// Merge built-in + custom products into the active list
function rebuildProducts() {
  products = [...baseProducts, ...customProducts];
  populateFilters();
}

// Load data and initialize
async function init() {
  loadCases();
  loadCustomProducts();

  try {
    const res = await fetch('data.json');
    baseProducts = await res.json() as Product[];
  } catch (err) {
    console.error('Failed to load product data:', err);
    baseProducts = [];
  }

  rebuildProducts();
  renderCustomProductsList();
  render();
}

init();

// --- Settings UI ---
dom.settingsBtn.onclick = () => {
  renderCustomProductsList();
  dom.settingsModal.showModal();
};

dom.closeSettings.onclick = () => dom.settingsModal.close();

// Close when clicking the backdrop
dom.settingsModal.addEventListener('click', (e) => {
  if (e.target === dom.settingsModal) dom.settingsModal.close();
});

dom.addProductForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const segment = dom.customSegment.value.trim();
  const name = dom.customName.value.trim();
  const size = dom.customSize.value.trim();
  const unitsPerCase = Math.round(parseFloat(dom.customUnits.value));
  const mrp = parseFloat(dom.customMrp.value);
  const rebatePerCase = parseFloat(dom.customRebate.value);

  if (!segment || !name || !size) return;
  if (!Number.isFinite(unitsPerCase) || unitsPerCase < 1) return;
  if (!Number.isFinite(mrp) || mrp < 0) return;
  if (!Number.isFinite(rebatePerCase) || rebatePerCase < 0) return;

  const newProduct: Product = { segment, name, size, unitsPerCase, mrp, rebatePerCase };

  if (customProducts.some(p => stableKey(p) === stableKey(newProduct))) {
    alert('This product already exists.');
    return;
  }

  customProducts.push(newProduct);
  saveCustomProducts();
  rebuildProducts();
  renderCustomProductsList();
  render();

  dom.addProductForm.reset();
});

dom.customProductsList.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  const action = target.dataset.action;
  const key = target.dataset.key;
  if (!key && action !== 'save-edit') return;

  if (action === 'edit') {
    if (!key) return;
    editingProductKey = key;
    renderCustomProductsList();
    return;
  }

  if (action === 'cancel-edit') {
    editingProductKey = null;
    renderCustomProductsList();
    return;
  }

  if (action === 'save-edit') {
    if (!key) return;
    const row = target.closest('.editing') as HTMLElement | null;
    const segmentEl = row?.querySelector('.edit-segment') as HTMLSelectElement | null;
    const nameEl = row?.querySelector('.edit-name') as HTMLInputElement | null;
    const sizeEl = row?.querySelector('.edit-size') as HTMLSelectElement | null;
    const unitsEl = row?.querySelector('.edit-units') as HTMLInputElement | null;
    const mrpEl = row?.querySelector('.edit-mrp') as HTMLInputElement | null;
    const rebateEl = row?.querySelector('.edit-rebate') as HTMLInputElement | null;

    const segment = segmentEl?.value.trim() || '';
    const name = nameEl?.value.trim() || '';
    const size = sizeEl?.value.trim() || '';
    const unitsPerCase = Math.round(parseFloat(unitsEl?.value || '0'));
    const mrp = parseFloat(mrpEl?.value || '0');
    const rebatePerCase = parseFloat(rebateEl?.value || '0');

    if (!segment || !name || !size) return;
    if (!Number.isFinite(unitsPerCase) || unitsPerCase < 1) return;
    if (!Number.isFinite(mrp) || mrp < 0) return;
    if (!Number.isFinite(rebatePerCase) || rebatePerCase < 0) return;

    const updatedProduct: Product = { segment, name, size, unitsPerCase, mrp, rebatePerCase };

    const existingIndex = customProducts.findIndex(p => stableKey(p) === key);
    if (existingIndex < 0) return;
    if (stableKey(updatedProduct) !== key && customProducts.some(p => stableKey(p) === stableKey(updatedProduct))) {
      alert('This product already exists.');
      return;
    }

    customProducts[existingIndex] = updatedProduct;

    // Preserve entered case count if the product's key changed
    const newKey = stableKey(updatedProduct);
    if (newKey !== key && cases[key] !== undefined) {
      cases[newKey] = cases[key];
      delete cases[key];
      saveCases();
    }

    saveCustomProducts();
    editingProductKey = null;
    rebuildProducts();
    renderCustomProductsList();
    render();
    return;
  }

  if (action !== 'delete') return;
  if (!confirm('Delete this custom product?')) return;

  customProducts = customProducts.filter(p => stableKey(p) !== key);
  saveCustomProducts();
  rebuildProducts();
  renderCustomProductsList();
  render();
});

dom.clearCases.onclick = () => {
  if (!Object.keys(cases).length) return;
  if (!confirm('Clear all entered cases?')) return;
  cases = {};
  saveCases();
  renderCustomProductsList();
  render();
};

dom.clearCustomProducts.onclick = () => {
  if (!customProducts.length) return;
  if (!confirm('Remove all custom products? Built-in products are not affected.')) return;
  customProducts = [];
  saveCustomProducts();
  rebuildProducts();
  renderCustomProductsList();
  render();
};

dom.resetAll.onclick = () => {
  if (!confirm('Reset everything? This clears all cases and custom products.')) return;
  cases = {};
  customProducts = [];
  saveCases();
  saveCustomProducts();
  filterState = { q: '', segment: '', size: '', minMRP: null, maxMRP: null };
  dom.q.value = '';
  dom.mn.value = '';
  dom.mx.value = '';
  rebuildProducts();
  renderCustomProductsList();
  render();
};

// PWA registration
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js')
    .catch(() => {});
}

// Theme persistence from localStorage
const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'dark') {
  dom.root.setAttribute('data-theme', 'dark');
}