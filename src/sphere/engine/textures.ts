import * as THREE from 'three';
import { clamp, mulberry32 } from './noise';

/**
 * Generates a tileable 512x512 weathered coastal grey granite cliff & boulder texture.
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

  // Base cool weathered granite grey coat
  ctx.fillStyle = '#737982';
  ctx.fillRect(0, 0, size, size);

  // Horizontal fractured granite ledges & strata bands with cool slate-to-silver variation
  const bands = 28;
  for (let b = 0; b < bands; b++) {
    const yBase = (b / bands) * size;
    const bandH = size / bands + (rand() * 8 - 3);
    const toneShift = (rand() - 0.5) * 40;
    const coolShift = (rand() - 0.5) * 10;
    const r = clamp(Math.round(114 + toneShift - coolShift * 0.35), 54, 186);
    const g = clamp(Math.round(119 + toneShift), 58, 192);
    const bl = clamp(Math.round(126 + toneShift + coolShift * 0.45), 62, 200);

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

    // Crisp dark charcoal-slate bedding seam + pale silver-grey upper ridge highlight
    ctx.strokeStyle = 'rgba(26, 31, 38, 0.44)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 8) {
      const t = (x / size) * Math.PI * 2;
      const wy =
        yBase + Math.sin(t * 2 + phase) * amp1 + Math.sin(t * 5 + phase2) * amp2;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(206, 214, 224, 0.28)';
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

  // Angular sculpted granite planes & weathered mineral grain (wrapped seamlessly)
  for (let i = 0; i < 190; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const w = 12 + rand() * 34;
    const h = 6 + rand() * 18;
    const isLight = rand() > 0.48;
    ctx.fillStyle = isLight
      ? `rgba(204, 212, 222, ${0.09 + rand() * 0.16})`
      : `rgba(30, 35, 42, ${0.13 + rand() * 0.19})`;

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

  // Fine speckled granite quartz/mica mineral grain
  for (let m = 0; m < 420; m++) {
    const mx = rand() * size;
    const my = rand() * size;
    const rad = 0.8 + rand() * 1.6;
    ctx.fillStyle =
      rand() > 0.45
        ? `rgba(218, 224, 232, ${0.1 + rand() * 0.16})`
        : `rgba(28, 32, 38, ${0.12 + rand() * 0.18})`;
    ctx.beginPath();
    ctx.arc(mx, my, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vertical slate fracture cracks
  for (let c = 0; c < 54; c++) {
    let x = rand() * size;
    let y = rand() * size;
    const steps = 6 + Math.floor(rand() * 10);
    ctx.strokeStyle = `rgba(22, 26, 33, ${0.24 + rand() * 0.3})`;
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
 * Generates a seamless 512x512 lush velvety meadow grass texture with fine organic
 * layered micro-blades, shaded clover depth, warm sunlit meadow tips, and soft moss patches.
 * Used via triplanar mapping for rich close-up natural grass detail.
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

  // Rich velvety emerald-meadow base
  ctx.fillStyle = '#3d6d23';
  ctx.fillRect(0, 0, size, size);

  // Soft sunlit golden-meadow & shaded clover patches (wrapped seamlessly)
  for (let i = 0; i < 180; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rad = 16 + rand() * 48;
    const tone = rand();
    const col =
      tone > 0.52
        ? `rgba(134, 178, 52, ${0.09 + rand() * 0.12})`
        : tone > 0.22
          ? `rgba(74, 132, 36, ${0.09 + rand() * 0.11})`
          : `rgba(28, 62, 20, ${0.11 + rand() * 0.14})`;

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

  // Helper to stamp a fine multi-blade curved grass micro-tuft wrapped across texture borders
  const stampTuft = (
    cx: number,
    cy: number,
    blades: number,
    bladeLen: number,
    bladeWidth: number,
    fillStyle: string
  ) => {
    const baseAngle = rand() * Math.PI * 2;
    const spread = 1.45 + rand() * 1.15;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = cx + ox;
        const py = cy + oy;
        if (px < -18 || px > size + 18 || py < -18 || py > size + 18) continue;
        ctx.fillStyle = fillStyle;
        for (let b = 0; b < blades; b++) {
          const frac = blades > 1 ? b / (blades - 1) - 0.5 : 0;
          const ang = baseAngle + frac * spread + (rand() - 0.5) * 0.3;
          const len = bladeLen * (0.68 + rand() * 0.55);
          const dx = Math.cos(ang);
          const dy = Math.sin(ang);
          const nx = -dy * bladeWidth;
          const ny = dx * bladeWidth;
          const curve = (rand() - 0.5) * 2.2;
          ctx.beginPath();
          ctx.moveTo(px - nx, py - ny);
          ctx.lineTo(px + nx, py + ny);
          ctx.lineTo(px + dx * len - dy * curve, py + dy * len + dx * curve);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  };

  // Pass 1: Shaded deep-root under-blades for velvety ground occlusion
  for (let i = 0; i < 950; i++) {
    const shade = Math.floor(rand() * 20);
    stampTuft(
      rand() * size,
      rand() * size,
      3 + Math.floor(rand() * 3),
      4.5 + rand() * 6.5,
      1.0 + rand() * 0.75,
      `rgba(${24 + shade}, ${58 + shade}, ${18 + Math.floor(shade * 0.5)}, 0.68)`
    );
  }

  // Pass 2: Dense mid-tone natural meadow blades
  for (let i = 0; i < 1250; i++) {
    const r = 64 + Math.floor(rand() * 34);
    const g = 120 + Math.floor(rand() * 38);
    const b = 30 + Math.floor(rand() * 18);
    stampTuft(
      rand() * size,
      rand() * size,
      3 + Math.floor(rand() * 3),
      4.2 + rand() * 6.2,
      0.85 + rand() * 0.65,
      `rgba(${r}, ${g}, ${b}, 0.74)`
    );
  }

  // Pass 3: Warm sunlit emerald-gold fine tips catching sunlight
  for (let i = 0; i < 780; i++) {
    const r = 132 + Math.floor(rand() * 44);
    const g = 178 + Math.floor(rand() * 36);
    const b = 46 + Math.floor(rand() * 24);
    stampTuft(
      rand() * size,
      rand() * size,
      2 + Math.floor(rand() * 3),
      3.8 + rand() * 5.2,
      0.65 + rand() * 0.52,
      `rgba(${r}, ${g}, ${b}, 0.66)`
    );
  }

  // Pass 4: Subtle tiny clover & meadow blossom specks
  for (let i = 0; i < 55; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rad = 0.9 + rand() * 1.1;
    const pick = rand();
    ctx.fillStyle =
      pick > 0.45
        ? 'rgba(248, 250, 238, 0.58)'
        : pick > 0.16
          ? 'rgba(246, 218, 92, 0.60)'
          : 'rgba(164, 206, 248, 0.52)';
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

/**
 * Generates a soft feathered 256x256 mist puff texture for subtle low-lying tree fog wisps.
 * Strictly fades to zero alpha well before the borders so individual planes never show seams.
 */
export function createSoftMistWispTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const rand = mulberry32(8429);
    const puffs = [
      { x: 0.5, y: 0.5, r: 0.42, a: 0.55 },
      { x: 0.34, y: 0.48, r: 0.30, a: 0.42 },
      { x: 0.66, y: 0.52, r: 0.30, a: 0.42 },
      { x: 0.46, y: 0.37, r: 0.24, a: 0.32 },
      { x: 0.56, y: 0.62, r: 0.25, a: 0.30 },
    ];
    for (let i = 0; i < 6; i++) {
      puffs.push({
        x: 0.32 + rand() * 0.36,
        y: 0.34 + rand() * 0.32,
        r: 0.16 + rand() * 0.14,
        a: 0.18 + rand() * 0.16,
      });
    }
    for (const p of puffs) {
      const cx = p.x * size;
      const cy = p.y * size;
      const rad = p.r * size;
      const grad = ctx.createRadialGradient(cx, cy, rad * 0.04, cx, cy, rad);
      grad.addColorStop(0.0, `rgba(232, 242, 248, ${p.a})`);
      grad.addColorStop(0.45, `rgba(224, 236, 244, ${p.a * 0.48})`);
      grad.addColorStop(0.82, `rgba(218, 232, 242, ${p.a * 0.12})`);
      grad.addColorStop(1.0, 'rgba(218, 232, 242, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}


