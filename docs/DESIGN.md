# DESIGN.md — Leak-Off Test Studio v4.0

**Visual Direction:** Swiss Technical Instrumentation / Offshore Telemetry Console
(Generated & aligned with Stitch Design project `projects/4755630507049708869` + `ui-ux-pro-max`.)

## Palette
- **Primary Accent (Zero generic blue / Zero Tailwind orange):** Industrial Petrol Teal
  - Night (`dark`): `#14B8A6` (deep `#0D7377`)
  - Day (`light`): `#0D7377`
- **Surfaces:**
  - Night (`Matte Warm Obsidian`): Canvas `#111315`, Elevated `#1A1D21`, Inset `#22262B`, Hairline `#2B3036`
  - Day (`Drafting Alabaster`): Canvas `#F4F3EE`, Elevated `#FFFFFF`, Inset `#EAE8E1`, Hairline `#DCDAD2`
- **Semantic Status:**
  - Safe / Closed BOP: Emerald `#10B981` (dark) / `#0E8A5F` (light)
  - LOP Caution: Amber `#F59E0B` (dark) / `#C27803` (light)
  - Formation Breakdown / Alarm: Crimson `#EF4444` (dark) / `#C81E1E` (light)

## Typography
- **Bilingual UI:** `IBM Plex Sans Arabic` (RTL) + `IBM Plex Sans` (LTR)
- **Telemetry / Numerals:** `IBM Plex Mono` with `font-variant-numeric: tabular-nums`

## Layout Shell
- **Desktop (`>= 1024px`):** Slim `52px` top Command Ribbon with centered segmented 5-lab switcher (`3D Stage`, `2D Lab`, `Plot Lab`, `Hardware`, `Study & Exam`) + compact right utilities (`Day/Night`, `AR/EN`, `Well Setup`, `A4 Print`). Full-bleed viewport below (~85% unobstructed area).
- **Mobile (`< 1024px`):** Compact top bar + sticky bottom 5-tab dock (`min 44px` tap targets, zero horizontal overflow).
- **Floating Bottom Cinema Deck (`max-w-[860px]`):** Step badge, imperative title, active crew role pill, 1-line narration, scrub bar, and dedicated slow-motion (`0.25× / 0.5× / 1× / 2×`).
