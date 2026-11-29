# Rebate Finder — Refactored PWA

A refactored Progressive Web App for searching alcohol rebates per case and totaling an order's rebate.

## Features
- Product search by brand/name with multi-filter (segment, size, MRP range)
- Case quantity entry with live rebate calculation
- Offline-capable PWA (service worker caching + manifest)
- Dark mode toggle (persisted to localStorage)
- Keyboard accessibility (focus-visible outlines)
- Reduced motion support via `prefers-reduced-motion` media query

## Project Structure
```
src/
├── app.ts           # Application logic — filtering, rendering, persistence
├── logic.ts         # Pure logic functions (testable without DOM)
├── logic.mjs        # JavaScript implementation of logic (testable directly)
├── types.ts         # TypeScript type definitions
├── data.json        # Product dataset (~983 SKUs)
├── index.html       # Entry HTML shell
├── styles.css      # Styling — light/dark themes, responsive layout
└── sw.js            # PWA service worker — cache-first strategy
```

## Testing
Tests run natively with Node.js (no dependencies required):

```bash
node --test src/logic.test.mjs
```

Output: 18 tests across 8 suites — all passing.

## Tooling (when npm works)
```bash
npm install --no-audit --no-fund --ignore-scripts
npm run test    # vitest (if installed)
npm run build   # vite build → dist/
```

**Note:** This environment has npm symlink permission restrictions preventing `node_modules/.bin` creation. Use `node --test` for tests and `npx vite build` for builds.
