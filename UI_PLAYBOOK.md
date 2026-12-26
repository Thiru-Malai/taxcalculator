# UI Playbook — Lessons From Building This App

A quick reference of what actually transformed the UI from "generic AI" to the finished result, so future projects get there in **one pass** instead of many iterations.

Global orchestrator skill: `build-good-ui` (`~/.agents/skills/build-good-ui/SKILL.md`).

## What Made the Biggest Difference

1. **Concrete visual reference upfront**
   - Starting from a real screenshot (Invest Bank light theme) immediately eliminated generic SaaS card soup.
   - Always attach 1 reference image or name 1 real app *before* building.

2. **Non-default, static offline font (`@fontsource/plus-jakarta-sans`)**
   - Switching from default/system fonts to static `.woff2` weights (`400`, `500`, `600`, `700`) created the biggest visual polish jump.
   - Avoid single **variable** `.woff2` files on Windows ClearType — they can look soft or pixelated at `12–14px`.
   - Always check `unicode-range` for required symbols (`₹` is `U+20B9`, included inside `@fontsource/plus-jakarta-sans`'s `latin-ext` subset `U+20AD-20C0`).
   - Bundling via `@fontsource` keeps the app **100% offline with zero CDN requests**.

3. **Humanized, decluttered copy (`better-writing` + `stop-slop`)**
   - One word per concept (never mix `Recommended` / `Best` / `LOWER`).
   - Sentence case everywhere.
   - Cut excessive em-dashes (`—`), middle dots (`·`), colons, semicolons, sparkle icons, and AI-style names.
   - Short labels (`Fixed`, `Extras`, `Gross`, `PF`, `TDS`, `Take-home`) and actionable empty states.

4. **Real data visualizations instead of raw tables**
   - KPI cards with inline SVG sparklines
   - Smooth Apr–Mar area chart with hover tooltip & TN PT month dots
   - Donut chart for part-to-whole splits
   - Thin progress bars for deduction caps (`80C`, `80CCD(1B)`, `80D`, `24(b)`)
   - Compact 12-month pill strip highlighting special event months

5. **Fluid big-monitor sizing + contrast + dark mode**
   - Fluid workspace (`max-w-[1620px]`) instead of narrow `1280px` margins.
   - Real accessible contrast (`≥4.5:1`) instead of faint Dribbble pastel labels.
   - Semantic CSS variables (`:root` + `[data-theme="dark"]`) for a clean persisted Light/Dark toggle.

6. **Code hygiene (`deslop`)**
   - Remove redundant narrator/divider JSX comments, `any` casts, and dead defensive checks.

## Copy-Paste Prompt for Your Next App

> Use the `build-good-ui` skill. Reference design: `<attach screenshot or name an app>`. Font: `@fontsource/plus-jakarta-sans` (static weights 400–700, verify `<currency/locale glyph>` support). Local-only with no external CDNs, light + dark theme toggle, live charts, full accessibility, and clean non-AI copy.
