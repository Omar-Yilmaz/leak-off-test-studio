# Leak-Off Test Studio (`leak-off-test-studio`) — Product Spec

## Purpose
Arabic-first (with bilingual API/SPE technical terms) interactive Petroleum Engineering simulator teaching the **Leak-Off Test (LOT)**, **Formation Integrity Test (FIT)**, and **Extended Leak-Off Test (XLOT)** from first principles to bolt-by-bolt field execution.

## Audience
Petroleum engineering students (University of Kirkuk & regional programs), drilling engineers, IWCF Level 3/4 candidates, and wellsite trainees.

## Core Modes & Anomalies
- **Test Modes**: `LOT` (standard leak-off departure), `FIT` (proof test without formation breakdown), `XLOT` (full cycle: LOP -> FBP -> FPP -> ISIP -> FCP).
- **Conditions**: `NORMAL` (competent cement bond), `CEMENT_CHANNEL` (early nonlinear rollover from channeling), `SURFACE_LEAK` (low plateau + rapid bleed-off from leaking surface valve/union).

## Synchronized Views
1. **Real-Time Engineering Plot**: Surface Pressure vs. Cumulative Volume (and vs. Time toggle), dashed theoretical linear elastic slope, clickable scrub markers (`LOP`, `FBP`, `FPP`, `ISIP`, `FCP`, `FIT Target`, `Bleed-Off`).
2. **Realistic 2D Wellbore & Surface Schematic**: Rig floor, BOP stack, standpipe/choke manifold, cementing unit, gauges, drill bit parked inside shoe, highlighted **3–5 m (10–15 ft) open-hole rat-hole**, live mud-compression & fracture propagation, and animated crew actors.
3. **CAD-Grade 3D WebGL Studio**: Blender 5.3 `bmesh`-built GLB assemblies (`lot_wellhead_bop.glb`, `lot_cement_unit.glb`, `lot_subsurface_shoe.glb`, `lot_crew_characters.glb`), cutaway toggle, camera `flyTo` presets, animated Driller / Roughneck / Cementer / Company Man.
4. **Bolt-by-Bolt Equipment Inspector**: 16 components from ASTM A193 B7 stud bolts & RX/BX gaskets to casing shoe & rat-hole.
5. **Formulas, IWCF Mud Window & Sources**: KaTeX equations, live MAASP sheet, worked API & SI examples, and authoritative API/SPE/IWCF bibliography.

## Operational Sequence (8 Steps)
`01_DRILL_OUT` -> `02_PULL_BIT` -> `03_LINE_UP` -> `04_CLOSE_BOP` -> `05_PUMP_ELASTIC` -> `06_LEAK_OFF_EVENT` -> `07_SHUT_IN_HOLD` -> `08_BLEED_OFF_OPEN`.
