import * as THREE from 'three';
import { clamp, mulberry32 } from './noise';

/**
 * Generates a tileable 512x512 painterly stratified sandstone/slate cliff texture.
 */
export function createRockStrataTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const fallback = new THREE.CanvasTexture(canvas);
    return fallback;
  }

  const rand = mulberry32(4109);

  // Base warm stone coat
  ctx.fillStyle = '#7e7365';
  ctx.fillRect(0, 0, size, size);

  // Horizontal sedimentary strata bands with wavy displacement
  const bands = 28;
  for (let b = 0; b < bands; b++) {
    const yBase = (b / bands) * size;
    const bandH = size / bands + (rand() * 8 - 3);
    const toneShift = (rand() - 0.5) * 34;
    const warmShift = (rand() - 0.5) * 18;
    const r = clamp(Math.round(132 + toneShift + warmShift), 60, 195);
    const g = clamp(Math.round(118 + toneShift + warmShift * 0.45), 55, 180);
    const bl = clamp(Math.round(101 + toneShift - warmShift * 0.4), 50, 165);

    ctx.fillStyle = `rgb(${r},${g},${bl})`;
    ctx.beginPath();
    const phase = rand() * Math.PI * 2;
    const phase2 = rand() * Math.PI * 2;
    const amp1 = 2.5 + rand() * 4.5;
    const amp2 = 1.2 + rand() * 2.5;

    ctx.moveTo(0, yBase);
    for (let x = 0; x <= size; x += 8) {
      const t = (x / size) * Math.PI * 2;
      const wy =
        yBase + Math.sin(t * 2 + phase) * amp1 + Math.sin(t * 5 + phase2) * amp2;
      ctx.lineTo(x, wy);
    }
    for (let x = size; x >= 0; x -= 8) {
      const t = (x / size) * Math.PI * 2;
      const wy =
        yBase +
        bandH +
        Math.sin(t * 2 + phase + 0.35) * amp1 +
        Math.sin(t * 5 + phase2 + 0.5) * amp2;
      ctx.lineTo(x, wy);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle dark bedding seam + sunlit upper lip
    ctx.strokeStyle = 'rgba(42, 34, 28, 0.38)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 8) {
      const t = (x / size) * Math.PI * 2;
      const wy =
        yBase + Math.sin(t * 2 + phase) * amp1 + Math.sin(t * 5 + phase2) * amp2;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(218, 200, 172, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 8) {
      const t = (x / size) * Math.PI * 2;
      const wy =
        yBase + 2.2 + Math.sin(t * 2 + phase) * amp1 + Math.sin(t * 5 + phase2) * amp2;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  // Painterly angular rock facets & vertical fissures (wrapped across edges)
  for (let i = 0; i < 160; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const w = 12 + rand() * 34;
    const h = 6 + rand() * 18;
    const isLight = rand() > 0.5;
    ctx.fillStyle = isLight
      ? `rgba(210, 192, 162, ${0.08 + rand() * 0.14})`
      : `rgba(38, 33, 30, ${0.12 + rand() * 0.18})`;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = cx + ox;
        const py = cy + oy;
        if (px < -48 || px > size + 48 || py < -48 || py > size + 48) continue;
        ctx.beginPath();
        ctx.moveTo(px - w * 0.5, py);
        ctx.lineTo(px - w * 0.12, py - h * 0.48);
        ctx.lineTo(px + w * 0.5, py - h * 0.12);
        ctx.lineTo(px + w * 0.22, py + h * 0.45);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Vertical fracture cracks
  for (let c = 0; c < 48; c++) {
    let x = rand() * size;
    let y = rand() * size;
    const steps = 6 + Math.floor(rand() * 10);
    ctx.strokeStyle = `rgba(32, 26, 22, ${0.22 + rand() * 0.28})`;
    ctx.lineWidth = 1.0 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < steps; s++) {
      x += (rand() - 0.5) * 14;
      y += 5 + rand() * 11;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a seamless 256x256 tileable multi-channel noise texture (R: smooth macro, G: crisp detail, B: ridged crackle).
 */
export function createTileableNoiseTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);

  // Tileable periodic trigonometric/hash noise
  const rand = mulberry32(9913);
  const grid1 = new Float32Array(16 * 16);
  const grid2 = new Float32Array(32 * 32);
  const grid3 = new Float32Array(64 * 64);
  for (let i = 0; i < grid1.length; i++) grid1[i] = rand();
  for (let i = 0; i < grid2.length; i++) grid2[i] = rand();
  for (let i = 0; i < grid3.length; i++) grid3[i] = rand();

  const samplePeriodic = (grid: Float32Array, n: number, u: number, v: number): number => {
    const gx = u * n;
    const gy = v * n;
    const x0 = Math.floor(gx) % n;
    const y0 = Math.floor(gy) % n;
    const x1 = (x0 + 1) % n;
    const y1 = (y0 + 1) % n;
    const fx = gx - Math.floor(gx);
    const fy = gy - Math.floor(gy);
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);

    const a = grid[y0 * n + x0];
    const b = grid[y0 * n + x1];
    const c = grid[y1 * n + x0];
    const d = grid[y1 * n + x1];
    return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n1 = samplePeriodic(grid1, 16, u, v);
      const n2 = samplePeriodic(grid2, 32, u, v);
      const n3 = samplePeriodic(grid3, 64, u, v);

      const macro = n1 * 0.62 + n2 * 0.28 + n3 * 0.1;
      const detail = n2 * 0.55 + n3 * 0.45;
      const ridged = 1 - Math.abs(n2 * 2 - 1);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(clamp(macro, 0, 1) * 255);
      data[idx + 1] = Math.round(clamp(detail, 0, 1) * 255);
      data[idx + 2] = Math.round(clamp(ridged * ridged, 0, 1) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a seamless 512x512 painterly stylized meadow grass texture with layered directional
 * grass tufts, shaded roots, sunlit blade tips, and subtle clover/wildflower accents.
 * Used via triplanar mapping for crisp close-up turf detail with zero extra geometry cost.
 */
export function createGrassMeadowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new THREE.CanvasTexture(canvas);
  }

  const rand = mulberry32(6143);

  // Rich shaded mossy turf base
  ctx.fillStyle = '#3b6428';
  ctx.fillRect(0, 0, size, size);

  // Soft mottled meadow depth & clover undertone patches (wrapped seamlessly)
  for (let i = 0; i < 140; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rad = 18 + rand() * 44;
    const bright = rand() > 0.48;
    const col = bright
      ? `rgba(116, 166, 56, ${0.08 + rand() * 0.11})`
      : `rgba(34, 66, 26, ${0.1 + rand() * 0.14})`;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = cx + ox;
        const py = cy + oy;
        if (px < -rad || px > size + rad || py < -rad || py > size + rad) continue;
        const grad = ctx.createRadialGradient(px, py, 2, px, py, rad);
        grad.addColorStop(0, col);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Helper to stamp a multi-blade painterly grass tuft wrapped across texture borders
  const stampTuft = (
    cx: number,
    cy: number,
    blades: number,
    bladeLen: number,
    bladeWidth: number,
    fillStyle: string
  ) => {
    const baseAngle = rand() * Math.PI * 2;
    const spread = 1.65 + rand() * 1.1;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = cx + ox;
        const py = cy + oy;
        if (px < -24 || px > size + 24 || py < -24 || py > size + 24) continue;
        ctx.fillStyle = fillStyle;
        for (let b = 0; b < blades; b++) {
          const frac = blades > 1 ? b / (blades - 1) - 0.5 : 0;
          const ang = baseAngle + frac * spread + (rand() - 0.5) * 0.25;
          const len = bladeLen * (0.72 + rand() * 0.52);
          const dx = Math.cos(ang);
          const dy = Math.sin(ang);
          const nx = -dy * bladeWidth;
          const ny = dx * bladeWidth;
          ctx.beginPath();
          ctx.moveTo(px - nx, py - ny);
          ctx.lineTo(px + nx, py + ny);
          ctx.lineTo(px + dx * len, py + dy * len);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  };

  // Pass 1: Dark shaded under-blades for crisp depth & root occlusion
  for (let i = 0; i < 620; i++) {
    const shade = Math.floor(rand() * 24);
    stampTuft(
      rand() * size,
      rand() * size,
      3 + Math.floor(rand() * 3),
      7 + rand() * 9,
      1.6 + rand() * 1.2,
      `rgba(${28 + shade}, ${58 + shade}, ${22 + Math.floor(shade * 0.6)}, 0.72)`
    );
  }

  // Pass 2: Mid-tone emerald blades
  for (let i = 0; i < 720; i++) {
    const r = 64 + Math.floor(rand() * 32);
    const g = 118 + Math.floor(rand() * 38);
    const b = 36 + Math.floor(rand() * 18);
    stampTuft(
      rand() * size,
      rand() * size,
      3 + Math.floor(rand() * 3),
      6 + rand() * 9,
      1.3 + rand() * 1.1,
      `rgba(${r}, ${g}, ${b}, 0.78)`
    );
  }

  // Pass 3: Sunlit lime-gold blade tips catching light
  for (let i = 0; i < 420; i++) {
    const r = 128 + Math.floor(rand() * 44);
    const g = 176 + Math.floor(rand() * 38);
    const b = 52 + Math.floor(rand() * 26);
    stampTuft(
      rand() * size,
      rand() * size,
      2 + Math.floor(rand() * 3),
      5 + rand() * 7.5,
      1.0 + rand() * 0.85,
      `rgba(${r}, ${g}, ${b}, 0.72)`
    );
  }

  // Pass 4: Sparse, delicate meadow wildflower & clover flecks
  for (let i = 0; i < 65; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rad = 1.3 + rand() * 1.6;
    const isGold = rand() > 0.35;
    ctx.fillStyle = isGold ? 'rgba(242, 214, 96, 0.78)' : 'rgba(244, 248, 232, 0.72)';
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = cx + ox;
        const py = cy + oy;
        if (px < -4 || px > size + 4 || py < -4 || py > size + 4) continue;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

