import * as THREE from 'three';

/**
 * Generates crisp zero-network procedural CanvasTexture assets for
 * realistic 3D instrumentation, diamond-plate steel deck, and rock grain.
 */
export function createGaugeDialTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8f7f3';
  ctx.fillRect(0, 0, 512, 512);

  // Outer brass-steel ring shadow
  ctx.beginPath();
  ctx.arc(256, 256, 240, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#1e293b';
  ctx.stroke();

  // Safe emerald arc & danger vermilion arc
  ctx.beginPath();
  ctx.arc(256, 256, 198, Math.PI * 0.75, Math.PI * 1.85);
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#0f7a4d';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 256, 198, Math.PI * 1.85, Math.PI * 2.25);
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#d64218';
  ctx.stroke();

  // Graduated ticks + numeric labels (0 .. 3000 psi)
  for (let i = 0; i <= 30; i++) {
    const frac = i / 30;
    const ang = Math.PI * 0.75 + frac * Math.PI * 1.5;
    const isMajor = i % 5 === 0;
    const r0 = isMajor ? 168 : 182;
    const r1 = 196;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(ang) * r0, 256 + Math.sin(ang) * r0);
    ctx.lineTo(256 + Math.cos(ang) * r1, 256 + Math.sin(ang) * r1);
    ctx.lineWidth = isMajor ? 6 : 2.5;
    ctx.strokeStyle = '#14181f';
    ctx.stroke();

    if (isMajor) {
      const val = i * 100;
      ctx.font = 'bold 28px monospace';
      ctx.fillStyle = '#14181f';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(val), 256 + Math.cos(ang) * 136, 256 + Math.sin(ang) * 136);
    }
  }

  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = '#0f2438';
  ctx.textAlign = 'center';
  ctx.fillText('SPP / LOT', 256, 336);
  ctx.font = 'bold 22px monospace';
  ctx.fillStyle = '#d64218';
  ctx.fillText('PSI', 256, 368);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createKoomeyFaceplateTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0f2438';
  ctx.fillRect(0, 0, 512, 384);

  // Inner brushed aluminum frame
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 484, 356);

  // Top header band
  ctx.fillStyle = '#f97316';
  ctx.fillRect(22, 22, 468, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BOP CONTROL — KOOMEY 3000 PSI', 256, 46);

  // OPEN / CLOSE indicator headers
  ctx.font = 'bold 22px monospace';
  ctx.fillStyle = '#4ade80';
  ctx.fillText('OPEN', 132, 118);
  ctx.fillStyle = '#f87171';
  ctx.fillText('CLOSE', 380, 118);

  // Control section dividers
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(256, 86);
  ctx.lineTo(256, 350);
  ctx.stroke();

  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('ANNULAR BOP', 132, 270);
  ctx.fillText('PIPE RAMS', 380, 270);

  ctx.font = '15px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('REG: 1500 PSI  •  ACC: 3000 PSI', 256, 336);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  // Match Blender's -Y facing UV quad winding so text reads cleanly left-to-right
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.x = -1;
  tex.offset.x = 1;
  tex.needsUpdate = true;
  return tex;
}

export function createDiamondPlateTexture(darkMode: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = darkMode ? '#1e2636' : '#cfc9bc';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle steel plate grid seam
  ctx.strokeStyle = darkMode ? 'rgba(148,163,184,0.16)' : 'rgba(20,24,31,0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 254);

  // Repeating alternating diamond tread lugs
  ctx.fillStyle = darkMode ? 'rgba(226,232,240,0.10)' : 'rgba(20,24,31,0.09)';
  const step = 32;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      ctx.save();
      ctx.translate(x + 16, y + 16);
      ctx.rotate(((x + y) / step) % 2 === 0 ? Math.PI * 0.25 : -Math.PI * 0.25);
      ctx.fillRect(-7, -2.5, 14, 5);
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRockBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal sedimentary bedding striations
  for (let y = 0; y < 256; y += 2) {
    const shade = 110 + Math.round(Math.sin(y * 0.21) * 18 + Math.cos(y * 0.67) * 12);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 256, 2);
  }
  // Fine deterministic mineral grain
  for (let i = 0; i < 650; i++) {
    const px = (i * 73) % 256;
    const py = (i * 139) % 256;
    const s = 92 + ((i * 29) % 72);
    ctx.fillStyle = `rgb(${s},${s},${s})`;
    ctx.fillRect(px, py, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.needsUpdate = true;
  return tex;
}
