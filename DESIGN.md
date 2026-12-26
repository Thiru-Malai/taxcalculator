# DESIGN.md — SalaryTax (Spectra Analytics System)

## 1. Aesthetic Direction & Default Theme

Grounded in the **Spectra Analytics Dashboard** (`#27424504`): calm matte-graphite dark planes, crisp minimal hairline borders, soft periwinkle-lavender hero slab (`#abb5f8` with `#14151b` dark ink), and warm apricot-peach highlights (`#f5a673`) for peaks, state PT, and warnings.

- **Default appearance:** Dark (`[data-theme="dark"]`), with a matched WCAG AA light mode (`:root`).
- **Elevation:** Flat tonal planes separated by `1px` hairlines (`--border-line`); no heavy drop shadows in dark mode.
- **No decorative gradients on cards, buttons, or text.**

## 2. Color Tokens (WCAG AA Verified)

### Dark Theme (`[data-theme="dark"]` — Default)

| Token | Value | Role |
|---|---|---|
| `--bg-canvas` | `#191a1f` | Matte graphite page ground |
| `--bg-surface` | `#25262e` | Cards, sidebar, tables |
| `--bg-surface-elevated` | `#2d2f3a` | Elevated popovers & nested planes |
| `--bg-subtle` | `#32343f` | Active sidebar pill, inputs, segmented tracks |
| `--border-line` | `rgba(255, 255, 255, 0.07)` | Structural hairlines & row rules |
| `--border-line-strong` | `rgba(255, 255, 255, 0.16)` | Input edges & active borders |
| `--text-ink` | `#f0f1f5` | Headings & primary numerals |
| `--text-secondary` | `#c4c7d4` | Body labels & table descriptions |
| `--text-muted` | `#9b9fae` | Captions, axis labels, inactive nav |
| `--hero-bg` / `--hero-ink` | `#abb5f8` / `#14151b` | Periwinkle Take-Home hero card (`9.28:1`) |
| `--accent-primary` | `#a3affa` | Active curves, links, icons (`7.22:1` on surface) |
| `--accent-solid` | `#4e5bc9` | Filled primary button (`5.73:1` with `#FFFFFF`) |
| `--accent-peach` | `#f5a673` | Peak bar, PT/warning, donut arc (`7.59:1` on surface) |
| `--color-pos` | `#6ee7b7` | Savings, paid, lower tax, take-home (`9.87:1` on surface) |
| `--color-neg` | `#f5897e` | Tax deductions, errors, delete hover (`6.28:1` on surface) |
| `--bar-muted` | `#3c3f4d` | Inactive bars in Monthly report |
| `--donut-neutral` | `#e4e6ee` | Take-home arc in Rupee split donut |
| `--donut-copper` | `#a8765e` | TN PT arc in Rupee split donut |

### Light Theme (`:root` — Paired)

| Token | Value | Role |
|---|---|---|
| `--bg-canvas` | `#f3f4f8` | Soft cool-neutral ground |
| `--bg-surface` | `#ffffff` | Primary cards & sidebar |
| `--bg-subtle` | `#ebedf4` | Segmented tracks, inactive pills |
| `--text-ink` | `#14151b` | Headings & primary numerals |
| `--text-secondary` | `#2e3242` | Body labels |
| `--text-muted` | `#50566b` | Captions & hints (AA) |
| `--hero-bg` / `--hero-ink` | `#dbe0fc` / `#14151b` | Soft periwinkle hero card |
| `--accent-primary` | `#2d4fc7` | Links & active labels (AA on white & soft) |
| `--accent-solid` | `#334ec7` | Filled primary button (AA with `#FFFFFF`) |
| `--accent-peach` | `#b44e18` | Accessible peach text/highlights (AA on white) |
| `--color-pos` | `#0b6e4e` | Accessible positive/take-home text (AA) |
| `--color-warn` | `#8c4a0a` | Accessible PT/warning text (AA) |
| `--color-neg` | `#a62646` | Accessible deduction/error text (AA) |

## 3. Typography

- **Font family:** Self-hosted `Inter` (`@fontsource/inter`, weights `400`, `500`, `600`, `700`) with stylistic alternates (`cv02`, `cv03`, `cv04`, `cv11`). No external CDNs.
- **Root sizing:** `html { font-size: 100%; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }`, `body { font-size: 0.9375rem; line-height: 1.5; }`.
- **Floor:** `12px` (`text-xs`) minimum across UI and chart labels; `<input>`/`<select>` use `text-base` (`16px`) on mobile to prevent iOS Safari zoom.
- **Tabular figures:** `tabular-nums` on every rupee amount, percentage, slab, and numeric input.

## 4. Geometry & Layout Rules

- **3-tier border-radius scale:**
  - Cards & hero slabs: `16px` (`rounded-2xl` / `.ui-card`)
  - Controls, inputs, selects, nested panels: `10px` (`rounded-[10px]` / `rounded-xl`)
  - Badges, status pills, mini buttons: `6px` (`rounded-md`) or `rounded-full` for dots
- **Dashboard hierarchy (quiet, zero KPI duplication):**
  - Top row: Periwinkle **Take-Home hero** (4 cols, includes annual gross + recommended regime + monthly net + tax savings + `Edit salary`) | **Monthly cashflow curve** (8 cols, full-width readable labels).
  - Second row: Wide **TaxBreakdownView** (`Tax info`, `Breakdown`, `Apr–Mar payroll`, `Rupee split`) | Right rail (**Rupee split donut** + **Monthly report bar chart** + **FY calendar**).
  - Dedicated sidebar tabs (`Salary`, `STIP`, `Leave planner`, `TN tax`, `Extras`, `Deductions`) keep editing wide and uncluttered.
- **Single regime switcher:** Selecting New or Old regime updates Dashboard charts and report tables together.

## 5. Microcopy Rules

1. **Sentence case everywhere** (headings, buttons, form labels, tab labels).
2. **Zero em-dash spam, zero hype, zero emojis.**
3. **One vocabulary:**
   - Canonical report view name: **`Rupee split`** (consistent across sidebar, header, and tab).
   - Winning regime badge: **`Lower tax`** (and **`Higher net`** in Leave planner).
   - Example loader: **`Example`**; Reset flow: **`Reset`** → **`Clear data`** / **`Cancel`**.
   - Local privacy chip: **`Local only`**.
4. Plain short hints for domain acronyms (`80CCD(1B)` = Extra NPS, `24(b)` = Home loan interest, `LOP` = Unpaid leave, `H1` = Apr–Sep, `H2` = Oct–Mar).

## 6. Accessibility & Safety Floor

- Every control has a visible `<label>` or `aria-label`; every tablist supports arrow/Home/End keys with roving `tabIndex`.
- Mobile navigation drawer uses `role="dialog"`, `aria-modal="true"`, `Escape` close, and focus return.
- Sibling `role="status"` (polite) and `role="alert"` (error) live regions — never nested.
- Minimum `4.5:1` contrast across both dark and light themes.
- Undo toast on Reset, Example, Import, item deletes, and clear actions.
- `prefers-reduced-motion` honored globally.
