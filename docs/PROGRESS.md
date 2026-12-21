# Leak-Off Test Studio — Progress Log

- [x] v1.0: Physics engine (`TVD` vs `MD`, `API`/`SI`, `LOT`/`FIT`/`XLOT`, anomalies), unit tests.
- [x] v2.0: Bilingual `AR/EN`, Diagnostic Exam (error-propagation grading), A4 print report, Day/Night mode, Composite SPE plot, Git init + `graphify-local` AST graph.
- [x] v3.0: Enforced exact agreed folder structure (`docs/`, `assets/cad_previews/`, `scripts/`, `src/`, `output/reports/`); added Lower Steel Derrick Mast + Top Drive + refined crew + rich procedural PBR textures (weathered industrial paint, woven FRC coveralls, stratified sedimentary rock, un-mirrored Koomey faceplate, gauge dial, diamond-plate deck); replaced boxed dashboard with full-bleed **Spatial Floating-Rail Workstation** and **3 dedicated full-screen workspaces** (`Lot3DStage`, `Lot2DLab` with GSAP cutaway zoom & animated crankshaft/check-valves, `LotPlotLab` with multi-curve comparison overlays & Live Pump mode), each with independent `0.25× / 0.5× / 1× / 2×` ultra-slow motion playback.

## v4.0 — First-Principles Precision Overhaul (2026-12-21)
- **Critical-Thinking Skills Installed:** `principle-redesign-from-first-principles`, `systematic-debugging`, `scientific-critical-thinking` (plus `find-skills`, `ui-ux-pro-max`, `webapp-testing`, `threejs-*`, `blender-*`).
- **Stitch Design System (`projects/4755630507049708869`):** Matte Warm Obsidian (`#111315`) Night mode & Drafting Alabaster (`#F4F3EE`) Day mode, Industrial Petrol Teal (`#14B8A6` / `#0D7377`) primary accent, `IBM Plex Sans Arabic` + `IBM Plex Mono` (`tabular-nums`).
- **Top Precision Command Ribbon (`52px`):** Centered segmented 5-lab switcher (`3D Stage`, `2D Lab`, `Plot Lab`, `Hardware`, `Study & Exam`), slide-over Well Setup drawer, mobile 5-tab bottom dock (`390×844` zero overflow).
- **High-Detail Blender 5.3 CAD Assets:** Galvanized steel derrick + ladder + 4 halogen floodlights, Top Drive cooling fins + Traveling Block sheaves + Kelly hose, ribbed Annular BOP + bolted Double Ram bonnet doors, Petrol Teal Koomey + 8 bottles, detailed Cement Skid, 4 stepped rock strata + jagged fractures, natural seamless crew (`lot_wellhead_bop.glb` `1977.6 KB`, `lot_crew_characters.glb` `572.2 KB`, `lot_cement_unit.glb` `383.0 KB`, `lot_subsurface_shoe.glb` `121.8 KB`).
- **Three.js Post-Processing & Environment:** `EffectComposer` + `UnrealBloomPass` + `OutputPass`, sky dome shader gradient, `FogExp2`, concrete apron, halogen `SpotLight`, 24 `InstancedMesh` mud flow beads, `flipY=false` glTF UV fix for upright `KOOMEY 3000 PSI` faceplate.
- **Verified QA Fixes:** Fixed KaTeX RTL reversal (`.katex` `!important` LTR), fixed live pump early-stop shut-in pressure spike (`floor <= last.surfacePressure`) & dynamic `liveShutStart` scaling, tuned Day fog & bloom glare, widened `Crew` framing & cleared `Koomey` camera past front-right derrick leg, tightened `2D` Triplex zoom box (`336×224`), clamped mobile hotspot pills.

## v4.1 — Screenshot-Driven 3D Defect Elimination (2026-12-21)
- **Complete Derrick Crown:** Extended mast to `8.4 m` with Crown Block deck, 4 yellow sheaves, 8 vertical wirelines to Traveling Block, Monkey Board, and Drawworks drum.
- **Hollow C-Shaped Double Ram BOP:** Replaced solid `RamBodyBack` (which z-fought with pipe rams) with 4 separate non-overlapping walls + recessed divider web; zero orange z-fighting artifacts.
- **Relocated Koomey Unit:** Moved completely outside all 4 derrick legs (`x=3.55, y=-1.35`), extended safety handrail to `x=4.65`, shrank pilot LEDs (`r=0.024`) cleanly below `"OPEN"`/`"CLOSE"`.
- **Glare & Shadow Fixes:** Removed `EffectComposer`/`UnrealBloomPass`, calmed softbox reflections, replaced milky `FogExp2` with distant linear `Fog`, disabled shadow casting/receiving on all subsurface rock strata (zero worker shadows underground!), added dedicated `shoeLight` + pulsing `3–5 m` fluid column + expanding stress rings.
- **Crew Clarity & UI:** Unified opaque rig deck (`12.8×8.8`), zero-collision worker stations, active worker glowing ground ring + floating 3D action bubble (`STEP_ACTION_SHORT`), single-row camera preset strip, `md:` top ribbon breakpoint.

## v4.2 — True Hand-to-Hardware Contact, Control Console, Connected Piping & Auto-Director Camera (2026-12-21)
- **Waist-Height Front Valve Manifold Rack:** Added grounded steel rack (`x=-1.95..-0.70, y=-1.45`) with front-facing vertical red Cement valve & yellow Bleed Choke valve handwheels piped directly back to the casing spool (eliminated floating right-side stub).
- **Cement Operator Control Console:** Added dedicated dark console desk beside the radial PSI gauge with animated chrome/red throttle lever, E-Stop button, and green Run LED.
- **End-to-End Connected Fig. 1502 Treating Iron:** Rerouted discharge line from Cement Unit right-front brass hammer union (`-2.54, 0.62, 0.53`) straight into the Manifold Rack brass inlet union (`-1.98, 0.62, 1.45`), with mud flow beads tracing the exact physical path.
- **Seamless Elbows & Full-Body Living Crew Animation:** Added overlapping lofted sleeves + `ElbowCap` bridge spheres (zero pinched doll joints), articulated `Head` + `LeftFore`/`RightFore` pivots, breathing idle motion, Roughneck stepping between Cement & Bleed valves cranking with both hands, Cementer gripping throttle lever, Driller reaching straight onto yellow Koomey lever, Company Man holding clipboard & signaling STOP PUMP.
- **Auto-Director Camera (`تتبع تلقائي` / `Auto-Cam`):** Enabled by default on Play (`تشغيل`); automatically zooms smoothly to each active event zone (`shoe` → `manifold` → `koomey` → `cement_unit` → `shoe` → `bop` → `manifold`) and yields immediately when the user orbits manually.

## v4.2.2 — Mechanical Pivots, Flow Rings, Cantilever Floodlights & Workspace Relocation (2026-12-21)
- **Relocated to `D:\Workspace\Coding\leak-off-test-studio`:** Moved full Git repo off `C:\...\scratch\` and updated `D:\Workspace\INDEX.md`.
- **In-Plane Front Valve Handwheels:** Added `vertical_front=True` to `build_handwheel()` so both `ValveWheel_CementLine` & `ValveWheel_ChokeBleed` bake in `X-Z` with `rotation=(0,0,0)` and spin strictly flat around their chrome stems.
- **Bolted Socket Joysticks & Hand Clearance:** Rebuilt `KoomeyLever_Annular` and `CementThrottleLever` with dark-steel boot collars, straight chrome shafts starting at `(0,0,0)`, ball knobs fused at exact tip, and backed-off crew standoffs (`>= 0.73 m` from faceplates) so hands grip knobs without clipping cabinets.
- **Coaxial Pipe-Hugging Flow Rings:** Replaced bloated floating spheres with `TorusGeometry` pulse rings aligned via `lookAt` along exact pump & choke/vent pipe polylines.
- **Bolted Cantilever Derrick Floodlights:** Replaced intersecting mast lamps with mid-bay (`z=6.30 m`) steel leg clamp collars, inward cantilever arms, yokes, visors, and recessed lenses clear of all legs, girts, and X-braces.
- **Unclipped Camera Preset Bar:** Widened desktop preset container (`max-w-[84vw]`, `text-[10.5px]`) so `"طاقم العمل"` stays completely visible at `1440×900`.
- **Lessons Logged:** Recorded 3 permanent engineering & QA rules in `C:\Users\User\.gemini\EVOLUTION_LOG.md`.

## v4.2.3 — Dual Koomey Joysticks & Zero-Overlap Faceplate (2026-12-21)
- **Symmetric Dual Selector Levers:** Added `KoomeyLever_PipeRams` (red ball knob, held UP at `OPEN`) beside `KoomeyLever_Annular` (yellow ball knob, pulled DOWN to `CLOSE`), both rigidly mounted in dark-steel boot collars at `z = 1.34 m`.
- **Zero-Overlap Faceplate Layout:** Rebuilt `createKoomeyFaceplateTexture()` with top-aligned `"ANNULAR BOP"` / `"PIPE RAMS"` titles (`y = 84`), bezel-matched LEDs (`y = 144`, `z = 1.52`), dedicated recessed gate slots (`y = 210..294`, `OPEN` above / `CLOSE` below), and unobstructed bottom `REG/ACC` bar. Verified live on `http://127.0.0.1:5178/` (`0` console errors, Driller hand aligned on yellow knob).

## v4.2.4 — Exterior OSHA-Caged Derrick Access Ladder (2026-12-21)
- **API-4F Exterior Placement:** Removed the intersecting ladder from the rear-left derrick leg and rebuilt it outside the right mast face (`+0.28 m` outward standoff, centered at `y = 0.0`, bolted horizontal steel standoff brackets to every horizontal girt).
- **Full Climbing Geometry:** Added 27 evenly-spaced (`0.30 m`) rungs, 7 curved outward OSHA safety cage hoops (`z = 2.4..8.4 m`) tied by 3 continuous vertical cage straps, and top Crown Deck step-over grab rails. Verified live from the rear-right 3/4 view (`0` console errors, zero leg/brace/clamp/Koomey collisions).

## v5.0 — Production Optimization, Offline 3D PWA, Cloudflare & Android APK (2026-12-22)
- **Draco GLB Compression (`-62.0%`):** Total 3D asset payload dropped from **`3,244.9 KB`** to **`1,233.7 KB`** (`lot_wellhead_bop.glb`: `2,100.3→778.8 KB`, `lot_crew_characters.glb`: `608.4→256.2 KB`, `lot_cement_unit.glb`: `405.8→140.9 KB`, `lot_subsurface_shoe.glb`: `130.4→57.8 KB`). Local offline WASM decoders bundled under `public/draco/`.
- **Initial JS Bundle Split (`-21.4%`):** Converted secondary labs (`Lot2DLab`, `LotPlotLab`, `EquipmentInspector`, `FormulasAndSources`, `DiagnosticExam`) to `React.lazy` + `Suspense`; `index.js` dropped from `565.35 kB` to **`444.21 kB`** (`gsap` split to `70.90 kB`).
- **Mobile GPU & Battery Optimization:** Capped mobile DPR (`1.5×`), adaptive shadow map (`1024px` mobile / `2048px` desktop), `visibilitychange` background pause, `touch-action: none` on 3D viewport, safe-area inset padding (`viewport-fit=cover`).
- **Offline-First 3D PWA (`vite-plugin-pwa`):** `registerType: 'prompt'` with update toast, persistent storage request, `CacheFirst` + `rangeRequests` runtime cache for `.glb` binaries (excluded from precache), custom Petrol Teal / Obsidian app icons (`180/192/512/maskable` + SVG favicon).
- **Cloudflare Ready:** Added `wrangler.jsonc`, `public/_headers` (immutable 1-yr caching for `/assets/*`, `/models/*`, `/draco/*`; no-cache for `index.html`/`sw.js`), and `npm run deploy:cf`. **DEPLOYED LIVE:** `https://leak-off-test-studio.pages.dev` (Cloudflare Pages, clean URL without personal subdomain).
- **Capacitor Android APK Ready:** Added `capacitor.config.ts`, generated `android/` native project (`io.kirkuk.lotstudio`, `hardwareAccelerated="true"`, custom launcher icons synced), and `.github/workflows/build-apk.yml` CI workflow to build downloadable `leak-off-test-studio.apk`.

## v5.1 — Mobile APK Polish, Dark Native Chrome & Public GitHub Release (2026-12-22)
- **Mobile 3D UX:** Added scrollable 1-tap camera preset chips below mobile telemetry bar, compact 2-line mobile cinema deck, and anti-overlap rule hiding the crew action bubble when pins are toggled ON on narrow phones (`< 640px`).
- **Dark Native Android Theme:** Styled status bar, navigation bar, and splash background to Warm Obsidian (`#111315`) with Petrol Teal (`#0D7377` / `#14B8A6`) accents.
- **Public Distribution:** Added bilingual `README.md` with Cloudflare + APK links and automated GitHub Releases APK publishing (`LOT-Studio-Android.apk`).

## v5.2 — Dedicated Mobile Clarity Polish (`360–430px`) (2026-12-22)
- **Dynamic Portrait 3D Framing:** Added aspect-aware FOV + `1.22×` portrait pullback + dedicated clear `koomey` mobile angle (`[2.10, 1.62, 3.85]`) so neither the derrick nor the dual Koomey joysticks are ever cropped or blocked on phones.
- **Decluttered Single-Row Mobile Controls:** Compacted header (hiding desktop `A4 Print` on `< sm`), slim `SPP | EMW` telemetry, hidden `Pins` button on `< md`, `.no-scrollbar` camera chips, collapsible step-speech `Info` toggle, and single-tap speed cycler (`0.25×..2×`) across 3D, 2D, and Plot labs.
- **2D & Plot Mobile Ergonomics:** `100dvh` lab containers, touch-panable `600px` full 2D schematic, touch-pointer plot crosshair (`onPointerMove`), `min-h-[245px]` chart height, and `2×2` thumb-sized Live Pump valve buttons.
