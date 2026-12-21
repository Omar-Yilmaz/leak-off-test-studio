# Leak-Off Test Studio v3.0 — Execution Plan

1. **Folder Structure Enforcement**: `docs/` (`PRODUCT.md`, `DESIGN.md`, `PLAN.md`, `PROGRESS.md`), `assets/cad_previews/`, `scripts/`, `src/`, `output/reports/`.
2. **3D Realism Upgrade**: Lower steel derrick mast + top drive on rig floor, natural stance & refined crew engineers, rich procedural PBR textures (weathered industrial paint, woven FRC coveralls, stratified sedimentary rock, un-mirrored Koomey faceplate, radial gauge dial, diamond-plate steel deck).
3. **3 Dedicated Full-Screen Workspaces**:
   - `Lot3DStage.tsx`: edge-to-edge 3D canvas + floating telemetry/camera/playback HUD (`0.25×`–`2×`).
   - `Lot2DLab.tsx`: edge-to-edge 2D mechanical cutaway + GSAP `viewBox` zoom (`Triplex Pump`, `BOP & Bolts`, `Shoe & Fracture`) + independent `0.25×`–`2×` playback.
   - `LotPlotLab.tsx`: edge-to-edge SPE/IWCF Composite Plot + multi-curve overlay toggles + hover tangent inspector + live pen-plotter `0.25×`–`2×` + integrated Pump-It-Yourself mode.
4. **Spatial Floating-Rail Shell**: `src/App.tsx` with `72px` desktop rail, sticky mobile bottom dock, Day/Night switch, `AR/EN` switch, Well Setup popover, A4 print report.
5. **QA & Versioning**: Upgrade `scripts/qa_bug_hunter.py` to enforce folder layout + zero leaks + RTL + GLB integrity + i18n parity; run `vitest`, `vite build`, `graphify update src --force`, Git commit, and multi-mode browser QA.
