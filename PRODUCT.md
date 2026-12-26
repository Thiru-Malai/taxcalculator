# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Personal salaried employee in Tamil Nadu (Greater Chennai Corporation jurisdiction), primarily planning and reconciling FY payroll and income tax on a desktop/laptop browser.

## Product Purpose

Gives one private, instant workspace to model full-year Tamil Nadu salaried payroll (April–March), compare New vs. Old income tax regimes, reconcile actual payslip TDS and supplementary tax against remaining months, estimate annual STIP variable pay (forward and reverse), and decide whether to encash earned leave this year or save it for next year after an April hike and inflation.

## Positioning

Combines exact Indian FY 2025–26 & FY 2026–27 income tax rules (including Sec 87A rebate and marginal relief, surcharge relief, 4% cess, HRA exemption, and Chapter VI-A caps) with Greater Chennai Corporation half-yearly Professional Tax, mid-year percentage-based promotions, actual-vs-projected monthly TDS/supplementary tracking, STIP forward/reverse math, and real-value leave encashment comparison — all running strictly in the browser with zero backend or uploads.

## Operating Context

Used throughout the financial year alongside monthly payslips (reconciling credited months vs. uncredited future months), promotion/revision letters, annual STIP payout sheets, and year-end leave encashment decisions. Data persists locally in `localStorage` across refreshes and force-refreshes, with JSON Export/Import for backup.

## Capabilities and Constraints

- **Strictly local-only:** Browser `localStorage` persistence (`india-tax-calc-tn-v1`) plus manual JSON Export/Import. No backend, no accounts, no network uploads, and self-hosted fonts only.
- **Confirmed FY scope:** FY 2025–26 and FY 2026–27 salaried payroll (`April`–`March`).
- **Salary components:** `Basic`, `HRA`, `Special allowance`, `Core allowance`, `Conveyance allowance`, `DA`, and `Other fixed pay`, plus Employee PF modes (`12% basic`, `₹1,800 cap`, `None`, `Custom %`, `Custom ₹`).
- **Mid-year revisions:** Chained promotions & salary hikes effective from any chosen month through March, supporting automatic `Hike %` scaling (across all 7 fixed components) or manual overrides, layered with per-month LOP/basic/HRA tweaks.
- **Tamil Nadu Professional Tax:** Half-yearly H1 (Apr–Sep) and H2 (Oct–Mar) slab calculation (default Greater Chennai Corporation rates, editable deduction months & custom slabs); deductible under Sec 16(iii) in Old regime only.
- **Extras & reconciliation:** Bonuses, leave encashment (active vs. Sec 10(10AA) retirement), misc benefits (`taxable`/`exempt`/`partial`), and month-by-month **actual TDS & supplementary tax** entry (locking credited months and projecting remaining liability across future blank months).
- **STIP calculator:** Forward (Standard multiplicative & Weighted Company+Individual formulas, Target Bonus % helper, proration, manual gross override) and Reverse (recovering combined and missing factors from past payouts); optional 100% taxable once-a-year payout (defaults to March).
- **Leave planner (read-only what-if):** Exact marginal tax & TN PT comparison of encashing leaves now vs. saving for next year after expected April hike %, with optional 1-year investment return % and latest India CPI inflation adjustment (MoSPI Nov 2026: `6.17%` Combined / `5.46%` Urban provisional; editable).
- **Tax info tracker:** Dedicated view of annual tax, paid so far, yet to pay, per-remaining-month projection, TN PT status, and month-by-month paid/estimated/remaining status relative to a chosen `As of` month.
- **Undecided / future scope:** Expansion to other states' Professional Tax or non-salary income sources (capital gains, FD, rental) is out of scope for now.

## Brand Commitments

- **Product name:** `SalaryTax`
- **Voice:** Direct, plain Indian payroll terminology (`Basic`, `HRA`, `Special allowance`, `Core allowance`, `Conveyance allowance`, `TDS`, `TN PT`, `STIP`, `LOP`, `Lower tax`, `Local only`, `Reset` → `Clear data` / `Cancel`).
- **Binding visual reference:** User explicitly selected **Spectra Analytics Dashboard** (`#27424504`) as the dark-theme and dashboard layout reference (documented in `DESIGN.md`).

## Evidence on Hand

- Live tax engine & rules: `src/engine/taxRules.ts`, `src/engine/incomeTax.ts`, `src/engine/stateTaxRules/tamilNadu.ts`, `src/engine/monthlyPayroll.ts`, `src/engine/stip.ts`, `src/engine/leaveEncashment.ts`, `src/engine/leaveComparison.ts`
- Unit test suite: `src/engine/__tests__/engine.test.ts` (26 passing tests)
- Existing design doc: `DESIGN.md`
- Reference screenshots uploaded in session: Spectra Analytics Dashboard (dark theme & bento layout) and STIP Bonus Calculation Cheat Sheet
- CPI inflation reference: MoSPI provisional November 2026 (`6.17%` combined, `5.46%` urban) — static constant in `src/engine/leaveComparison.ts` (manual update when newer MoSPI data publishes)

## Product Principles

1. **Privacy by architecture:** Zero servers, zero uploads, zero external font/analytics CDNs — every number stays on the user's device.
2. **Exact statutory math, never rough shortcuts:** Always run the full slab, rebate, marginal relief, surcharge, cess, and PT engine for every what-if and comparison.
3. **Lock what's credited, project what's ahead:** Past payslip figures never shift unexpectedly when future bonuses, promotions, or supplementary TDS are entered.
4. **Wide, effortless editing with instant feedback:** Forms stay roomy and readable with undo protection on destructive actions and immediate recalculation across every report.
5. **Backward-compatible persistence:** Schema additions always merge safe defaults so saved browser profiles and older JSON backups continue loading cleanly.

## Accessibility & Inclusion

- Every control carries a visible `<label>` or `aria-label`, with keyboard arrow navigation on tablists and visible `:focus-visible` outlines.
- Minimum `4.5:1` WCAG AA contrast for body, label, caption, and primary button text across themes.
- `tabular-nums` on every rupee amount, percentage, and numeric column; minimum `12px` text floor with `rem`-based sizing; `prefers-reduced-motion` honored globally.
