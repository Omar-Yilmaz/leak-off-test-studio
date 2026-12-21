import * as THREE from 'three';

/**
 * Generates crisp zero-network procedural PBR CanvasTexture sets for
 * realistic instrumentation, weathered industrial steel, woven FRC coveralls,
 * diamond-plate rig flooring, and stratified sedimentary rock.
 */

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

function hash2d(x: number, y: number, seed = 1): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

export function createIndustrialPaintTextures(baseHex: string, seed = 1): PbrTextureSet {
  const size = 256;
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const rCtx = cRough.getContext('2d')!;
  rCtx.fillStyle = '#686868';
  rCtx.fillRect(0, 0, size, size);

  // Subtle brushed metal streaks + oil-dust mottling
  for (let y = 0; y < size; y += 2) {
    const streak = hash2d(1, y, seed);
    ctx.fillStyle = streak > 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.042)';
    ctx.fillRect(0, y, size, 2);
    const bv = 116 + Math.round(streak * 26);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, size, 2);
    const rv = 88 + Math.round((1 - streak) * 58);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(0, y, size, 2);
  }
  for (let i = 0; i < 420; i++) {
    const px = Math.floor(hash2d(i, 3, seed) * size);
    const py = Math.floor(hash2d(3, i, seed) * size);
    const rad = 2 + Math.floor(hash2d(i, i, seed) * 14);
    const dark = hash2d(i, 9, seed) > 0.45;
    ctx.fillStyle = dark ? 'rgba(15,18,22,0.03)' : 'rgba(255,248,235,0.025)';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  return { map, bumpMap, roughnessMap };
}

export function createFabricCoverallTextures(baseHex: string, seed = 2): PbrTextureSet {
  const size = 128;
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Diagonal cotton twill weave
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const twill = ((x + y) % 8 === 0) ? 1 : 0;
      const noise = (hash2d(x, y, seed) - 0.5) * 0.05;
      ctx.fillStyle = twill ? 'rgba(255,255,255,0.045)' : noise > 0 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.01)';
      ctx.fillRect(x, y, 2, 2);
      const bv = twill ? 148 : 114;
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, 2, 2);
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 4);

  return { map, bumpMap };
}

export function createSedimentaryRockTextures(layer: 'shale' | 'sandstone' | 'limestone' | 'cement'): PbrTextureSet {
  const size = 256;
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext('2d')!;

  const palette = {
    shale: ['#3d3c39', '#4c4943', '#2e2d2b'],
    sandstone: ['#b88d58', '#a07645', '#cc9f67'],
    limestone: ['#7d8586', '#949b99', '#676f71'],
    cement: ['#9ea2a4', '#b4b8ba', '#8a8e91'],
  }[layer];

  ctx.fillStyle = palette[0];
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Horizontal bedding planes
  const bandStep = layer === 'shale' ? 4 : layer === 'sandstone' ? 8 : 12;
  for (let y = 0; y < size; y += bandStep) {
    const h = hash2d(y, 5, layer.length * 13);
    ctx.fillStyle = h > 0.5 ? palette[1] : palette[2];
    ctx.globalAlpha = 0.45 + h * 0.25;
    ctx.fillRect(0, y, size, bandStep);
    const bv = 90 + Math.round(h * 75);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, size, bandStep);
  }
  ctx.globalAlpha = 1;

  // Mineral grain speckles
  for (let i = 0; i < 900; i++) {
    const px = Math.floor(hash2d(i, 11, layer.length) * size);
    const py = Math.floor(hash2d(17, i, layer.length) * size);
    const sz = layer === 'cement' ? 2 : 1 + Math.floor(hash2d(i, i, 7) * 3);
    ctx.fillStyle = hash2d(i, 21, 3) > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(px, py, sz, sz);
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);

  return { map, bumpMap };
}

export function createGaugeDialTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8f7f3';
  ctx.fillRect(0, 0, 512, 512);

  ctx.beginPath();
  ctx.arc(256, 256, 240, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#1e293b';
  ctx.stroke();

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
      ctx.font = 'bold 28px monospace';
      ctx.fillStyle = '#14181f';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i * 100), 256 + Math.cos(ang) * 136, 256 + Math.sin(ang) * 136);
    }
  }

  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = '#0d7377';
  ctx.textAlign = 'center';
  ctx.fillText('SPP / LOT', 256, 336);
  ctx.font = 'bold 22px monospace';
  ctx.fillStyle = '#c81e1e';
  ctx.fillText('PSI', 256, 368);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  // glTF UV origin is top-left (V flipped on Blender export)
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

export function createKoomeyFaceplateTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#111315';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#3d444d';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 484, 356);

  ctx.fillStyle = '#0d7377';
  ctx.fillRect(20, 20, 472, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BOP CONTROL — KOOMEY 3000 PSI', 256, 41);

  // Station titles cleanly at the top of each column (ZERO overlap with LEDs or levers!)
  ctx.font = 'bold 19px sans-serif';
  ctx.fillStyle = '#f1f0f3';
  ctx.fillText('ANNULAR BOP', 131, 84);
  ctx.fillText('PIPE RAMS', 381, 84);

  // Pilot status labels directly above recessed LED bezels
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = '#10b981';
  ctx.fillText('OPEN', 131, 112);
  ctx.fillStyle = '#ef4444';
  ctx.fillText('CLOSE', 381, 112);

  // Center column divider
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(256, 72);
  ctx.lineTo(256, 328);
  ctx.stroke();

  // Pilot light recessed bezel rings matching physical LEDs at z=1.52 (py=144)
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(131, 144, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(381, 144, 17, 0, Math.PI * 2); ctx.stroke();

  // Dedicated selector gate slots centered at py=252 matching dual boots at z=1.34
  for (const cx of [131, 381]) {
    ctx.fillStyle = '#07090b';
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 11, 210, 22, 84, 10);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#10b981';
    ctx.fillText('OPEN', cx, 194);
    ctx.fillStyle = '#ef4444';
    ctx.fillText('CLOSE', cx, 310);
  }

  // Bottom regulator/accumulator pressure readout bar
  ctx.font = '14px monospace';
  ctx.fillStyle = '#14b8a6';
  ctx.fillText('REG: 1500 PSI  •  ACC: 3000 PSI', 256, 352);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  // glTF UV origin is top-left (V flipped on Blender export) -> flipY=false reads upright L-to-R!
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

export function createDiamondPlateTexture(darkMode: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = darkMode ? '#1e2228' : '#d2cec4';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = darkMode ? 'rgba(170,171,174,0.16)' : 'rgba(26,28,30,0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 254);

  ctx.fillStyle = darkMode ? 'rgba(226,232,240,0.12)' : 'rgba(20,24,31,0.10)';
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
