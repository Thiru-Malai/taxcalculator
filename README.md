<h1>
  <img src="./public/favicon.svg" alt="TaxPine logo" width="36" height="36" align="absmiddle" />
  &nbsp;TaxPine
</h1>

**TaxPine** is a free, privacy-friendly salary and income tax calculator for salaried employees in Tamil Nadu. Enter your monthly pay to see your yearly take-home salary, compare India's **New vs. Old tax regime** for **FY 2025-26** and **FY 2026-27**, calculate **Tamil Nadu Professional Tax**, and plan monthly **TDS** from April to March.

Your salary data stays on your device inside browser storage. You can export a backup file anytime, and the site works without a login, server, or tracking.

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
  <img src="./public/cover-images/cover.png" alt="TaxPine dashboard on desktop and mobile (dark theme)" width="100%" />
</p>

## Screenshots

<table>
  <tr>
    <td width="50%">
      <img src="./public/screenshots/dashboard.png" alt="TaxPine Dashboard (dark theme)" width="100%" />
    </td>
    <td width="50%">
      <img src="./public/screenshots/salary.png" alt="TaxPine Salary (dark theme)" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="./public/screenshots/tax-info.png" alt="TaxPine Tax info (dark theme)" width="100%" />
    </td>
    <td width="50%">
      <img src="./public/screenshots/deductions.png" alt="TaxPine Deductions (dark theme)" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="./public/screenshots/breakdown-light.png" alt="TaxPine Tax breakdown (light theme)" width="100%" />
    </td>
    <td width="50%">
      <img src="./public/screenshots/leave-planner-light.png" alt="TaxPine Leave planner (light theme)" width="100%" />
    </td>
  </tr>
</table>

<p align="center" style="display:flex;justify-content:center;gap:16px;">
  <img src="./public/screenshots/mobile-dashboard-dark.png" alt="TaxPine Mobile Dashboard (dark theme)" width="260" /> <img src="./public/screenshots/mobile-dashboard-light.png" alt="TaxPine Mobile Dashboard (light theme)" width="260" />
</p>

## Features

- **Income tax comparison (FY 2025-26 & 2026-27):** Compares your annual tax under both New and Old regimes and highlights which one saves you more. Covers standard deduction, Section 87A rebate, marginal relief, surcharge, and 4% cess.
- **Tamil Nadu Professional Tax:** Calculates your half-yearly Professional Tax (Apr to Sep and Oct to Mar) using Greater Chennai Corporation slabs, capped at ₹2,500 a year. Lets you pick deduction months or enter custom slabs. Deducts under Old regime only.
- **Monthly salary & mid-year hikes:** Breaks down your take-home pay from Basic, HRA, Special, Core, Conveyance, DA, and other fixed pay. Supports Employee PF options, mid-year raises (by percentage or exact amount), and unpaid leave (LOP) edits for any month.
- **Actual TDS tracking:** Enter the tax already deducted on your past payslips. Those months lock in while TaxPine spreads the remaining yearly tax across future months.
- **Bonuses & tax-saving deductions:** Add bonuses, leave encashment (while working or at retirement under Section 10(10AA)), and extra benefits. Track HRA exemption and common deductions like 80C, 80D, 80CCD(1B), home loan interest 24(b), and employer NPS.
- **Variable pay (STIP) calculator:** Estimate your yearly performance bonus using company and individual ratings, prorate for partial years, or work backward from past payouts to find your missing factor. Add the payout straight into your tax plan if you want.
- **Leave encashment planner:** Check whether cashing out earned leave now pays more than waiting until next year's raise. Accounts for extra tax, optional investment returns, and India CPI inflation without changing your saved salary plan.
- **Clear charts & mobile layout:** Switch between Dashboard, Tax info, Tax breakdown, Apr to Mar payroll table, and Rupee split chart. Works on desktop and mobile in dark and light themes.

> [!NOTE]
> The inflation preset in `src/engine/leaveComparison.ts` starts with MoSPI's provisional November 2026 India CPI figure (`6.17%` combined, `5.46%` urban). You can type any rate in the app or update that constant when newer numbers come out.

> [!IMPORTANT]
> TaxPine covers salaried income in Tamil Nadu. It excludes non-salary income (capital gains, fixed deposits, rent) and other states' Professional Tax rules.

## Tax Rules Summary

TaxPine calculates tax using the rules in `src/engine/taxRules.ts` and `src/engine/stateTaxRules/tamilNadu.ts`:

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
│   ├── defaults.ts               # Starter default and sample profiles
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

- Your salary profile saves in your browser under `localStorage` key `india-tax-calc-tn-v1`.
- Your theme choice saves under `tax-calc-theme`.
- Fonts bundle with the app via `@fontsource/inter`, so no outside font or API calls happen while you use it.
- Older backup files keep working when new fields get added.

> [!TIP]
> Use **Export** in the top bar before clearing browser data or switching devices. **Reset** clears your saved data, and the message right after offers an **Undo** button.

## Deployment

Pushes to `master` trigger `.github/workflows/deploy.yml`, which builds `dist/` with `base: '/taxcalculator/'` from `vite.config.ts` and deploys it to GitHub Pages.

## Tech Stack

- React 19 + TypeScript 5.7
- Vite 6 + Tailwind CSS 4
- Lucide React + `@fontsource/inter`
- Vitest 3
