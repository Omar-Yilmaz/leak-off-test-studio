# Design System — Dual-Theme Petroleum Engineering Studio (Day & Night)

## Overview
Supports seamless **Day Mode (`data-theme="light"`)** and **Night Mode (`data-theme="dark"`)** tailored to real drilling operations (sunlit engineering dossier vs. offshore night-shift doghouse console).

## Semantic Tokens
- **Day Mode (`light`)**: Warm drafting ground `#F6F5F0`, crisp white plates `#FFFFFF`, petroleum navy header shell `#0F2438`, charcoal ink `#14181F`, hairline rules `#DDD8CE`, signal vermilion `#D64218`, drilling cobalt `#125EA8`, safe emerald `#0F7A4D`, ochre `#B4690E`.
- **Night Mode (`dark`)**: Deep offshore night console `#0B0F17`, elevated steel plates `#121824`, recessed inset `#0F141E`, slate hairline borders `rgba(226,232,240,0.11)`, high-contrast ink `#F1F5F9` / `#94A3B8`, vivid cobalt `#38BDF8`, emerald `#34D399`, signal vermilion `#F97316`, caution `#FBBF24`.

## Product Copy & Hygiene
- Zero internal tool names (`Blender`, `WebGL`, `Three.js`, `KaTeX`, `CAD` clutter) in user-facing UI labels.
- Bilingual `AR (RTL)` / `EN (LTR)` with logical CSS properties only.
- Dedicated `@media print` A4 (`210mm × 297mm`) official engineering report rules.
