"""
Generate crisp Petrol Teal (#0D7377 / #14B8A6) on Warm Obsidian (#111315)
app icons for LOT Studio PWA & Capacitor Android APK.
"""

import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "icons")
os.makedirs(OUT, exist_ok=True)


def render_icon(size: int, maskable: bool = False) -> Image.Image:
    # Supersample 4x for razor-sharp anti-aliased strokes
    ss = size * 4
    bg = (17, 19, 21, 255)  # #111315 Warm Obsidian
    img = Image.new("RGBA", (ss, ss), bg if maskable else (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    pad = int(ss * (0.0 if maskable else 0.04))
    radius = int(ss * (0.0 if maskable else 0.22))
    d.rounded_rectangle([pad, pad, ss - pad, ss - pad], radius=radius, fill=bg)

    # Subtle Petrol Teal border ring on non-maskable icons
    if not maskable:
        d.rounded_rectangle(
            [pad + int(ss * 0.02), pad + int(ss * 0.02), ss - pad - int(ss * 0.02), ss - pad - int(ss * 0.02)],
            radius=int(ss * 0.20),
            outline=(20, 184, 166, 95),
            width=max(2, int(ss * 0.014)),
        )

    # Scale inner emblem into safe zone (66% for maskable, 76% otherwise)
    scale = 0.60 if maskable else 0.72
    cx, cy = ss * 0.5, ss * 0.5
    s = ss * scale

    def pt(nx: float, ny: float):
        return (cx + (nx - 0.5) * s, cy + (ny - 0.5) * s)

    # Stylized grid frame
    grid_col = (13, 115, 119, 85)
    lw_grid = max(1, int(ss * 0.008))
    for g in (0.25, 0.50, 0.75):
        d.line([pt(0.14, g), pt(0.86, g)], fill=grid_col, width=lw_grid)
        d.line([pt(g, 0.14), pt(g, 0.86)], fill=grid_col, width=lw_grid)

    # Vertical wellbore casing + shoe silhouette on left-background
    lw_well = max(2, int(ss * 0.024))
    d.line([pt(0.24, 0.14), pt(0.24, 0.80)], fill=(148, 163, 184, 90), width=lw_well)
    d.line([pt(0.32, 0.14), pt(0.32, 0.80)], fill=(148, 163, 184, 90), width=lw_well)
    # Casing shoe triangle (amber)
    d.polygon([pt(0.22, 0.78), pt(0.34, 0.78), pt(0.28, 0.86)], fill=(245, 158, 11, 220))

    # Leak-Off Test pressure curve: linear elastic build -> LOP bend -> shut-in drop
    curve_pts = [
        pt(0.14, 0.78),
        pt(0.26, 0.66),
        pt(0.40, 0.50),
        pt(0.54, 0.34),  # LOP inflection!
        pt(0.66, 0.25),
        pt(0.76, 0.24),
        pt(0.86, 0.31),
    ]
    lw_curve = max(4, int(ss * 0.048))
    d.line(curve_pts, fill=(20, 184, 166, 255), width=lw_curve, joint="curve")

    # Dashed straight extrapolation line after LOP
    d.line([pt(0.54, 0.34), pt(0.70, 0.16)], fill=(20, 184, 166, 130), width=max(2, int(ss * 0.018)))

    # Glowing LOP point marker
    lx, ly = pt(0.54, 0.34)
    r_outer = ss * 0.056
    r_inner = ss * 0.028
    d.ellipse([lx - r_outer, ly - r_outer, lx + r_outer, ly + r_outer], fill=(245, 158, 11, 255))
    d.ellipse([lx - r_inner, ly - r_inner, lx + r_inner, ly + r_inner], fill=(17, 19, 21, 255))

    return img.resize((size, size), Image.Resampling.LANCZOS)


svg_content = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect x="4" y="4" width="120" height="120" rx="26" fill="#111315" stroke="#14B8A6" stroke-opacity="0.45" stroke-width="3"/>
  <g stroke="#0D7377" stroke-opacity="0.38" stroke-width="1.5">
    <line x1="22" y1="40" x2="106" y2="40"/>
    <line x1="22" y1="64" x2="106" y2="64"/>
    <line x1="22" y1="88" x2="106" y2="88"/>
    <line x1="40" y1="22" x2="40" y2="106"/>
    <line x1="64" y1="22" x2="64" y2="106"/>
    <line x1="88" y1="22" x2="88" y2="106"/>
  </g>
  <line x1="36" y1="22" x2="36" y2="94" stroke="#94A3B8" stroke-opacity="0.45" stroke-width="3"/>
  <line x1="46" y1="22" x2="46" y2="94" stroke="#94A3B8" stroke-opacity="0.45" stroke-width="3"/>
  <polygon points="34,92 48,92 41,102" fill="#F59E0B"/>
  <line x1="68" y1="46" x2="84" y2="27" stroke="#14B8A6" stroke-opacity="0.55" stroke-width="2.5" stroke-dasharray="4 3"/>
  <polyline points="22,94 68,46 80,37 92,36 106,44" fill="none" stroke="#14B8A6" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="68" cy="46" r="8" fill="#F59E0B"/>
  <circle cx="68" cy="46" r="3.8" fill="#111315"/>
</svg>
"""

with open(os.path.join(OUT, "favicon.svg"), "w", encoding="utf-8", newline="\n") as f:
    f.write(svg_content)

render_icon(180, maskable=False).save(os.path.join(OUT, "apple-touch-icon.png"))
render_icon(192, maskable=False).save(os.path.join(OUT, "icon-192.png"))
render_icon(512, maskable=False).save(os.path.join(OUT, "icon-512.png"))
render_icon(512, maskable=True).save(os.path.join(OUT, "icon-maskable-512.png"))
print("GENERATED ALL LOT STUDIO PWA & ANDROID ICONS OK")
