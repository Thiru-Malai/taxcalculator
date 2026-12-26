<h1>
  <img src="./public/favicon.svg" alt="TaxPine logo" width="36" height="36" align="absmiddle" />
  &nbsp;TaxPine
</h1>

TaxPine is a payroll and income tax calculator website for salaried employees in Tamil Nadu. It models an April to March financial year, compares New vs. Old tax regimes side by side, reconciles payslip TDS against remaining months, calculates STIP variable pay, and compares earned leave encashment options.

Everything runs locally in your browser with `localStorage` persistence and JSON export and import. There is no backend, account system, or external analytics.

<p align="center">
  <a href="https://thiru-malai.github.io/taxcalculator/" style="text-decoration:none;"><img src="./public/visit-taxpine.svg" alt="Visit TaxPine" height="40" /></a>
</p>

<p align="center" style="display:flex;justify-content:center;align-items:center;gap:8px;">
  <a href="https://github.com/Thiru-Malai/taxcalculator/actions/workflows/deploy.yml" style="text-decoration:none;"><img src="https://github.com/Thiru-Malai/taxcalculator/actions/workflows/deploy.yml/badge.svg" alt="Deploy to GitHub Pages" /></a> <img src="https://img.shields.io/badge/Privacy-100%25%20Local-2e7d32" alt="100% Local" /> <a href="./LICENSE" style="text-decoration:none;"><img src="https://img.shields.io/badge/License-MIT-blue" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="https://buymeacoffee.com/thirumalaikg" style="text-decoration:none;"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="44" /></a>
</p>

<p align="center">
  <img src="./public/cover-images/dark-theme.png" alt="TaxPine dashboard (dark theme)" width="100%" />
</p>

<p align="center">
  <img src="./public/cover-images/light-theme.png" alt="TaxPine dashboard (light theme)" width="100%" />
</p>

## Features

| Area | What it covers |
| --- | --- |
| **Income tax (FY 2025-26 & 2026-27)** | Slab calculation for New and Old regimes, standard deduction, Section 87A rebate, marginal relief (New regime), surcharge, and 4% health and education cess. |
| **Tamil Nadu Professional Tax** | Half-yearly H1 (Apr to Sep) and H2 (Oct to Mar) calculation using Greater Chennai Corporation slabs (₹2,500 annual cap). Editable deduction months and custom slabs. Deductible under Section 16(iii) in Old regime only. |
| **Monthly salary & revisions** | Tracks Basic, HRA, Special allowance, Core allowance, Conveyance allowance, DA, and Other fixed pay. Supports Employee PF modes, chained mid-year hikes (percentage scaling or manual overrides), and per-month LOP or component edits. |
| **TDS reconciliation** | Enter actual TDS and supplementary tax for credited months. Those months stay locked while the engine spreads remaining annual tax across blank future months. |
| **Extras & deductions** | Bonuses, active or retirement leave encashment (Section 10(10AA)), misc benefits (taxable, exempt, or partial), HRA exemption, and Chapter VI-A caps (80C, 80CCD(1B), 24(b), employer NPS). |
| **STIP calculator** | Forward calculation (standard multiplicative and weighted company + individual formulas, target bonus % helper, proration, gross override) and reverse calculation to recover factors from past payouts. Optional annual payout link into payroll. |
| **Leave planner** | Read-only what-if comparing encashing earned leave now against next year after an April hike, optional 1-year investment return, and India CPI inflation adjustment. |
| **Views & charts** | Dashboard, Tax info tracker, Tax breakdown, Apr-Mar payroll table, and Rupee split donut chart. Includes dark and light themes. |

> [!NOTE]
> The CPI inflation preset in `src/engine/leaveComparison.ts` uses a static MoSPI provisional November 2026 figure (`6.17%` combined, `5.46%` urban). You can override it in the UI or update the constant when newer data publishes.

> [!IMPORTANT]
> This tool covers salaried Tamil Nadu payroll only. Non-salary income (capital gains, fixed deposits, rental income) and other states' Professional Tax slabs are out of scope.

## Tax Rules Summary

Rules live in `src/engine/taxRules.ts` and `src/engine/stateTaxRules/tamilNadu.ts`:

| Rule | New Regime | Old Regime |
| --- | --- | --- |
| Standard deduction | ₹75,000 | ₹50,000 |
| Section 87A rebate limit | ₹12,00,000 (max ₹60,000, with marginal relief) | ₹5,00,000 (max ₹12,500) |
| Employer NPS cap | 14% of Basic + DA | 10% of Basic + DA |
| Surcharge bands | 10% / 15% / 25% above ₹50L / ₹1Cr / ₹2Cr | 10% / 15% / 25% / 37% above ₹50L / ₹1Cr / ₹2Cr / ₹5Cr |
| Cess | 4% | 4% |

Tamil Nadu Professional Tax defaults:

| Half-yearly gross | Tax per half-year |
| --- | --- |
| Up to ₹21,000 | ₹0 |
| ₹21,001 to ₹30,000 | ₹180 |
| ₹30,001 to ₹45,000 | ₹425 |
| ₹45,001 to ₹60,000 | ₹930 |
| ₹60,001 to ₹75,000 | ₹1,025 |
| ₹75,001 and above | ₹1,250 |

## Getting Started

Requirements: Node.js 20+ and npm.

```bash
git clone https://github.com/Thiru-Malai/taxcalculator.git
cd taxcalculator
npm ci
npm run dev
```

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite dev server |
| `npm run build` | Run `tsc -b` and build production bundle to `dist/` |
| `npm run preview` | Serve the `dist/` build locally |
| `npm test` | Run Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |

## Project Structure

```text
src/
├── App.tsx                       # App shell, navigation, theme, and state persistence
├── main.tsx                      # Entry point and self-hosted Inter font imports
├── components/
│   ├── Charts.tsx                # Monthly cashflow, bar report, deduction caps, rupee split
│   ├── Header.tsx                # FY switcher, Example loader, Export/Import, Reset with undo
│   ├── LeavePlannerView.tsx      # Now vs. next-year leave encashment comparison
│   ├── NumberField.tsx           # Numeric inputs and Local only badge
│   ├── SalaryInputPanel.tsx      # Salary structure, revisions, PF, PT, extras, deductions
│   ├── StipView.tsx              # Forward and reverse STIP calculator
│   ├── SummaryBanner.tsx         # Regime headline comparison
│   └── TaxBreakdownView.tsx      # Detailed slab, rebate, surcharge, and cess breakdown
├── engine/
│   ├── defaults.ts               # Empty and example profiles
│   ├── incomeTax.ts              # Slab, rebate, marginal relief, surcharge, cess math
│   ├── leaveComparison.ts        # Exact marginal tax & inflation-adjusted leave math
│   ├── leaveEncashment.ts        # Active and Section 10(10AA) encashment math
│   ├── monthlyPayroll.ts         # Apr-Mar schedule, chained hikes, TDS reconciliation
│   ├── stip.ts                   # Forward and reverse STIP formulas
│   ├── storage.ts                # localStorage read/write and JSON import/export
│   ├── taxRules.ts               # FY 2025-26 and FY 2026-27 rules and statutory caps
│   ├── types.ts                  # Shared TypeScript types
│   ├── stateTaxRules/
│   │   └── tamilNadu.ts          # Greater Chennai Corporation PT slabs
│   └── __tests__/
│       └── engine.test.ts        # 26 Vitest unit tests
└── utils/
    └── format.ts                 # INR formatting helpers
```

## Privacy & Data Storage

- Profile data saves under `localStorage` key `india-tax-calc-tn-v1`.
- Theme preference saves under `tax-calc-theme`.
- Fonts bundle locally through `@fontsource/inter`. No external CDN or API requests occur at runtime.
- Schema upgrades merge safe defaults during load and JSON import, so older backup files keep working.

> [!TIP]
> Use **Export** in the top bar before clearing browser storage or switching devices. **Reset** clears `localStorage`, and the toast right after includes an **Undo** button.

## Deployment

Pushes to `master` trigger `.github/workflows/deploy.yml`, which builds `dist/` with `base: '/taxcalculator/'` from `vite.config.ts` and deploys it to GitHub Pages.

## Tech Stack

- React 19 + TypeScript 5.7
- Vite 6 + Tailwind CSS 4
- Lucide React + `@fontsource/inter`
- Vitest 3
