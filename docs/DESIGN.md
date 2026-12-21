# Leak-Off Test Studio v3.0 — Design System (Spatial Floating-Rail Workstation)

## Architecture
Replaces boxed multi-card dashboards with an **edge-to-edge full-viewport Spatial Engineering Workstation**:
- **Desktop (`>= 1024px`)**: Full-screen `h-screen overflow-hidden` frame, sleek `72px` inline-start vertical navigation rail, minimal floating top bar, and 100% edge-to-edge active workspace stage.
- **Mobile (`< 1024px`)**: Compact top bar, unobstructed active stage, and sticky bottom 5-tab navigation dock.

## Dual Theme Palette
- **Night Mode (`data-theme="dark"`, default)**: Deep offshore doghouse slate `#080C12`, floating matte panels `rgba(13, 19, 30, 0.88)`, crisp hairlines `rgba(226, 232, 240, 0.12)`, high-contrast ink `#F1F5F9` / `#94A3B8`, Signal Orange-Vermilion `#F97316`, Drilling Cobalt `#38BDF8`, Emerald `#34D399`, Caution `#FBBF24`.
- **Day Mode (`data-theme="light"`)**: Architectural warm studio `#F2F0EA`, crisp frosted-white panels `rgba(255, 255, 255, 0.92)`, ink `#14181F` / `#4A525E`, Deep Navy `#0F2438`, Signal Vermilion `#D64218`, Drilling Cobalt `#125EA8`, Emerald `#0F7A4D`, Caution `#B4690E`.

## Zero-Leak & Accessibility Guarantees
- Zero internal/dev tool names (`Blender`, `Three.js`, `WebGL`, `KaTeX`, `Blueprint 2D`) anywhere in UI strings.
- Full bilingual `AR (RTL)` ↔ `EN (LTR)` with logical CSS properties only.
- Independent `0.25× / 0.5× / 1× / 2×` slow-motion controls on all 3 visual stages.
