"""
Automated Static & Asset Bug/Glitch Hunter for Leak-Off Test Studio.
Checks:
  1. Zero internal/developer tool leaks (Blender, WebGL, Three.js, KaTeX) in UI copy
  2. Zero physical RTL Tailwind classes (ml-, mr-, pl-, pr-, text-left, text-right)
  3. Zero unstable [onSelectEquipment] dependency on Three.js canvas mount effect
  4. Valid glTF binary magic header ('glTF') & size cap (< 2.5 MB) for all public/models/*.glb
  5. Strict AR / EN top-level key parity in src/data/i18n.ts
"""

import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src")
MODELS = os.path.join(ROOT, "public", "models")

issues = []

# 1. Internal dev-tool name leaks in user-facing UI strings
leak_patterns = [
    (r"\bBlender\s*5?\.?\d*", "Blender label leak"),
    (r"\bThree\.js\b", "Three.js label leak"),
    (r"\bKaTeX\b", "KaTeX label leak"),
    (r"\bBlueprint 2D\b", "Blueprint 2D label leak"),
]
for rel in ("src/data/i18n.ts", "src/App.tsx", "src/scene/Lot3DViewport.tsx"):
    path = os.path.join(ROOT, rel)
    with open(path, "r", encoding="utf-8") as f:
        text = f.read()
    # Skip import lines / comments
    for lineno, line in enumerate(text.splitlines(), 1):
        stripped = line.strip()
        if stripped.startswith("//") or stripped.startswith("import ") or stripped.startswith("/*") or stripped.startswith("*"):
            continue
        for pat, desc in leak_patterns:
            if re.search(pat, line):
                issues.append(f"[LEAK] {rel}:{lineno} -> {desc}: {stripped[:90]}")

# 2. Physical RTL Tailwind classes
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

# 3. WebGL remount anti-pattern check
vp_path = os.path.join(SRC, "scene", "Lot3DViewport.tsx")
with open(vp_path, "r", encoding="utf-8") as f:
    vp_text = f.read()
if re.search(r"\},\s*\[[^\]]*onSelectEquipment[^\]]*\]\)", vp_text):
    issues.append("[WEBGL] Lot3DViewport.tsx -> onSelectEquipment inside useEffect dependency array causes remount flicker!")

# 4. GLB binary validation
expected_glbs = [
    "lot_wellhead_bop.glb",
    "lot_cement_unit.glb",
    "lot_subsurface_shoe.glb",
    "lot_crew_characters.glb",
]
for glb in expected_glbs:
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

# 5. AR / EN key parity inside src/data/i18n.ts
i18n_path = os.path.join(SRC, "data", "i18n.ts")
with open(i18n_path, "r", encoding="utf-8") as f:
    i18n_text = f.read()
if "  ar: {" not in i18n_text or "  en: {" not in i18n_text:
    issues.append("[I18N] Missing top-level ar or en dictionary block")
else:
    ar_part, en_part = i18n_text.split("  en: {", 1)
    ar_keys = set(re.findall(r"^\s{4}([a-zA-Z0-9_]+):", ar_part, re.M))
    en_keys = set(re.findall(r"^\s{4}([a-zA-Z0-9_]+):", en_part, re.M))
    missing_en = ar_keys - en_keys
    missing_ar = en_keys - ar_keys
    if missing_en or missing_ar:
        issues.append(f"[I18N] Key mismatch! missing_en={missing_en} missing_ar={missing_ar}")
    else:
        print(f"PASS [I18N] AR/EN top-level key parity: {len(ar_keys)} keys matched")

if issues:
    print("\nFAILURES DETECTED:")
    for i in issues:
        print("  -", i)
    sys.exit(1)

print("\nALL QA BUG-HUNTER CHECKS PASSED (0 issues).")
