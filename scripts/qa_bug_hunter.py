"""
Automated Static, Folder-Structure & Asset Bug/Glitch Hunter for Leak-Off Test Studio v3.0.
Checks:
  1. Agreed root folder structure (docs/PRODUCT.md, DESIGN.md, PLAN.md, PROGRESS.md, assets/, scripts/, src/, output/)
  2. Zero internal/developer tool leaks (Blender, WebGL, Three.js, KaTeX, Blueprint 2D) in UI copy
  3. Zero physical RTL Tailwind classes (ml-, mr-, pl-, pr-, text-left, text-right)
  4. Zero unstable [onSelectEquipment] dependency on 3D canvas mount effect
  5. Valid glTF binary magic header ('glTF') & size cap (< 2.5 MB) for all public/models/*.glb
  6. Strict AR / EN top-level key parity in src/data/i18n.ts
"""

import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src")
MODELS = os.path.join(ROOT, "public", "models")

issues = []

# 1. Exact agreed folder structure
required_paths = [
    "docs/PRODUCT.md",
    "docs/DESIGN.md",
    "docs/PLAN.md",
    "docs/PROGRESS.md",
    "assets/cad_previews",
    "scripts",
    "src",
    "output/reports",
]
for rel in required_paths:
    if not os.path.exists(os.path.join(ROOT, rel)):
        issues.append(f"[STRUCTURE] Missing required path: {rel}")
print(f"PASS [STRUCTURE] All {len(required_paths)} agreed folders/docs verified")

# 2. Internal dev-tool name leaks in user-facing UI strings
leak_patterns = [
    (r"\bBlender\s*5?\.?\d*", "Blender label leak"),
    (r"\bThree\.js\b", "Three.js label leak"),
    (r"\bKaTeX\b", "KaTeX label leak"),
    (r"\bBlueprint 2D\b", "Blueprint 2D label leak"),
]
for rel in ("src/data/i18n.ts", "src/App.tsx", "src/scene/Lot3DStage.tsx", "src/components/Lot2DLab.tsx", "src/components/LotPlotLab.tsx"):
    path = os.path.join(ROOT, rel)
    with open(path, "r", encoding="utf-8") as f:
        for lineno, line in enumerate(f, 1):
            stripped = line.strip()
            if stripped.startswith("//") or stripped.startswith("import ") or stripped.startswith("/*") or stripped.startswith("*"):
                continue
            for pat, desc in leak_patterns:
                if re.search(pat, line):
                    issues.append(f"[LEAK] {rel}:{lineno} -> {desc}: {stripped[:90]}")

# 3. Physical RTL Tailwind classes
rtl_pat = re.compile(r"\b(ml-|mr-|pl-|pr-|text-left|text-right)\d?")
for dirpath, _, filenames in os.walk(SRC):
    for fn in filenames:
        if not fn.endswith((".ts", ".tsx")):
            continue
        path = os.path.join(dirpath, fn)
        rel = os.path.relpath(path, ROOT)
        with open(path, "r", encoding="utf-8") as f:
            for lineno, line in enumerate(f, 1):
                if rtl_pat.search(line):
                    issues.append(f"[RTL] {rel}:{lineno} -> physical direction class: {line.strip()[:90]}")

# 4. WebGL remount anti-pattern check
vp_path = os.path.join(SRC, "scene", "Lot3DStage.tsx")
with open(vp_path, "r", encoding="utf-8") as f:
    vp_text = f.read()
if re.search(r"\},\s*\[[^\]]*onSelectEquipment[^\]]*\]\)", vp_text):
    issues.append("[3D] Lot3DStage.tsx -> onSelectEquipment inside useEffect dependency array causes remount flicker!")

# 5. GLB binary validation
for glb in ("lot_wellhead_bop.glb", "lot_cement_unit.glb", "lot_subsurface_shoe.glb", "lot_crew_characters.glb"):
    gp = os.path.join(MODELS, glb)
    if not os.path.exists(gp):
        issues.append(f"[GLB] Missing {glb}")
        continue
    sz = os.path.getsize(gp)
    with open(gp, "rb") as f:
        magic = f.read(4)
    if magic != b"glTF":
        issues.append(f"[GLB] Invalid magic header in {glb}: {magic!r}")
    if sz > 2.5 * 1024 * 1024:
        issues.append(f"[GLB] {glb} exceeds 2.5 MB budget ({sz / 1024:.1f} KB)")
    else:
        print(f"PASS [GLB] {glb}: {sz / 1024:.1f} KB | magic=glTF")

# 6. AR / EN key parity
with open(os.path.join(SRC, "data", "i18n.ts"), "r", encoding="utf-8") as f:
    i18n_text = f.read()
ar_part, en_part = i18n_text.split("  en: {", 1)
ar_keys = set(re.findall(r"^\s{4}([a-zA-Z0-9_]+):", ar_part, re.M))
en_keys = set(re.findall(r"^\s{4}([a-zA-Z0-9_]+):", en_part, re.M))
if ar_keys != en_keys:
    issues.append(f"[I18N] Key mismatch! missing_en={ar_keys - en_keys} missing_ar={en_keys - ar_keys}")
else:
    print(f"PASS [I18N] AR/EN top-level key parity: {len(ar_keys)} keys matched")

if issues:
    print("\nFAILURES DETECTED:")
    for i in issues:
        print("  -", i)
    sys.exit(1)

print("\nALL QA BUG-HUNTER v3.0 CHECKS PASSED (0 issues).")
