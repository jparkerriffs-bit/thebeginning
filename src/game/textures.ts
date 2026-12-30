import * as THREE from 'three';

/**
 * Seeded PRNG so all procedural textures are deterministic and crisp.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a tileable painterly grass turf texture for walkable 3D terrain planes.
 */
export function createGrassTexture(
  variant: 'meadow' | 'plateau' | 'terrace',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(
    variant === 'meadow' ? 101 : variant === 'plateau' ? 202 : 303,
  );

  const palettes = {
    meadow: {
      base: '#476e37',
      patchA: '#3b5f2e',
      patchB: '#557e42',
      bladeLight: '#69924e',
      bladeDark: '#2e4d25',
      flower: '#d4c377',
    },
    plateau: {
      base: '#53783c',
      patchA: '#476a32',
      patchB: '#628848',
      bladeLight: '#769b57',
      bladeDark: '#385628',
      flower: '#decb86',
    },
    terrace: {
      base: '#41663a',
      patchA: '#365831',
      patchB: '#4f7646',
      bladeLight: '#608955',
      bladeDark: '#2a4727',
      flower: '#c2cf9c',
    },
  };
  const pal = palettes[variant];

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, size, size);

  // Soft painterly patches wrapped seamlessly at edges
  for (let i = 0; i < 95; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 24 + rand() * 58;
    const color = rand() > 0.5 ? pal.patchA : pal.patchB;
    ctx.globalAlpha = 0.22 + rand() * 0.18;
    ctx.fillStyle = color;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Stylized grass blade tufts
  ctx.globalAlpha = 1;
  for (let i = 0; i < 1400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 8;
    const lean = (rand() - 0.5) * 4;
    ctx.strokeStyle = rand() > 0.45 ? pal.bladeLight : pal.bladeDark;
    ctx.globalAlpha = 0.28 + rand() * 0.32;
    ctx.lineWidth = 1.2 + rand() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + lean, y - len);
    ctx.stroke();
  }

  // Sparse sunlit meadow specks
  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = pal.flower;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(x, y, 2.5, 2.5);
  }
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Generates chiseled flagstone ramp texture with worn central trail.
 */
export function createRampStoneTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(404);

  // Mortar base
  ctx.fillStyle = '#534f47';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  const stoneColors = ['#8c867a', '#999284', '#7f7a6f', '#a29b8d', '#868075'];

  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + 3;
      const y = r * rowH + 3;
      const w = colW - 6;
      const h = rowH - 6;

      ctx.fillStyle = stoneColors[Math.floor(rand() * stoneColors.length)];
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();

      // Subtle bevel highlight on top-left
      ctx.strokeStyle = 'rgba(255,250,235,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + h - 4);
      ctx.lineTo(x + 4, y + 4);
      ctx.lineTo(x + w - 4, y + 4);
      ctx.stroke();

      // Subtle shadow along bottom-right
      ctx.strokeStyle = 'rgba(28,24,18,0.28)';
      ctx.beginPath();
      ctx.moveTo(x + w - 4, y + 4);
      ctx.lineTo(x + w - 4, y + h - 4);
      ctx.lineTo(x + 4, y + h - 4);
      ctx.stroke();
    }
  }

  // Fine mineral grain
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(20,18,14,0.12)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Generates layered sedimentary cliff & earth strata texture for terrain skirts.
 */
export function createCliffTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(505);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#4f6d3b'); // overhanging turf lip
  grad.addColorStop(0.11, '#6c5a44');
  grad.addColorStop(0.32, '#7d6e5c');
  grad.addColorStop(0.62, '#695f55');
  grad.addColorStop(1.0, '#4a4540');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Horizontal geological strata bands
  for (let i = 0; i < 28; i++) {
    const y = 44 + rand() * (size - 60);
    const h = 4 + rand() * 16;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(195,180,158,0.12)' : 'rgba(32,26,20,0.18)';
    ctx.fillRect(0, y, size, h);
  }

  // Vertical rock fissures
  for (let i = 0; i < 55; i++) {
    const x = rand() * size;
    const y = 40 + rand() * (size - 80);
    const h = 35 + rand() * 140;
    ctx.strokeStyle = 'rgba(24,20,16,0.28)';
    ctx.lineWidth = 1.5 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 14, y + h);
    ctx.stroke();
  }

  // Mossy grass overhang along top edge
  for (let x = 0; x < size; x += 8) {
    const drop = 16 + rand() * 22;
    ctx.fillStyle = rand() > 0.5 ? '#4c703b' : '#5e8548';
    ctx.fillRect(x, 0, 9, drop);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Generates subtle coastal water surface normal/color ripple texture.
 */
export function createWaterTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(606);

  ctx.fillStyle = '#163e56';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 220; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 18 + rand() * 54;
    const h = 3 + rand() * 6;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(92, 162, 194, 0.14)' : 'rgba(10, 32, 48, 0.28)';
    for (const ox of [-size, 0, size]) {
      ctx.beginPath();
      ctx.ellipse(x + ox, y, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 16);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Generates golden layered straw thatch texture for the conical Hut roofs,
 * matching the warm textured straw bundles in the reference artwork.
 */
export function createHutThatchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(707);

  // Warm golden-ochre base gradient (darker near eaves, brighter near crown)
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#c89b4b');
  grad.addColorStop(0.5, '#b68639');
  grad.addColorStop(1, '#8c6124');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Horizontal layered thatch tier shadow bands
  for (let row = 0; row < 6; row++) {
    const y = (row / 6) * size;
    ctx.fillStyle = 'rgba(54, 34, 10, 0.24)';
    ctx.fillRect(0, y + 66, size, 12);
    ctx.fillStyle = 'rgba(240, 206, 126, 0.14)';
    ctx.fillRect(0, y + 4, size, 8);
  }

  // Dense vertical straw stalks
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 14 + rand() * 38;
    const w = 1 + rand() * 1.8;
    const tone = rand();
    ctx.fillStyle =
      tone > 0.65
        ? 'rgba(232, 194, 110, 0.42)'
        : tone > 0.3
          ? 'rgba(155, 109, 44, 0.38)'
          : 'rgba(68, 44, 15, 0.38)';
    ctx.fillRect(x, y, w, h);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(3, 1);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Generates weathered vertical timber planks over a lower stone masonry skirt,
 * adorned with painted cobalt-blue tribal runes matching the reference Hut.
 */
export function createHutWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(808);

  // Weathered timber plank base
  ctx.fillStyle = '#7e6040';
  ctx.fillRect(0, 0, width, height);

  const plankCount = 24;
  const plankW = width / plankCount;
  const plankColors = ['#856645', '#785b3d', '#8e6e4b', '#6f5337', '#7f6242'];

  for (let i = 0; i < plankCount; i++) {
    const x = i * plankW;
    ctx.fillStyle = plankColors[Math.floor(rand() * plankColors.length)];
    ctx.fillRect(x + 1, 0, plankW - 2, height * 0.72);

    // Subtle vertical wood grain
    for (let g = 0; g < 6; g++) {
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(255,235,200,0.06)' : 'rgba(30,20,10,0.12)';
      ctx.fillRect(x + 2 + rand() * (plankW - 4), 0, 1.5, height * 0.72);
    }

    // Plank seam
    ctx.fillStyle = 'rgba(28, 19, 11, 0.58)';
    ctx.fillRect(x, 0, 2, height * 0.72);
  }

  // Painted cobalt-blue tribal runes & diamonds along mid-wall
  ctx.strokeStyle = '#25659f';
  ctx.fillStyle = '#25659f';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const runeSlots = 8;
  for (let r = 0; r < runeSlots; r++) {
    const cx = (r + 0.5) * (width / runeSlots);
    const cy = height * 0.42;

    if (r % 3 === 0) {
      // Spiral/hook tribal glyph
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 11, 0.2, Math.PI * 1.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 12);
      ctx.lineTo(cx + 10, cy - 12);
      ctx.stroke();
    } else if (r % 3 === 1) {
      // Hollow tribal diamond
      ctx.beginPath();
      ctx.moveTo(cx, cy - 15);
      ctx.lineTo(cx + 10, cy);
      ctx.lineTo(cx, cy + 15);
      ctx.lineTo(cx - 10, cy);
      ctx.closePath();
      ctx.stroke();
    } else {
      // Twin chevron / rune staff
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 14);
      ctx.lineTo(cx + 7, cy - 2);
      ctx.lineTo(cx - 6, cy + 14);
      ctx.stroke();
      ctx.fillRect(cx + 5, cy + 6, 5, 5);
    }
  }

  // Small blue diamond accents near top eaves
  for (let d = 0; d < 12; d++) {
    const dx = (d + 0.5) * (width / 12);
    const dy = height * 0.14;
    ctx.beginPath();
    ctx.moveTo(dx, dy - 7);
    ctx.lineTo(dx + 5, dy);
    ctx.lineTo(dx, dy + 7);
    ctx.lineTo(dx - 5, dy);
    ctx.closePath();
    ctx.fill();
  }

  // Lower cobbled stone masonry foundation band (bottom 28%)
  const stoneTop = Math.floor(height * 0.72);
  ctx.fillStyle = '#473c32';
  ctx.fillRect(0, stoneTop, width, height - stoneTop);

  const stoneRows = 3;
  const rowH = (height - stoneTop) / stoneRows;
  const stoneShades = ['#7d6f5d', '#6f6252', '#8a7b68', '#65594a'];
  for (let sr = 0; sr < stoneRows; sr++) {
    const cols = 12;
    const colW = width / cols;
    const shift = (sr % 2) * (colW * 0.5);
    for (let sc = -1; sc <= cols; sc++) {
      const sx = sc * colW + shift + 2;
      const sy = stoneTop + sr * rowH + 2;
      ctx.fillStyle = stoneShades[Math.floor(rand() * stoneShades.length)];
      ctx.beginPath();
      ctx.roundRect(sx, sy, colW - 4, rowH - 4, 4);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Generates the outer sloped palisade log-fence texture for Team 1's Level 1 Hut:
 * closely spaced vertical weathered bamboo/timber stakes against dark mahogany
 * backing, bound by two dark horizontal cross-lashings.
 */
export function createLevel1PalisadeTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(911);

  // Deep reddish-umber backing between logs (matches reference dark red-brown gaps)
  ctx.fillStyle = '#2d120a';
  ctx.fillRect(0, 0, width, height);

  const logCount = 12;
  const pitch = width / logCount;
  for (let i = 0; i < logCount; i++) {
    const x = i * pitch;
    const logW = pitch * 0.64;
    const ox = x + (pitch - logW) * 0.5;
    const toneShift = (rand() - 0.5) * 18;

    // Cylindrical weathered olive-tan timber shading across each vertical log
    const grad = ctx.createLinearGradient(ox, 0, ox + logW, 0);
    grad.addColorStop(0.0, '#2c180d');
    grad.addColorStop(
      0.24,
      `rgb(${Math.round(138 + toneShift)}, ${Math.round(118 + toneShift * 0.8)}, ${Math.round(82 + toneShift * 0.6)})`,
    );
    grad.addColorStop(
      0.52,
      `rgb(${Math.round(172 + toneShift)}, ${Math.round(150 + toneShift * 0.8)}, ${Math.round(108 + toneShift * 0.6)})`,
    );
    grad.addColorStop(
      0.78,
      `rgb(${Math.round(102 + toneShift * 0.7)}, ${Math.round(84 + toneShift * 0.6)}, ${Math.round(56 + toneShift * 0.4)})`,
    );
    grad.addColorStop(1.0, '#261209');
    ctx.fillStyle = grad;
    ctx.fillRect(ox, 4, logW, height - 8);

    // Subtle vertical bark grain & knots
    for (let g = 0; g < 6; g++) {
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(245, 228, 192, 0.14)' : 'rgba(28, 14, 7, 0.28)';
      ctx.fillRect(ox + 3 + rand() * (logW - 6), 6, 1.8, height - 12);
    }

    // Dark shadow under upper lip & bottom ground stain
    const vGrad = ctx.createLinearGradient(0, 0, 0, height);
    vGrad.addColorStop(0.0, 'rgba(34, 12, 6, 0.62)');
    vGrad.addColorStop(0.14, 'rgba(34, 12, 6, 0.0)');
    vGrad.addColorStop(0.84, 'rgba(24, 10, 5, 0.0)');
    vGrad.addColorStop(1.0, 'rgba(18, 8, 4, 0.65)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(ox, 0, logW, height);
  }

  // Two dark horizontal wooden/rope binding rails running across all logs
  for (const bandY of [height * 0.24, height * 0.78]) {
    ctx.fillStyle = '#23120b';
    ctx.fillRect(0, bandY - 12, width, 24);
    ctx.fillStyle = '#4e3522';
    ctx.fillRect(0, bandY - 7, width, 10);
    ctx.fillStyle = 'rgba(195, 168, 126, 0.24)';
    ctx.fillRect(0, bandY - 6, width, 3);
    // Individual cross-lashings on each stake
    for (let i = 0; i < logCount; i++) {
      const cx = (i + 0.5) * pitch;
      ctx.strokeStyle = '#1d0e08';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 8, bandY - 11);
      ctx.lineTo(cx + 8, bandY + 11);
      ctx.moveTo(cx + 8, bandY - 11);
      ctx.lineTo(cx - 8, bandY + 11);
      ctx.stroke();
    }
  }

  // Dark burgundy-timber top rim edge
  ctx.fillStyle = '#39150c';
  ctx.fillRect(0, 0, width, 10);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Generates the 6-panel hexagonal lower wall texture for Team 1's Level 1 Hut:
 * - Face 0 (Front +Z): Tall dark doorway framed by weathered bark-timber posts
 * - Faces 1, 2, 4, 5 (Diagonal flanks): Glowing cobalt-blue pointed gothic arches
 *   with pale tribal diamond tracery
 * - Face 3 (Back -Z): Dark diamond/almond tribal emblem vent
 */
export function createLevel1LowerWallTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 768;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(912);

  // Base weathered tan-bark timber walls
  ctx.fillStyle = '#6f5c44';
  ctx.fillRect(0, 0, width, height);

  // Dense rough vertical bark/timber slats
  const slatCount = 48;
  const slatW = width / slatCount;
  const shades = ['#7d6a4f', '#68563f', '#89765a', '#5c4b36', '#746148'];
  for (let i = 0; i < slatCount; i++) {
    const x = i * slatW;
    ctx.fillStyle = shades[Math.floor(rand() * shades.length)];
    ctx.fillRect(x + 1, 0, slatW - 2, height);
    ctx.fillStyle = 'rgba(24, 18, 12, 0.52)';
    ctx.fillRect(x, 0, 2, height);
    for (let g = 0; g < 5; g++) {
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(235, 215, 178, 0.12)' : 'rgba(20, 14, 9, 0.22)';
      ctx.fillRect(x + 2 + rand() * (slatW - 4), 0, 1.5, height);
    }
  }

  // Dark shadowed upper collar & ground weathering
  const topShadow = ctx.createLinearGradient(0, 0, 0, height);
  topShadow.addColorStop(0.0, 'rgba(18, 13, 10, 0.72)');
  topShadow.addColorStop(0.22, 'rgba(18, 13, 10, 0.08)');
  topShadow.addColorStop(0.85, 'rgba(20, 14, 10, 0.06)');
  topShadow.addColorStop(1.0, 'rgba(18, 12, 8, 0.55)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, width, height);

  const faceW = width / 6;

  // Draw the 6 distinct hexagonal wall faces
  for (let face = 0; face < 6; face++) {
    const fx = face * faceW;
    const cx = fx + faceW * 0.5;

    // Subtle dark vertical corner beam framing each hexagonal edge
    ctx.fillStyle = 'rgba(30, 18, 12, 0.55)';
    ctx.fillRect(fx, 0, 5, height);
    ctx.fillRect(fx + faceW - 5, 0, 5, height);

    if (face === 0) {
      // FRONT (+Z): Tall dark arched doorway with warm timber trim
      ctx.fillStyle = '#120d0a';
      ctx.beginPath();
      ctx.moveTo(cx - faceW * 0.28, height);
      ctx.lineTo(cx - faceW * 0.22, height * 0.34);
      ctx.quadraticCurveTo(cx, height * 0.08, cx + faceW * 0.22, height * 0.34);
      ctx.lineTo(cx + faceW * 0.28, height);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#9a805c';
      ctx.lineWidth = 4;
      ctx.stroke();
    } else if (face === 3) {
      // BACK (-Z): Dark almond/diamond decorative vent motif between the two rear blue arches
      ctx.fillStyle = '#14100d';
      ctx.beginPath();
      ctx.moveTo(cx, height * 0.22);
      ctx.quadraticCurveTo(cx + faceW * 0.26, height * 0.58, cx, height * 0.92);
      ctx.quadraticCurveTo(cx - faceW * 0.26, height * 0.58, cx, height * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#8b775b';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Inner pale diamond lattice cross
      ctx.strokeStyle = '#5e503d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, height * 0.34);
      ctx.lineTo(cx + faceW * 0.13, height * 0.58);
      ctx.lineTo(cx, height * 0.8);
      ctx.lineTo(cx - faceW * 0.13, height * 0.58);
      ctx.closePath();
      ctx.stroke();
    } else {
      // FLANK FACES (1, 2, 4, 5): Signature vibrant cobalt-blue pointed gothic arch shields!
      const archGrad = ctx.createLinearGradient(0, height * 0.16, 0, height * 0.96);
      archGrad.addColorStop(0.0, '#4f82ff');
      archGrad.addColorStop(0.45, '#2b59f0');
      archGrad.addColorStop(1.0, '#1c3bbd');

      ctx.beginPath();
      ctx.moveTo(cx - faceW * 0.28, height * 0.96);
      ctx.quadraticCurveTo(cx - faceW * 0.31, height * 0.44, cx, height * 0.14);
      ctx.quadraticCurveTo(cx + faceW * 0.31, height * 0.44, cx + faceW * 0.28, height * 0.96);
      ctx.closePath();
      ctx.fillStyle = archGrad;
      ctx.fill();

      // Dark wood outer bezel around the blue arch
      ctx.strokeStyle = '#1e1610';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Team 1 (Water Shaman) unique tribal emblem logo inside the cobalt shield
      drawTribeEmblemGlyph(
        ctx,
        1,
        cx,
        height * 0.58,
        faceW * 0.21,
        '#d9f2ff',
        '#7cc8ff',
      );
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Generates the weathered layered sandy-ochre thatch texture for Team 1's Level 1 Hut
 * wide umbrella roof skirt (warmer dusty-tan reed courses with brown shadow overlaps).
 */
export function createLevel1RoofSkirtTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(913);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#c8a074');
  grad.addColorStop(0.45, '#b2875e');
  grad.addColorStop(0.85, '#8e6542');
  grad.addColorStop(1.0, '#6a462a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Horizontal layered reed courses (matches the tiered shingled thatch in reference)
  const courses = 8;
  for (let r = 0; r < courses; r++) {
    const y = (r / courses) * size;
    const ch = size / courses;
    ctx.fillStyle = 'rgba(46, 24, 12, 0.34)';
    ctx.fillRect(0, y + ch - 8, size, 8);
    ctx.fillStyle = 'rgba(242, 214, 174, 0.22)';
    ctx.fillRect(0, y + 2, size, 6);
  }

  // Fine woven straw/reed brush strokes
  for (let i = 0; i < 2200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1.5 + rand() * 3.5;
    const h = 10 + rand() * 24;
    const t = rand();
    ctx.fillStyle =
      t > 0.65
        ? 'rgba(238, 206, 166, 0.38)'
        : t > 0.32
          ? 'rgba(136, 94, 58, 0.35)'
          : 'rgba(54, 30, 16, 0.38)';
    ctx.fillRect(x, y, w, h);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(3, 1);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Generates the steep 6-faceted spire finial texture for Team 1's Level 1 Hut:
 * warm timber-brown ribs framing vibrant glowing cobalt-blue tribal flame triangles
 * rising toward the sharp peak (matching the iconic blue spire in both reference views).
 */
export function createLevel1SpireTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(914);

  // Warm russet-tan timber/thatch spire base
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0.0, '#7c4c2f');
  baseGrad.addColorStop(0.55, '#a87c54');
  baseGrad.addColorStop(1.0, '#855c3c');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle thatch/wood streaks
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(238, 204, 160, 0.22)' : 'rgba(42, 22, 12, 0.26)';
    ctx.fillRect(rand() * width, rand() * height, 2, 14 + rand() * 24);
  }

  // 6 vibrant cobalt-blue painted tribal triangles (one centered on each hexagonal facet)
  const facetW = width / 6;
  for (let i = 0; i < 6; i++) {
    const fx = i * facetW;
    const cx = fx + facetW * 0.5;

    const blueGrad = ctx.createLinearGradient(0, height * 0.14, 0, height * 0.94);
    blueGrad.addColorStop(0.0, '#72a2ff');
    blueGrad.addColorStop(0.45, '#3463ff');
    blueGrad.addColorStop(1.0, '#1e3fc4');

    ctx.beginPath();
    ctx.moveTo(cx, height * 0.12);
    ctx.lineTo(cx + facetW * 0.34, height * 0.94);
    ctx.lineTo(cx - facetW * 0.34, height * 0.94);
    ctx.closePath();
    ctx.fillStyle = blueGrad;
    ctx.fill();

    // Crisp timber-brown central rib dividing the blue flame into twin strokes (like reference)
    ctx.strokeStyle = '#9a6e48';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, height * 0.22);
    ctx.lineTo(cx, height * 0.95);
    ctx.stroke();

    // Subtle dark outline along facet edges
    ctx.fillStyle = 'rgba(42, 20, 10, 0.55)';
    ctx.fillRect(fx, 0, 4, height);
    ctx.fillRect(fx + facetW - 4, 0, 4, height);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Soft radial contact shadow disc texture placed under the 2D sprite unit.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(10, 18, 12, 0.62)');
  grad.addColorStop(0.55, 'rgba(10, 18, 12, 0.28)');
  grad.addColorStop(1, 'rgba(10, 18, 12, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Draws a single frame of our crisp 2D pixel-art Knight (unarmed workforce unit,
 * no shield or sword) on a 32x32 pixel grid scaled cleanly by `px`.
 *
 * Frame layout:
 * 0: Idle A
 * 1: Idle B (subtle breathing / cape shift)
 * 2: Walk A (left stride, swinging arms)
 * 3: Walk B (passing stride)
 * 4: Walk C (right stride, swinging arms)
 * 5: Walk D (passing stride)
 * 6: Fist Punch A (wind-up & quick left jab)
 * 7: Fist Punch B (lunging right hook with motion impact)
 */
function drawKnightFrame(
  ctx: CanvasRenderingContext2D,
  originX: number,
  px: number,
  frame: number,
): void {
  const p = (gx: number, gy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(originX + gx * px, gy * px, w * px, h * px);
  };

  const isPunchA = frame === 6;
  const isPunchB = frame === 7;
  const bobY = frame === 1 ? 1 : frame === 2 || frame === 4 || isPunchB ? -1 : 0;
  const cloakWave =
    isPunchB ? -3 : isPunchA ? -2 : frame === 2 || frame === 4 ? -1 : frame === 1 ? 1 : 0;
  const bodyShiftX = isPunchB ? 2 : isPunchA ? 1 : 0;

  // Outline & Palette (Team 1 Host Knight: neutral slate-linen tunic with bold Blue Sash)
  const INK = '#161a22';
  const SKIN = '#e6b892';
  const SKIN_SHADOW = '#c48f68';
  const HAIR = '#593b25';
  const TUNIC_DARK = '#47453e';
  const TUNIC_MID = '#636057';
  const TUNIC_LIGHT = '#807c72';
  const SASH_DARK = '#0f4ea8';
  const SASH_MID = '#1e7bff';
  const SASH_LIGHT = '#69b8ff';
  const TRIM_GOLD = '#e4b74f';
  const CLOAK_DARK = '#163f78';
  const CLOAK_MID = '#2462b8';
  const LEATHER = '#5f3d28';
  const LEATHER_LIGHT = '#805538';
  const BOOT = '#3e291c';
  const PANTS = '#3f4959';
  const PUNCH_FLASH = '#fff3b8';

  // --- SHORT WORKER CAPE (trailing slightly behind shoulders) ---
  p(8 + cloakWave, 14 + bobY, 5, 9, INK);
  p(9 + cloakWave, 15 + bobY, 4, 7, CLOAK_DARK);
  p(10 + cloakWave, 15 + bobY, 2, 5, CLOAK_MID);

  // --- LEGS & BOOTS ---
  let leftLegX = 12;
  let leftLegY = 24;
  let rightLegX = 17;
  let rightLegY = 24;

  if (frame === 2) {
    leftLegX = 10;
    leftLegY = 23;
    rightLegX = 18;
    rightLegY = 25;
  } else if (frame === 3) {
    leftLegX = 13;
    leftLegY = 24;
    rightLegX = 16;
    rightLegY = 24;
  } else if (frame === 4) {
    leftLegX = 14;
    leftLegY = 25;
    rightLegX = 19;
    rightLegY = 23;
  } else if (frame === 5) {
    leftLegX = 12;
    leftLegY = 24;
    rightLegX = 17;
    rightLegY = 24;
  } else if (isPunchA) {
    leftLegX = 10;
    leftLegY = 24;
    rightLegX = 18;
    rightLegY = 24;
  } else if (isPunchB) {
    leftLegX = 11;
    leftLegY = 25;
    rightLegX = 20;
    rightLegY = 23;
  }

  // Left leg
  p(leftLegX, leftLegY, 4, 7, INK);
  p(leftLegX + 1, leftLegY, 2, 3, PANTS);
  p(leftLegX + 1, leftLegY + 3, 2, 3, BOOT);
  // Right leg
  p(rightLegX, rightLegY, 4, 7, INK);
  p(rightLegX + 1, rightLegY, 2, 3, PANTS);
  p(rightLegX + 1, rightLegY + 3, 2, 3, BOOT);

  // --- BACK ARM (unarmed, swinging during stride or punching forward in combat!) ---
  if (isPunchB) {
    // Full forward right-hand fist punch!
    p(21, 14 + bobY, 9, 4, INK);
    p(22, 15 + bobY, 4, 2, TUNIC_DARK);
    p(26, 15 + bobY, 3, 2, SKIN); // clenched fist!
    // Crisp impact motion burst lines
    p(30, 14 + bobY, 2, 1, PUNCH_FLASH);
    p(30, 17 + bobY, 2, 1, PUNCH_FLASH);
  } else if (isPunchA) {
    // Back fist cocked at guard height
    p(21, 15 + bobY, 5, 4, INK);
    p(22, 16 + bobY, 2, 2, TUNIC_DARK);
    p(24, 16 + bobY, 2, 2, SKIN_SHADOW);
  } else {
    const backArmShiftX = frame === 2 ? 2 : frame === 4 ? -1 : 0;
    const backArmShiftY = frame === 2 || frame === 4 ? -1 : 0;
    const rArmX = 20 + backArmShiftX;
    const rArmY = 15 + bobY + backArmShiftY;
    p(rArmX, rArmY, 4, 8, INK);
    p(rArmX + 1, rArmY + 1, 2, 4, TUNIC_DARK);
    p(rArmX + 1, rArmY + 5, 2, 2, SKIN_SHADOW);
  }

  // --- TORSO / KNIGHT WORKER TUNIC + TEAM 1 BLUE SASH ---
  const ty = 13 + bobY;
  p(10 + bodyShiftX, ty, 12, 12, INK);
  p(11 + bodyShiftX, ty + 1, 10, 10, TUNIC_MID);
  p(12 + bodyShiftX, ty + 1, 4, 6, TUNIC_LIGHT);
  p(18 + bodyShiftX, ty + 2, 3, 9, TUNIC_DARK);
  p(10 + bodyShiftX, ty + 1, 12, 2, TUNIC_DARK);
  p(11 + bodyShiftX, ty + 1, 10, 1, TRIM_GOLD);

  // Diagonal Team 1 Blue Sash draped from left shoulder across chest to right hip + waist wrap
  p(11 + bodyShiftX, ty + 1, 3, 2, SASH_LIGHT);
  p(12 + bodyShiftX, ty + 2, 3, 2, SASH_MID);
  p(14 + bodyShiftX, ty + 3, 3, 2, SASH_LIGHT);
  p(15 + bodyShiftX, ty + 4, 3, 2, SASH_MID);
  p(17 + bodyShiftX, ty + 5, 3, 2, SASH_MID);
  p(18 + bodyShiftX, ty + 6, 3, 2, SASH_DARK);
  // Blue waist sash band + hanging knot tail
  p(11 + bodyShiftX, ty + 7, 10, 2, SASH_MID);
  p(12 + bodyShiftX, ty + 7, 6, 1, SASH_LIGHT);
  p(18 + bodyShiftX, ty + 8, 3, 1, SASH_DARK);
  p(18 + bodyShiftX, ty + 9, 2, 3, SASH_MID);
  p(19 + bodyShiftX, ty + 9, 1, 2, SASH_LIGHT);
  // Small leather pouch & gold clasp
  p(15 + bodyShiftX, ty + 7, 2, 2, TRIM_GOLD);
  p(12 + bodyShiftX, ty + 8, 2, 1, LEATHER_LIGHT);
  void LEATHER;

  // --- FRONT ARM (unarmed, jabbing forward on frame 6 or pulled back on frame 7) ---
  if (isPunchA) {
    // Quick forward left jab!
    p(17, 15 + bobY, 11, 4, INK);
    p(18, 16 + bobY, 5, 2, TUNIC_LIGHT);
    p(23, 16 + bobY, 4, 2, SKIN); // clenched jabbing fist!
    p(28, 15 + bobY, 2, 2, PUNCH_FLASH);
  } else if (isPunchB) {
    // Front arm cocked back in boxer stance during heavy cross
    p(8, 15 + bobY, 5, 5, INK);
    p(9, 16 + bobY, 3, 2, TUNIC_LIGHT);
    p(9, 18 + bobY, 2, 2, SKIN);
  } else {
    const frontArmShiftX = frame === 2 ? -2 : frame === 4 ? 2 : 0;
    const frontArmShiftY = frame === 2 || frame === 4 ? -1 : 0;
    const lArmX = 8 + frontArmShiftX;
    const lArmY = 15 + bobY + frontArmShiftY;
    p(lArmX, lArmY, 4, 8, INK);
    p(lArmX + 1, lArmY + 1, 2, 4, TUNIC_LIGHT);
    p(lArmX + 1, lArmY + 5, 2, 2, SKIN);
  }

  // --- HEAD (friendly worker Knight with hair + brass headband, no heavy battle visor) ---
  const hy = 5 + bobY;
  p(11 + bodyShiftX, hy, 10, 9, INK);
  p(12 + bodyShiftX, hy + 1, 8, 3, HAIR);
  p(11 + bodyShiftX, hy + 2, 2, 3, HAIR);
  p(12 + bodyShiftX, hy + 3, 8, 1, TRIM_GOLD);
  p(12 + bodyShiftX, hy + 4, 8, 4, SKIN);
  p(18 + bodyShiftX, hy + 4, 2, 4, SKIN_SHADOW);
  p(14 + bodyShiftX, hy + 5, 1, 2, INK);
  p(18 + bodyShiftX, hy + 5, 1, 2, INK);
}

export interface UnitSpriteSheet {
  texture: THREE.CanvasTexture;
  frameCount: number;
  portraitDataUrl: string;
}

/**
 * Generates the crisp pixel-art 2D sprite sheet texture (8 horizontal frames:
 * 0-1 Idle, 2-5 Walk, 6-7 Fist Punch) plus a standalone portrait for the HUD.
 */
export function createUnitSpriteSheet(): UnitSpriteSheet {
  const frameCount = 8;
  const grid = 32;
  const px = 6; // 192x192 per frame
  const frameSize = grid * px;

  const canvas = document.createElement('canvas');
  canvas.width = frameSize * frameCount;
  canvas.height = frameSize;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let f = 0; f < frameCount; f++) {
    drawKnightFrame(ctx, f * frameSize, px, f);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(1 / frameCount, 1);

  // Portrait snapshot of frame 0 for the HUD
  const portraitCanvas = document.createElement('canvas');
  portraitCanvas.width = 96;
  portraitCanvas.height = 96;
  const pCtx = portraitCanvas.getContext('2d')!;
  pCtx.imageSmoothingEnabled = false;
  pCtx.drawImage(canvas, 0, 0, frameSize, frameSize, 0, 0, 96, 96);

  return {
    texture,
    frameCount,
    portraitDataUrl: portraitCanvas.toDataURL('image/png'),
  };
}

/**
 * Draws a single frame of the General — conduit of spells & powers.
 * Regal cobalt-and-gold mantle, horned ceremonial crown, glowing arcane staff.
 */
function drawGeneralFrame(
  ctx: CanvasRenderingContext2D,
  originX: number,
  px: number,
  frame: number,
): void {
  const p = (gx: number, gy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(originX + gx * px, gy * px, w * px, h * px);
  };

  const bobY = frame === 1 ? 1 : frame === 2 || frame === 4 ? -1 : 0;
  const robeWave = frame === 2 ? -1 : frame === 4 ? 1 : 0;
  const staffGlow = frame % 2 === 0 ? '#7ce6ff' : '#c6f5ff';

  const INK = '#131620';
  const SKIN = '#e9bc96';
  const SKIN_SH = '#c58f68';
  const HAIR = '#241b28';
  const ROBE_DARK = '#2c2936';
  const ROBE_MID = '#433e52';
  const ROBE_LIGHT = '#5d576e';
  const SASH_DARK = '#0e4fa8';
  const SASH_MID = '#1e7bff';
  const SASH_LIGHT = '#75c4ff';
  const GOLD = '#f2c64d';
  const GOLD_BRIGHT = '#ffea99';
  const MANTLE_DARK = '#143a73';
  const MANTLE_MID = '#215cb3';
  const STAFF_WOOD = '#6e4729';
  const ORB_CORE = '#44c2ff';

  // Flowing ceremonial mantle behind General (Team 1 Blue trim)
  p(6 + robeWave, 13 + bobY, 6, 13, INK);
  p(7 + robeWave, 14 + bobY, 5, 11, MANTLE_DARK);
  p(8 + robeWave, 14 + bobY, 3, 9, MANTLE_MID);
  p(7 + robeWave, 24 + bobY, 4, 1, GOLD);

  // Lower robes & stride feet
  let lFootX = 12;
  let rFootX = 17;
  if (frame === 2) {
    lFootX = 10;
    rFootX = 18;
  } else if (frame === 4) {
    lFootX = 14;
    rFootX = 19;
  }
  p(lFootX, 27, 4, 4, INK);
  p(lFootX + 1, 28, 2, 2, GOLD);
  p(rFootX, 27, 4, 4, INK);
  p(rFootX + 1, 28, 2, 2, GOLD);

  // Regal robe body + Team 1 Blue Sash
  const ty = 13 + bobY;
  p(10, ty, 12, 15, INK);
  p(11, ty + 1, 10, 13, ROBE_MID);
  p(12, ty + 1, 4, 12, ROBE_LIGHT);
  p(18, ty + 2, 3, 12, ROBE_DARK);
  // Central gold hem
  p(11, ty + 12, 10, 2, GOLD);
  // Ornate shoulder pauldrons
  p(9, ty + 1, 14, 3, INK);
  p(10, ty + 2, 12, 2, MANTLE_MID);
  p(11, ty + 1, 10, 1, GOLD_BRIGHT);

  // Bold Diagonal Team 1 Blue Sash across General's torso & tied at waist
  p(11, ty + 2, 3, 2, SASH_LIGHT);
  p(12, ty + 3, 3, 2, SASH_MID);
  p(14, ty + 4, 3, 2, SASH_LIGHT);
  p(15, ty + 5, 3, 2, SASH_MID);
  p(17, ty + 6, 3, 2, SASH_MID);
  p(18, ty + 7, 3, 2, SASH_DARK);
  // Blue waist sash + ceremonial hanging tail
  p(11, ty + 8, 10, 2, SASH_MID);
  p(12, ty + 8, 6, 1, SASH_LIGHT);
  p(18, ty + 9, 3, 4, SASH_MID);
  p(19, ty + 9, 1, 3, SASH_LIGHT);
  p(15, ty + 8, 2, 2, GOLD_BRIGHT);

  // Left arm (channeling gesture)
  const lArmY = 15 + bobY + (frame === 2 ? -1 : 0);
  p(7, lArmY, 4, 7, INK);
  p(8, lArmY + 1, 2, 4, ROBE_LIGHT);
  p(8, lArmY + 5, 2, 2, SKIN);

  // Right arm holding tall Arcane Staff
  const staffX = 23;
  const staffY = 4 + bobY + (frame === 4 ? -1 : 0);
  // Staff shaft
  p(staffX, staffY + 5, 3, 21, INK);
  p(staffX + 1, staffY + 6, 1, 19, STAFF_WOOD);
  // Staff gold cradle & pulsing arcane crystal orb
  p(staffX - 1, staffY, 5, 6, INK);
  p(staffX, staffY + 4, 3, 2, GOLD);
  p(staffX, staffY + 1, 3, 3, ORB_CORE);
  p(staffX + 1, staffY + 1, 2, 2, staffGlow);

  // Right hand gripping staff
  p(21, 15 + bobY, 4, 6, INK);
  p(22, 16 + bobY, 2, 3, ROBE_DARK);
  p(22, 19 + bobY, 2, 2, SKIN_SH);

  // Head & Iconic Ceremonial Crown / Headdress
  const hy = 4 + bobY;
  // Twin curved ceremonial horns/plumes on crown
  p(8, hy - 2, 3, 5, INK);
  p(9, hy - 1, 1, 3, GOLD_BRIGHT);
  p(21, hy - 2, 3, 5, INK);
  p(22, hy - 1, 1, 3, GOLD_BRIGHT);
  // Crown crest
  p(11, hy, 10, 10, INK);
  p(12, hy + 1, 8, 2, GOLD);
  p(15, hy, 2, 3, ORB_CORE);
  // Dark flowing hair framing face
  p(11, hy + 3, 2, 6, HAIR);
  p(19, hy + 3, 2, 6, HAIR);
  // Face
  p(13, hy + 3, 6, 6, SKIN);
  p(18, hy + 3, 1, 6, SKIN_SH);
  // Radiant focused eyes
  p(14, hy + 5, 1, 2, INK);
  p(17, hy + 5, 1, 2, INK);
}

/**
 * Draws a neutral Wildman sprite (convertible via the General's Convert spell).
 */
function drawWildmanFrame(
  ctx: CanvasRenderingContext2D,
  originX: number,
  px: number,
  frame: number,
): void {
  const p = (gx: number, gy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(originX + gx * px, gy * px, w * px, h * px);
  };
  const isEatA = frame === 6;
  const isEatB = frame === 7;
  const bobY =
    frame === 1 || isEatA ? 1 : frame === 2 || frame === 4 || isEatB ? -1 : 0;
  const leanX = isEatA ? 2 : isEatB ? 1 : 0;

  const INK = '#1a1714';
  const SKIN = '#d7a67e';
  const PELT_DARK = '#7c5c3d';
  const PELT_MID = '#a37c54';
  const SASH_BLACK = '#0c0d11';
  const SASH_CHARCOAL = '#262933';
  const HAIR = '#463322';
  const LEAF_DARK = '#2c6b34';
  const LEAF_LIGHT = '#5cc264';
  const MOUTH = '#6e2124';

  const lx = frame === 2 ? 10 : frame === 4 ? 14 : 12;
  const rx = frame === 2 ? 18 : frame === 4 ? 19 : 17;
  p(lx, 24, 4, 7, INK);
  p(lx + 1, 25, 2, 5, SKIN);
  p(rx, 24, 4, 7, INK);
  p(rx + 1, 25, 2, 5, SKIN);

  const ty = 14 + bobY;
  p(10 + leanX, ty, 12, 11, INK);
  p(11 + leanX, ty + 1, 10, 9, PELT_MID);
  p(16 + leanX, ty + 2, 5, 8, PELT_DARK);
  p(11 + leanX, ty + 1, 4, 4, SKIN);

  // Bold Black Sash diagonally across Wildman's chest & wrapped at the waist
  p(11 + leanX, ty + 1, 3, 2, SASH_BLACK);
  p(12 + leanX, ty + 2, 3, 2, SASH_CHARCOAL);
  p(14 + leanX, ty + 3, 3, 2, SASH_BLACK);
  p(15 + leanX, ty + 4, 3, 2, SASH_CHARCOAL);
  p(17 + leanX, ty + 5, 3, 2, SASH_BLACK);
  p(18 + leanX, ty + 6, 3, 2, SASH_BLACK);
  // Black waist sash band + hanging tail
  p(11 + leanX, ty + 7, 10, 2, SASH_BLACK);
  p(12 + leanX, ty + 7, 6, 1, SASH_CHARCOAL);
  p(18 + leanX, ty + 9, 2, 3, SASH_BLACK);

  // Arms — reaching up to munch on tree branches/leaves during frames 6 & 7!
  if (isEatA) {
    // Reaching out to pluck leaves from the tree
    p(18, 12 + bobY, 8, 4, INK);
    p(19, 13 + bobY, 6, 2, SKIN);
    // Green tree foliage held in hand
    p(24, 10 + bobY, 5, 5, LEAF_DARK);
    p(25, 11 + bobY, 3, 3, LEAF_LIGHT);
    p(9, 15 + bobY, 4, 6, INK);
    p(10, 16 + bobY, 2, 4, SKIN);
  } else if (isEatB) {
    // Hands raised right up to mouth chewing leaves!
    p(18, 10 + bobY, 6, 5, INK);
    p(19, 11 + bobY, 4, 3, SKIN);
    p(21, 9 + bobY, 4, 3, LEAF_LIGHT);
    p(22, 11 + bobY, 3, 2, LEAF_DARK);
    p(10, 13 + bobY, 5, 5, INK);
    p(11, 14 + bobY, 3, 3, SKIN);
  } else {
    p(7, 15 + bobY, 4, 7, INK);
    p(8, 16 + bobY, 2, 5, SKIN);
    p(21, 15 + bobY, 4, 7, INK);
    p(22, 16 + bobY, 2, 5, SKIN);
  }

  // Wild hair & face (with open munching mouth during eating frames!)
  const hy = 6 + bobY;
  p(10 + leanX, hy, 12, 9, INK);
  p(11 + leanX, hy + 1, 10, 4, HAIR);
  p(12 + leanX, hy + 4, 8, 4, SKIN);
  p(14 + leanX, hy + 5, 1, 2, INK);
  p(18 + leanX, hy + 5, 1, 2, INK);
  if (isEatA) {
    // Open mouth biting into leaves
    p(16 + leanX, hy + 7, 3, 2, MOUTH);
  } else if (isEatB) {
    // Chewing with leaf bit sticking out
    p(16 + leanX, hy + 7, 2, 1, MOUTH);
    p(18 + leanX, hy + 7, 2, 1, LEAF_LIGHT);
  }
}

/**
 * Draws a Rival Tribe Enemy warrior sprite (crimson war-tunic & spear).
 */
function drawEnemyFrame(
  ctx: CanvasRenderingContext2D,
  originX: number,
  px: number,
  frame: number,
): void {
  const p = (gx: number, gy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(originX + gx * px, gy * px, w * px, h * px);
  };
  const bobY = frame === 1 ? 1 : frame === 2 || frame === 4 ? -1 : 0;
  const INK = '#181113';
  const SKIN = '#d8a580';
  const RED_DARK = '#70181d';
  const RED_MID = '#a8262c';
  const RED_BRIGHT = '#d43d44';
  const IRON = '#8c96a4';
  const IRON_HI = '#cfd9e6';
  const BOOT = '#2e2220';

  const lx = frame === 2 ? 10 : frame === 4 ? 14 : 12;
  const rx = frame === 2 ? 18 : frame === 4 ? 19 : 17;
  p(lx, 24, 4, 7, INK);
  p(lx + 1, 25, 2, 5, BOOT);
  p(rx, 24, 4, 7, INK);
  p(rx + 1, 25, 2, 5, BOOT);

  const ty = 13 + bobY;
  p(10, ty, 12, 12, INK);
  p(11, ty + 1, 10, 10, RED_MID);
  p(12, ty + 1, 4, 7, RED_BRIGHT);
  p(18, ty + 2, 3, 9, RED_DARK);
  p(11, ty + 7, 10, 2, IRON);

  // Arms & iron war-axe/blade
  p(7, 15 + bobY, 4, 7, INK);
  p(8, 16 + bobY, 2, 4, RED_BRIGHT);
  p(8, 20 + bobY, 2, 2, SKIN);

  p(21, 14 + bobY, 4, 8, INK);
  p(22, 15 + bobY, 2, 4, RED_DARK);
  p(22, 19 + bobY, 2, 2, SKIN);
  // Short blade held aloft
  p(24, 9 + bobY, 3, 10, INK);
  p(25, 10 + bobY, 1, 7, IRON_HI);

  // Horned crimson helm
  const hy = 5 + bobY;
  p(10, hy, 12, 9, INK);
  p(11, hy + 1, 10, 4, IRON);
  p(12, hy + 1, 8, 1, RED_BRIGHT);
  p(12, hy + 5, 8, 3, SKIN);
  p(14, hy + 5, 1, 2, INK);
  p(18, hy + 5, 1, 2, INK);
}

function buildSpriteSheet(
  drawFn: (ctx: CanvasRenderingContext2D, originX: number, px: number, frame: number) => void,
  frameCount: number,
): UnitSpriteSheet {
  const grid = 32;
  const px = 6;
  const frameSize = grid * px;

  const canvas = document.createElement('canvas');
  canvas.width = frameSize * frameCount;
  canvas.height = frameSize;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let f = 0; f < frameCount; f++) {
    drawFn(ctx, f * frameSize, px, f);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(1 / frameCount, 1);

  const portraitCanvas = document.createElement('canvas');
  portraitCanvas.width = 96;
  portraitCanvas.height = 96;
  const pCtx = portraitCanvas.getContext('2d')!;
  pCtx.imageSmoothingEnabled = false;
  pCtx.drawImage(canvas, 0, 0, frameSize, frameSize, 0, 0, 96, 96);

  return {
    texture,
    frameCount,
    portraitDataUrl: portraitCanvas.toDataURL('image/png'),
  };
}

export function createGeneralSpriteSheet(): UnitSpriteSheet {
  return buildSpriteSheet(drawGeneralFrame, 6);
}

export function createWildmanSpriteSheet(): UnitSpriteSheet {
  return buildSpriteSheet(drawWildmanFrame, 8);
}

export function createEnemySpriteSheet(): UnitSpriteSheet {
  return buildSpriteSheet(drawEnemyFrame, 6);
}

/**
 * Generates the carved tribal relief texture for the inner curved face of
 * General Spawn Point monolith pillars (cobalt-blue & sandstone-gold for Team 1,
 * crimson-red & sandstone-gold for Team 2), inspired by classic Populous monoliths.
 */
export type SpawnPillarTeam =
  | 'team1'
  | 'team2'
  | 'team3'
  | 'team4'
  | 'team5'
  | 'team6'
  | 'team7'
  | 'team8';

const SPAWN_PILLAR_PALETTES: Record<
  SpawnPillarTeam,
  { seed: number; stoneSeed: number; deep: string; mid: string; glow: string }
> = {
  team1: { seed: 9103, stoneSeed: 9203, deep: '#13279c', mid: '#2145d6', glow: '#3968ff' },
  team2: { seed: 9127, stoneSeed: 9227, deep: '#7a1118', mid: '#b81d29', glow: '#e03542' },
  team3: { seed: 9151, stoneSeed: 9251, deep: '#8c4c06', mid: '#d4870f', glow: '#ffd23f' },
  team4: { seed: 9173, stoneSeed: 9277, deep: '#0b4f26', mid: '#199447', glow: '#4ef289' },
  team5: { seed: 9199, stoneSeed: 9293, deep: '#8f2509', mid: '#d95b14', glow: '#ffaa2b' },
  team6: { seed: 9209, stoneSeed: 9311, deep: '#085447', mid: '#149e84', glow: '#38f0c8' },
  team7: { seed: 9221, stoneSeed: 9319, deep: '#5c103b', mid: '#a82068', glow: '#f25ca2' },
  team8: { seed: 9239, stoneSeed: 9337, deep: '#0c4678', mid: '#1f8ec9', glow: '#78e8ff' },
};

export function createSpawnPillarReliefTexture(
  team: SpawnPillarTeam,
): THREE.CanvasTexture {
  const width = 256;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const palette = SPAWN_PILLAR_PALETTES[team] ?? SPAWN_PILLAR_PALETTES.team1;
  const rand = mulberry32(palette.seed);

  const recessDeep = palette.deep;
  const recessMid = palette.mid;
  const recessGlow = palette.glow;

  const stoneHi = '#d3c894';
  const stoneMid = '#afa474';
  const stoneShadow = '#6c664a';
  const edgeMoss = '#6f785c';

  // Vibrant recessed tribal pigment base
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, recessGlow);
  bgGrad.addColorStop(0.5, recessMid);
  bgGrad.addColorStop(1, recessDeep);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle recessed pigment mottling
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(8,10,24,0.16)';
    ctx.fillRect(rand() * width, rand() * height, 4 + rand() * 14, 3 + rand() * 10);
  }

  // Helper to draw a beveled carved sandstone glyph polygon
  const drawCarvedBlock = (
    x: number,
    y: number,
    w: number,
    h: number,
    cutLeft = false,
  ) => {
    // Deep recessed drop shadow
    ctx.fillStyle = 'rgba(8, 12, 34, 0.52)';
    ctx.fillRect(x + 4, y + 5, w, h);

    // Main sandstone raised surface
    ctx.fillStyle = stoneMid;
    ctx.fillRect(x, y, w, h);

    // Upper-left chisel highlight
    ctx.fillStyle = stoneHi;
    ctx.fillRect(x, y, w, Math.max(4, h * 0.28));
    if (!cutLeft) {
      ctx.fillRect(x, y, Math.max(4, w * 0.16), h);
    }

    // Lower-right weathered shadow bevel
    ctx.fillStyle = stoneShadow;
    ctx.fillRect(x, y + h - Math.max(4, h * 0.22), w, Math.max(4, h * 0.22));
    ctx.fillRect(x + w - Math.max(3, w * 0.12), y, Math.max(3, w * 0.12), h);
  };

  // Stacked interlocking tribal relief bands (5 tiers down the pillar face)
  const tierCount = 5;
  const tierH = height / tierCount;
  const marginX = 20;
  const innerW = width - marginX * 2;

  for (let t = 0; t < tierCount; t++) {
    const ty = t * tierH + 8;
    const th = tierH - 14;
    const flip = t % 2 === 1;

    // Carved horizontal hooked bar / tribal key ledge (signature motif in reference)
    const barY = ty + th * 0.62;
    const barH = th * 0.24;
    drawCarvedBlock(marginX + 6, barY, innerW - 12, barH);

    // Recessed blue/red dots punched into the carved bar
    ctx.fillStyle = recessDeep;
    ctx.fillRect(marginX + 22, barY + barH * 0.28, 14, barH * 0.44);
    ctx.fillRect(width - marginX - 40, barY + barH * 0.28, 14, barH * 0.44);

    // Upper stepped angular spiral & hooked horn glyphs
    if (!flip) {
      // Left triangular/hooked motif
      drawCarvedBlock(marginX + 8, ty + 6, innerW * 0.44, th * 0.44);
      ctx.fillStyle = recessMid;
      ctx.fillRect(marginX + 22, ty + 18, innerW * 0.2, th * 0.18);
      ctx.fillStyle = stoneHi;
      ctx.fillRect(marginX + 28, ty + 23, 12, 10);

      // Right stepped L-hook
      drawCarvedBlock(marginX + innerW * 0.58, ty + 4, innerW * 0.38, th * 0.2);
      drawCarvedBlock(
        marginX + innerW * 0.76,
        ty + 4,
        innerW * 0.2,
        th * 0.48,
        true,
      );
      // Small carved stud inside hook
      drawCarvedBlock(marginX + innerW * 0.56, ty + th * 0.3, 22, 18);
    } else {
      // Mirrored tier for dynamic ancient carved rhythm
      drawCarvedBlock(marginX + 6, ty + 4, innerW * 0.38, th * 0.2);
      drawCarvedBlock(marginX + 6, ty + 4, innerW * 0.2, th * 0.48);
      drawCarvedBlock(marginX + innerW * 0.34, ty + th * 0.3, 22, 18);

      drawCarvedBlock(marginX + innerW * 0.48, ty + 6, innerW * 0.46, th * 0.44);
      ctx.fillStyle = recessMid;
      ctx.fillRect(marginX + innerW * 0.6, ty + 18, innerW * 0.2, th * 0.18);
      ctx.fillStyle = stoneHi;
      ctx.fillRect(marginX + innerW * 0.66, ty + 23, 12, 10);
    }
  }

  // Narrow weathered stone bevel frames along the left & right vertical rims
  for (const ex of [0, width - 16]) {
    ctx.fillStyle = stoneMid;
    ctx.fillRect(ex, 0, 16, height);
    for (let y = 0; y < height; y += 18) {
      ctx.fillStyle = rand() > 0.45 ? edgeMoss : stoneShadow;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(ex, y, 16, 8 + rand() * 10);
    }
    ctx.globalAlpha = 1;
  }

  // Fine mineral grain & weathering across carved stone
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255,250,230,0.09)' : 'rgba(20,18,12,0.12)';
    ctx.fillRect(rand() * width, rand() * height, 3, 3);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/**
 * Generates weathered mossy sandstone texture for the sides, back, and cap
 * of General Spawn Point curved stone monolith pillars.
 */
export function createSpawnPillarStoneTexture(
  team: SpawnPillarTeam,
): THREE.CanvasTexture {
  const width = 256;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const palette = SPAWN_PILLAR_PALETTES[team] ?? SPAWN_PILLAR_PALETTES.team1;
  const rand = mulberry32(palette.stoneSeed);

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, '#a6a17e');
  grad.addColorStop(0.35, '#8c8d71');
  grad.addColorStop(0.75, '#7e8166');
  grad.addColorStop(1.0, '#5a5846');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Horizontal weathered sedimentary bands & carved stone seams
  const blockRows = 9;
  const rowH = height / blockRows;
  const stoneTones = ['#9d9878', '#898b6f', '#787e64', '#aba280', '#6d7058'];
  for (let r = 0; r < blockRows; r++) {
    const y = r * rowH;
    ctx.fillStyle = stoneTones[Math.floor(rand() * stoneTones.length)];
    ctx.globalAlpha = 0.65;
    ctx.fillRect(0, y + 3, width, rowH - 5);

    // Chisel highlight & crack shadow between strata
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ddd4a8';
    ctx.fillRect(0, y + 3, width, 4);
    ctx.fillStyle = '#2d2c22';
    ctx.fillRect(0, y, width, 3);
  }

  // Mossy lichen patches & dark earthen weathering near base
  ctx.globalAlpha = 1;
  for (let i = 0; i < 65; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const rw = 10 + rand() * 34;
    const rh = 6 + rand() * 18;
    ctx.fillStyle =
      rand() > 0.45 ? 'rgba(84, 114, 72, 0.32)' : 'rgba(54, 48, 34, 0.28)';
    ctx.fillRect(x, y, rw, rh);
  }

  // Ground dirt/moss darkening at the very bottom foot
  const footGrad = ctx.createLinearGradient(0, height - 64, 0, height);
  footGrad.addColorStop(0, 'rgba(42, 34, 22, 0)');
  footGrad.addColorStop(1, 'rgba(42, 30, 18, 0.68)');
  ctx.fillStyle = footGrad;
  ctx.fillRect(0, height - 64, width, 64);

  // Fine mineral grain
  for (let i = 0; i < 1000; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255,250,235,0.08)' : 'rgba(20,18,14,0.14)';
    ctx.fillRect(rand() * width, rand() * height, 2.5, 2.5);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/**
 * Generates overlapping dark tarred-pine/cedar pointed Viking roof shingles
 * (Stave-church & Norse longhouse style) with wood grain, deep course shadows,
 * and subtle Nordic moss flecks.
 */
export function createVikingShingleRoofTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(8411);

  // Dark weathered pine-tar underlay
  ctx.fillStyle = '#221811';
  ctx.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 8;
  const rowH = size / rows;
  const colW = size / cols;

  const shingleTones = [
    '#3d2b1d',
    '#493322',
    '#342317',
    '#523a27',
    '#3b2a1e',
    '#2f2015',
  ];

  // Draw from top to bottom so lower courses naturally overlap cleanly
  for (let r = -1; r < rows + 1; r++) {
    const offset = (r % 2 === 0 ? 0 : colW * 0.5);
    const yTop = r * rowH;
    for (let c = -1; c <= cols + 1; c++) {
      const xLeft = c * colW + offset;
      const tone = shingleTones[Math.floor(rand() * shingleTones.length)];

      // Pointed / rounded Norse stave shingle silhouette
      ctx.beginPath();
      ctx.moveTo(xLeft + 1, yTop - 3);
      ctx.lineTo(xLeft + colW - 1, yTop - 3);
      ctx.lineTo(xLeft + colW - 1, yTop + rowH * 0.68);
      ctx.lineTo(xLeft + colW * 0.5, yTop + rowH + 3);
      ctx.lineTo(xLeft + 1, yTop + rowH * 0.68);
      ctx.closePath();

      // Deep drop shadow under overlapping shingle tip
      ctx.save();
      ctx.translate(0, 3);
      ctx.fillStyle = 'rgba(10, 7, 4, 0.72)';
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = tone;
      ctx.fill();

      // Vertical wood-grain highlights inside each shingle
      ctx.fillStyle = 'rgba(205, 165, 118, 0.14)';
      ctx.fillRect(xLeft + 4, yTop + 1, 2, rowH * 0.65);
      ctx.fillStyle = 'rgba(16, 10, 6, 0.25)';
      ctx.fillRect(xLeft + colW * 0.55, yTop + 1, 2, rowH * 0.72);

      // Crisp dark tarred outline
      ctx.strokeStyle = 'rgba(16, 11, 7, 0.78)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Occasional weathered lichen/moss fleck along lower edge
      if (rand() > 0.76) {
        ctx.fillStyle = 'rgba(72, 104, 58, 0.34)';
        ctx.fillRect(
          xLeft + 4 + rand() * (colW - 10),
          yTop + rowH * 0.45,
          4 + rand() * 6,
          3 + rand() * 4,
        );
      }
    }
  }

  // Subtle horizontal weathering streaks
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255, 224, 180, 0.05)' : 'rgba(12, 8, 5, 0.1)';
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 4 + rand() * 10);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.4, 2.0);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Generates heavy horizontal dark-stained notched Norse timber logs over a
 * rugged Nordic fieldstone foundation skirt with a carved blue-and-gold
 * Viking interlace knotwork trim band along the upper wall.
 */
export function createVikingLogWallTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(8429);

  // Dark mortar/chinking background
  ctx.fillStyle = '#1f1711';
  ctx.fillRect(0, 0, size, size);

  // Upper carved Nordic knotwork & tribal-blue trim band (top 18% of wall)
  const bandH = 44;
  ctx.fillStyle = '#1d3678';
  ctx.fillRect(0, 0, size, bandH);
  ctx.fillStyle = '#2c54b8';
  ctx.fillRect(0, 5, size, bandH - 10);

  // Gold & ivory Norse interlace chevron / knotwork pattern along frieze
  ctx.strokeStyle = '#d8b468';
  ctx.lineWidth = 3;
  for (let x = 0; x < size; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x + 16, bandH - 12);
    ctx.lineTo(x + 32, 12);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, bandH - 12);
    ctx.lineTo(x + 16, 12);
    ctx.lineTo(x + 32, bandH - 12);
    ctx.stroke();

    // Small carved knot stud
    ctx.fillStyle = '#edd28e';
    ctx.fillRect(x + 14, bandH / 2 - 2, 4, 4);
  }
  ctx.fillStyle = '#24180f';
  ctx.fillRect(0, 0, size, 4);
  ctx.fillRect(0, bandH - 4, size, 4);

  // Horizontal round timber log courses (middle 56% of wall)
  const logStartY = bandH;
  const stoneStartY = 192;
  const logCourses = 5;
  const logH = (stoneStartY - logStartY) / logCourses;

  for (let i = 0; i < logCourses; i++) {
    const y = logStartY + i * logH;
    const grad = ctx.createLinearGradient(0, y, 0, y + logH);
    grad.addColorStop(0.0, '#2c1d12');
    grad.addColorStop(0.24, '#6d4b2d');
    grad.addColorStop(0.52, '#5c3d23');
    grad.addColorStop(0.84, '#3a2515');
    grad.addColorStop(1.0, '#18100a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y + 1, size, logH - 2);

    // Wood grain streaks & bark knots along each log
    for (let s = 0; s < 14; s++) {
      ctx.fillStyle =
        rand() > 0.45 ? 'rgba(22, 13, 7, 0.35)' : 'rgba(195, 148, 96, 0.16)';
      ctx.fillRect(
        rand() * size,
        y + 3 + rand() * (logH - 8),
        18 + rand() * 44,
        1.5 + rand() * 1.5,
      );
    }

    // Pale moss/clay chinking seam between logs
    ctx.fillStyle = 'rgba(130, 118, 92, 0.35)';
    ctx.fillRect(0, y + logH - 2, size, 1.5);
  }

  // Rugged Nordic fieldstone foundation skirt (bottom 25% of wall)
  ctx.fillStyle = '#3c3b36';
  ctx.fillRect(0, stoneStartY, size, size - stoneStartY);
  const stoneColors = ['#6f6c62', '#5b5952', '#7e796d', '#4d4c46', '#67685e'];
  const stoneRows = 3;
  const sRowH = (size - stoneStartY) / stoneRows;
  for (let sr = 0; sr < stoneRows; sr++) {
    let sx = sr % 2 === 0 ? 0 : -14;
    const sy = stoneStartY + sr * sRowH;
    while (sx < size) {
      const sw = 24 + Math.floor(rand() * 24);
      ctx.fillStyle = stoneColors[Math.floor(rand() * stoneColors.length)];
      ctx.fillRect(sx + 2, sy + 2, sw - 4, sRowH - 4);
      // Top bevel highlight
      ctx.fillStyle = 'rgba(225, 220, 204, 0.22)';
      ctx.fillRect(sx + 2, sy + 2, sw - 4, 3);
      // Bottom dark crevice
      ctx.fillStyle = 'rgba(18, 17, 14, 0.48)';
      ctx.fillRect(sx + 2, sy + sRowH - 5, sw - 4, 3);
      sx += sw;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(1.8, 1);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Generates an authentic Norse painted round shield texture (cobalt-blue and
 * charcoal-ivory quadrants over oak planks, riveted dark iron rim, forged steel boss).
 */
export function createVikingShieldTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.47;

  ctx.clearRect(0, 0, size, size);

  // Outer forged iron rim
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#383d45';
  ctx.fill();

  // Inner painted wood face in 4 iconic Norse swirl/quadrant wedges
  const innerR = r * 0.86;
  const wedges = ['#1f4ec4', '#d8cba8', '#1f4ec4', '#d8cba8'];
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(
      cx,
      cy,
      innerR,
      (i * Math.PI) / 2,
      ((i + 1) * Math.PI) / 2,
    );
    ctx.closePath();
    ctx.fillStyle = wedges[i];
    ctx.fill();
  }

  // Plank grain lines across shield face
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(26, 18, 10, 0.42)';
  ctx.lineWidth = 2;
  for (let x = 18; x < size - 18; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  ctx.restore();

  // Rivets around iron rim
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rx = cx + Math.cos(a) * (r * 0.93);
    const ry = cy + Math.sin(a) * (r * 0.93);
    ctx.beginPath();
    ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#b9c4d1';
    ctx.fill();
  }

  // Dark iron ring border
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.strokeStyle = '#1f2329';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Forged iron central boss (umbo)
  const bossGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, r * 0.28);
  bossGrad.addColorStop(0, '#eef3f8');
  bossGrad.addColorStop(0.45, '#8c96a4');
  bossGrad.addColorStop(1, '#2c313a');
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = bossGrad;
  ctx.fill();
  ctx.strokeStyle = '#17191e';
  ctx.lineWidth = 2;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export type UnitTeamId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const TEAM_SELECTION_RING_COLORS: Record<
  UnitTeamId,
  { ring: number; pulse: number; hover: number }
> = {
  // Team 1: Black
  1: { ring: 0x090b10, pulse: 0x262d38, hover: 0x3b4252 },
  // Team 2: Red
  2: { ring: 0xe62030, pulse: 0xff5a68, hover: 0xff8a94 },
  // Team 3: Yellow
  3: { ring: 0xf5cc14, pulse: 0xffe85c, hover: 0xfff094 },
  // Team 4: Green
  4: { ring: 0x16b84e, pulse: 0x3ee878, hover: 0x7ef2a6 },
  // Team 5: Solar Warlord (Blazing Amber)
  5: { ring: 0xff8c1a, pulse: 0xffb347, hover: 0xffd280 },
  // Team 6: Jade Oracle (Jade Teal)
  6: { ring: 0x14d4a6, pulse: 0x45f2c8, hover: 0x8efae0 },
  // Team 7: Iron Dreadlord (Crimson Rose)
  7: { ring: 0xe03e84, pulse: 0xff6fae, hover: 0xff9ec9 },
  // Team 8: Glacier Sovereign (Frost Ice Cyan)
  8: { ring: 0x38d0ff, pulse: 0x7ce6ff, hover: 0xbaf2ff },
};

/**
 * Generates a soft vertical-oval radial glow aura texture placed directly behind
 * selected Knights and Generals so they glow in their team color across all 8 tribes.
 */
export function createTeamSelectionGlowTexture(
  team: UnitTeamId,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.52;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.84, 1.04);

  const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, size * 0.48);
  if (team === 1) {
    grad.addColorStop(0.0, 'rgba(6, 7, 11, 0.96)');
    grad.addColorStop(0.32, 'rgba(10, 12, 18, 0.88)');
    grad.addColorStop(0.58, 'rgba(18, 22, 32, 0.58)');
    grad.addColorStop(0.8, 'rgba(10, 12, 18, 0.22)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  } else if (team === 2) {
    grad.addColorStop(0.0, 'rgba(255, 92, 102, 0.96)');
    grad.addColorStop(0.34, 'rgba(236, 26, 44, 0.84)');
    grad.addColorStop(0.62, 'rgba(190, 12, 28, 0.46)');
    grad.addColorStop(0.84, 'rgba(150, 8, 20, 0.16)');
    grad.addColorStop(1.0, 'rgba(150, 8, 20, 0)');
  } else if (team === 3) {
    grad.addColorStop(0.0, 'rgba(255, 250, 165, 0.98)');
    grad.addColorStop(0.34, 'rgba(255, 214, 24, 0.86)');
    grad.addColorStop(0.62, 'rgba(224, 164, 8, 0.48)');
    grad.addColorStop(0.84, 'rgba(188, 126, 0, 0.16)');
    grad.addColorStop(1.0, 'rgba(188, 126, 0, 0)');
  } else if (team === 4) {
    grad.addColorStop(0.0, 'rgba(130, 255, 168, 0.96)');
    grad.addColorStop(0.34, 'rgba(28, 214, 92, 0.84)');
    grad.addColorStop(0.62, 'rgba(14, 152, 62, 0.46)');
    grad.addColorStop(0.84, 'rgba(8, 110, 44, 0.16)');
    grad.addColorStop(1.0, 'rgba(8, 110, 44, 0)');
  } else if (team === 5) {
    grad.addColorStop(0.0, 'rgba(255, 224, 130, 0.98)');
    grad.addColorStop(0.34, 'rgba(255, 146, 28, 0.86)');
    grad.addColorStop(0.62, 'rgba(214, 94, 10, 0.48)');
    grad.addColorStop(0.84, 'rgba(164, 62, 4, 0.16)');
    grad.addColorStop(1.0, 'rgba(164, 62, 4, 0)');
  } else if (team === 6) {
    grad.addColorStop(0.0, 'rgba(148, 255, 232, 0.96)');
    grad.addColorStop(0.34, 'rgba(24, 224, 178, 0.86)');
    grad.addColorStop(0.62, 'rgba(12, 158, 126, 0.46)');
    grad.addColorStop(0.84, 'rgba(8, 104, 84, 0.16)');
    grad.addColorStop(1.0, 'rgba(8, 104, 84, 0)');
  } else if (team === 7) {
    grad.addColorStop(0.0, 'rgba(255, 166, 212, 0.96)');
    grad.addColorStop(0.34, 'rgba(232, 68, 142, 0.86)');
    grad.addColorStop(0.62, 'rgba(168, 28, 92, 0.46)');
    grad.addColorStop(0.84, 'rgba(116, 16, 62, 0.16)');
    grad.addColorStop(1.0, 'rgba(116, 16, 62, 0)');
  } else {
    grad.addColorStop(0.0, 'rgba(204, 248, 255, 0.98)');
    grad.addColorStop(0.34, 'rgba(82, 216, 255, 0.86)');
    grad.addColorStop(0.62, 'rgba(32, 148, 216, 0.48)');
    grad.addColorStop(0.84, 'rgba(16, 98, 164, 0.16)');
    grad.addColorStop(1.0, 'rgba(16, 98, 164, 0)');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Inner halo ring around the silhouette for unmistakable readability at RTS zoom
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.34, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle =
    team === 1
      ? 'rgba(30, 36, 48, 0.58)'
      : team === 2
        ? 'rgba(255, 136, 142, 0.55)'
        : team === 3
          ? 'rgba(255, 246, 160, 0.62)'
          : 'rgba(148, 255, 182, 0.56)';
  ctx.stroke();

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a crisp floating woodcutter Axe badge texture displayed above
 * trees targeted for chopping by a selected Knight.
 */
export function createTreeAxeIconTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Soft golden drop glow behind the badge
  const backGlow = ctx.createRadialGradient(cx, cy, 12, cx, cy, 60);
  backGlow.addColorStop(0, 'rgba(255, 210, 102, 0.55)');
  backGlow.addColorStop(0.65, 'rgba(255, 168, 42, 0.18)');
  backGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = backGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, 60, 0, Math.PI * 2);
  ctx.fill();

  // Dark wood/obsidian circular emblem with warm gold rim
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  const bg = ctx.createRadialGradient(cx - 10, cy - 12, 4, cx, cy, 44);
  bg.addColorStop(0, '#36261a');
  bg.addColorStop(1, '#15100c');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = '#f2c154';
  ctx.stroke();

  // Draw crisp angled woodcutter axe inside badge
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.42);

  // Wooden handle
  ctx.fillStyle = '#9c5d2c';
  ctx.strokeStyle = '#2d180a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-5.5, -26, 11, 56, 4);
  ctx.fill();
  ctx.stroke();

  // Handle highlight grain
  ctx.fillStyle = '#c88346';
  ctx.fillRect(-2.5, -22, 3, 48);

  // Forged steel axe head (curved double-bevel woodcutter blade)
  const bladeGrad = ctx.createLinearGradient(-16, -24, 28, -4);
  bladeGrad.addColorStop(0, '#8d99a8');
  bladeGrad.addColorStop(0.55, '#dce5ef');
  bladeGrad.addColorStop(1, '#ffffff');
  ctx.fillStyle = bladeGrad;
  ctx.strokeStyle = '#181f28';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-12, -18);
  ctx.lineTo(10, -24);
  ctx.quadraticCurveTo(28, -14, 24, 6);
  ctx.quadraticCurveTo(10, 4, -12, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bright sharpened cutting edge glint
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(16, -21);
  ctx.quadraticCurveTo(25, -13, 22, 3);
  ctx.stroke();

  // Iron collar wrapping handle
  ctx.fillStyle = '#475261';
  ctx.fillRect(-7.5, -17, 15, 14);
  ctx.strokeStyle = '#181f28';
  ctx.lineWidth = 2;
  ctx.strokeRect(-7.5, -17, 15, 14);

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates the hexagonal upper lookout-pod texture for a 3D Guard Tower:
 * 6 large circular dark-wood latticed porthole windows ringed in vibrant
 * team colors (Team 1 Blue, Team 2 Red, Team 3 Yellow, Team 4 Green) set into
 * weathered mottled clay stucco.
 */
export function createGuardTowerPodTexture(
  team: UnitTeamId,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 768;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(4100 + team * 17);

  // Mottled weathered beige/olive stucco background
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0.0, '#7c7157');
  baseGrad.addColorStop(0.55, '#9d9374');
  baseGrad.addColorStop(0.85, '#867d62');
  baseGrad.addColorStop(1.0, '#3e3828');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Organic painterly stucco mottling
  for (let i = 0; i < 600; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const r = 4 + rand() * 14;
    ctx.fillStyle =
      rand() > 0.5
        ? 'rgba(218, 208, 174, 0.14)'
        : 'rgba(46, 40, 28, 0.18)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const ringColors: Record<UnitTeamId, [string, string]> = {
    1: ['#3d68ff', '#1b3cc4'], // Cobalt Blue
    2: ['#eb3723', '#a61c11'], // Crimson Red
    3: ['#f5b418', '#b87408'], // Sunlight Yellow-Gold
    4: ['#22de84', '#0f8c4e'], // Emerald Green
    5: ['#ff9d2e', '#b85408'], // Solar Amber
    6: ['#26e8bc', '#0c8f72'], // Jade Teal
    7: ['#f0569c', '#9e1c5a'], // Iron Rose
    8: ['#66e4ff', '#1686b8'], // Glacier Ice
  };
  const [ringBright, ringDark] = ringColors[team];

  const faceW = width / 6;
  for (let face = 0; face < 6; face++) {
    const cx = face * faceW + faceW * 0.5;
    const cy = height * 0.45;
    const outerR = faceW * 0.44;
    const innerR = faceW * 0.34;

    // Subtle dark recessed bezel around the team-colored ring
    ctx.fillStyle = '#241810';
    ctx.beginPath();
    ctx.arc(cx, cy, outerR + 4, 0, Math.PI * 2);
    ctx.fill();

    // Bold team-colored circular porthole border
    const ringGrad = ctx.createRadialGradient(
      cx - 8,
      cy - 10,
      innerR * 0.7,
      cx,
      cy,
      outerR,
    );
    ringGrad.addColorStop(0, ringBright);
    ringGrad.addColorStop(1, ringDark);
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Punch out genuinely transparent lookout window opening so garrisoned unit is visible inside!
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(cx, cy, innerR - 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Subtle translucent glass sheen + clean outer timber mullions that don't block the unit inside
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, innerR - 1, 0, Math.PI * 2);
    ctx.clip();

    const glassGrad = ctx.createLinearGradient(
      cx - innerR,
      cy - innerR,
      cx + innerR,
      cy + innerR,
    );
    glassGrad.addColorStop(0.0, 'rgba(210, 240, 255, 0.30)');
    glassGrad.addColorStop(0.45, 'rgba(150, 205, 240, 0.12)');
    glassGrad.addColorStop(1.0, 'rgba(40, 62, 84, 0.18)');
    ctx.fillStyle = glassGrad;
    ctx.fillRect(cx - innerR, cy - innerR, innerR * 2, innerR * 2);

    // Subtle diagonal specular reflection streak on glass pane
    ctx.strokeStyle = 'rgba(235, 250, 255, 0.34)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - innerR * 0.55, cy - innerR * 0.72);
    ctx.lineTo(cx - innerR * 0.12, cy - innerR * 0.22);
    ctx.stroke();

    // Thin carved timber window mullions near perimeter
    ctx.strokeStyle = 'rgba(92, 62, 34, 0.78)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - innerR);
    ctx.lineTo(cx, cy - innerR * 0.56);
    ctx.moveTo(cx, cy + innerR * 0.56);
    ctx.lineTo(cx, cy + innerR);
    ctx.moveTo(cx - innerR, cy);
    ctx.lineTo(cx - innerR * 0.56, cy);
    ctx.moveTo(cx + innerR * 0.56, cy);
    ctx.lineTo(cx + innerR, cy);
    ctx.stroke();

    ctx.strokeStyle = '#6c4928';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, innerR - 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Soft vertical edge shading along top/bottom of pod (outside transparent window cutouts)
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const vShade = ctx.createLinearGradient(0, 0, 0, height);
  vShade.addColorStop(0.0, 'rgba(20, 14, 8, 0.45)');
  vShade.addColorStop(0.14, 'rgba(20, 14, 8, 0.0)');
  vShade.addColorStop(0.84, 'rgba(18, 14, 10, 0.05)');
  vShade.addColorStop(1.0, 'rgba(18, 14, 10, 0.58)');
  ctx.fillStyle = vShade;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Draws each tribe's unique heraldic tribal emblem logo (Teams 1–8)
 * so every tribe's huts, guard towers, and training buildings share one unmistakable crest.
 */
export function drawTribeEmblemGlyph(
  ctx: CanvasRenderingContext2D,
  team: UnitTeamId,
  cx: number,
  cy: number,
  r: number,
  primary: string,
  accent: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = primary;
  ctx.fillStyle = primary;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const lw = Math.max(2.5, r * 0.18);

  if (team === 1) {
    // Blue / Water Shaman: Crescent Moon cradling the All-Seeing Shaman Eye
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(0, r * 0.06, r * 0.78, Math.PI * 0.16, Math.PI * 0.84, false);
    ctx.stroke();
    // Eye almond
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, -r * 0.16);
    ctx.quadraticCurveTo(0, -r * 0.78, r * 0.62, -r * 0.16);
    ctx.quadraticCurveTo(0, r * 0.36, -r * 0.62, -r * 0.16);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -r * 0.18, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0c1324';
    ctx.beginPath();
    ctx.arc(0, -r * 0.18, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (team === 2) {
    // Red / Crimson Flame: Twin Flame Horns & Central Fire Fang
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.88);
    ctx.quadraticCurveTo(r * 0.42, -r * 0.2, r * 0.24, r * 0.24);
    ctx.quadraticCurveTo(r * 0.68, -r * 0.05, r * 0.72, -r * 0.56);
    ctx.quadraticCurveTo(r * 0.88, r * 0.34, 0, r * 0.84);
    ctx.quadraticCurveTo(-r * 0.88, r * 0.34, -r * 0.72, -r * 0.56);
    ctx.quadraticCurveTo(-r * 0.68, -r * 0.05, -r * 0.24, r * 0.24);
    ctx.quadraticCurveTo(-r * 0.42, -r * 0.2, 0, -r * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.32);
    ctx.lineTo(r * 0.22, r * 0.28);
    ctx.lineTo(0, r * 0.54);
    ctx.lineTo(-r * 0.22, r * 0.28);
    ctx.closePath();
    ctx.fill();
  } else if (team === 3) {
    // Yellow / Sunlight: Radiant 8-Pointed Sunburst Crown
    ctx.lineWidth = lw * 0.85;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const len = i % 2 === 0 ? r * 0.88 : r * 0.66;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (team === 4) {
    // Green / Verdant Wild: Sacred Antler Crown & Twin Leaf Totem
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.82);
    ctx.lineTo(0, -r * 0.52);
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.2);
      ctx.quadraticCurveTo(side * r * 0.72, r * 0.1, side * r * 0.68, -r * 0.74);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * r * 0.48, -r * 0.18);
      ctx.lineTo(side * r * 0.84, -r * 0.34);
      ctx.stroke();
    }
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.88);
    ctx.quadraticCurveTo(r * 0.34, -r * 0.35, 0, r * 0.08);
    ctx.quadraticCurveTo(-r * 0.34, -r * 0.35, 0, -r * 0.88);
    ctx.closePath();
    ctx.fill();
  } else if (team === 5) {
    // Solar Orange: Blazing Solar Ring & Spearhead Crest
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(0, r * 0.1, r * 0.58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.92);
    ctx.lineTo(r * 0.34, r * 0.24);
    ctx.lineTo(0, r * 0.84);
    ctx.lineTo(-r * 0.34, r * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, r * 0.1, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (team === 6) {
    // Jade Teal: Coiled World-Serpent S-Knot
    ctx.lineWidth = lw * 1.15;
    ctx.beginPath();
    ctx.moveTo(r * 0.42, -r * 0.68);
    ctx.bezierCurveTo(-r * 0.78, -r * 0.72, -r * 0.78, r * 0.02, 0, 0);
    ctx.bezierCurveTo(r * 0.78, -r * 0.02, r * 0.78, r * 0.72, -r * 0.42, r * 0.68);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(r * 0.44, -r * 0.68, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-r * 0.44, r * 0.68, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else if (team === 7) {
    // Iron Dreadlord (Crimson-Rose): Crossed War-Axes & Iron Diamond
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(-r * 0.68, -r * 0.68);
    ctx.lineTo(r * 0.68, r * 0.68);
    ctx.moveTo(r * 0.68, -r * 0.68);
    ctx.lineTo(-r * 0.68, r * 0.68);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.72);
    ctx.lineTo(r * 0.48, 0);
    ctx.lineTo(0, r * 0.72);
    ctx.lineTo(-r * 0.48, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.34);
    ctx.lineTo(r * 0.22, 0);
    ctx.lineTo(0, r * 0.34);
    ctx.lineTo(-r * 0.22, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    // Glacier Sovereign (Ice Cyan): 6-Pointed Frost Star Crystal
    ctx.lineWidth = lw * 0.9;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84);
      ctx.stroke();
      const bx = Math.cos(a) * r * 0.54;
      const by = Math.sin(a) * r * 0.54;
      for (const s of [-1, 1]) {
        const ba = a + s * 0.65;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(ba) * r * 0.24, by + Math.sin(ba) * r * 0.24);
        ctx.stroke();
      }
    }
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Generates the painted clay-stucco stalk texture for a 3D Guard Tower,
 * featuring each tribe's distinctive painted tribal emblem on the narrow column.
 */
export function createGuardTowerStalkTexture(
  team: UnitTeamId,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(4200 + team * 23);

  const clayTint: Record<UnitTeamId, [string, string]> = {
    1: ['#8ea09c', '#697468'], // Pale sage-slate clay (Blue tribe)
    2: ['#b49e80', '#7c6a54'], // Warm tan clay (Red tribe)
    3: ['#bcb596', '#847d64'], // Pale cream-stone clay (Yellow tribe)
    4: ['#8c8f70', '#5a5f46'], // Mossy clay (Green tribe)
    5: ['#ba9670', '#846240'], // Sun-baked ochre clay (Solar tribe)
    6: ['#83a69c', '#54736a'], // Seafoam slate clay (Jade tribe)
    7: ['#9e8992', '#6a5860'], // Iron-stone clay (Dread tribe)
    8: ['#9cb6c4', '#698392'], // Frosted limestone clay (Glacier tribe)
  };
  const [topClay, botClay] = clayTint[team];

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, '#3a3428');
  grad.addColorStop(0.18, topClay);
  grad.addColorStop(0.82, botClay);
  grad.addColorStop(1.0, '#463726');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 450; i++) {
    ctx.fillStyle =
      rand() > 0.5
        ? 'rgba(232, 224, 198, 0.12)'
        : 'rgba(34, 28, 18, 0.16)';
    ctx.beginPath();
    ctx.arc(rand() * width, rand() * height, 3 + rand() * 11, 0, Math.PI * 2);
    ctx.fill();
  }

  const paintMain: Record<UnitTeamId, string> = {
    1: '#2344d8',
    2: '#d42419',
    3: '#cf8208',
    4: '#18b566',
    5: '#e87a10',
    6: '#12c299',
    7: '#d4367c',
    8: '#28b8e8',
  };
  const color = paintMain[team];

  const paintAccent: Record<UnitTeamId, string> = {
    1: '#9ad8ff',
    2: '#ffaa75',
    3: '#fff1a6',
    4: '#9cf5bd',
    5: '#ffe099',
    6: '#94ffea',
    7: '#ffb0d6',
    8: '#d9faff',
  };
  const accentColor = paintAccent[team];

  // Paint each tribe's unique heraldic emblem on front and opposite face of Guard Tower stalk
  for (const cx of [width * 0.25, width * 0.75]) {
    ctx.fillStyle = 'rgba(22, 16, 11, 0.42)';
    ctx.beginPath();
    ctx.arc(cx, height * 0.52, 58, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, height * 0.52, 54, 0, Math.PI * 2);
    ctx.stroke();

    drawTribeEmblemGlyph(ctx, team, cx, height * 0.52, 42, color, accentColor);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates the flared dark woven timber/root lattice base texture for 3D Guard Towers.
 */
export function createGuardTowerRootBaseTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(4305);

  ctx.fillStyle = '#25150c';
  ctx.fillRect(0, 0, width, height);

  // Crisscrossed weathered wooden roots & timber struts
  for (let i = 0; i < 36; i++) {
    const x1 = rand() * width;
    const x2 = x1 + (rand() - 0.5) * 140;
    ctx.strokeStyle =
      rand() > 0.45 ? '#6e563c' : rand() > 0.25 ? '#8a7052' : '#4a3420';
    ctx.lineWidth = 6 + rand() * 8;
    ctx.beginPath();
    ctx.moveTo(x1, 0);
    ctx.lineTo(x2, height);
    ctx.stroke();
  }

  // Dark vertical grounding shade
  const shade = ctx.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0.0, 'rgba(18, 10, 5, 0.52)');
  shade.addColorStop(0.5, 'rgba(18, 10, 5, 0.05)');
  shade.addColorStop(1.0, 'rgba(12, 7, 4, 0.65)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates layered dark mossy-olive & weathered straw shingle thatch roof texture
 * matching Team 2 Red Huts and Guard Tower mushroom caps.
 */
export function createMossyRoofTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(4411);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#7c7852');
  grad.addColorStop(0.45, '#5d5b3c');
  grad.addColorStop(0.85, '#46422a');
  grad.addColorStop(1.0, '#2c2718');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Distinct horizontal shingle/straw banding courses
  const courses = 10;
  const ch = size / courses;
  for (let r = 0; r < courses; r++) {
    const y = r * ch;
    ctx.fillStyle = 'rgba(20, 16, 10, 0.55)';
    ctx.fillRect(0, y + ch - 9, size, 9);
    ctx.fillStyle = 'rgba(192, 184, 134, 0.28)';
    ctx.fillRect(0, y + 2, size, 7);
  }

  // Dense rough reed & mossy fiber strokes
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1.8 + rand() * 3.8;
    const h = 8 + rand() * 20;
    const t = rand();
    ctx.fillStyle =
      t > 0.68
        ? 'rgba(196, 190, 140, 0.36)'
        : t > 0.35
          ? 'rgba(84, 92, 52, 0.38)'
          : 'rgba(26, 22, 12, 0.45)';
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates the team-themed lower hut wall texture with arched dark doorway on
 * face 0 (+Z) and painted tribal emblems on the flank faces for all 4 teams.
 */
export function createHutTeamLowerWallTexture(
  team: UnitTeamId,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  if (team === 1) {
    return createLevel1LowerWallTexture(maxAnisotropy);
  }

  const width = 768;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(4500 + team * 31);

  // Weathered plaster & rough timber lower walls
  ctx.fillStyle =
    team === 2
      ? '#8f8672'
      : team === 3 || team === 5
        ? '#9a8c6c'
        : team === 8
          ? '#829098'
          : '#7b7c64';
  ctx.fillRect(0, 0, width, height);

  const slatCount = 48;
  const slatW = width / slatCount;
  for (let i = 0; i < slatCount; i++) {
    const x = i * slatW;
    const shift = (rand() - 0.5) * 24;
    const baseR = team === 2 ? 142 : team === 3 || team === 5 ? 156 : team === 8 ? 132 : 122;
    const baseG = team === 2 ? 134 : team === 3 || team === 5 ? 142 : team === 8 ? 144 : 126;
    const baseB = team === 2 ? 112 : team === 3 || team === 5 ? 106 : team === 8 ? 152 : 98;
    ctx.fillStyle = `rgb(${Math.round(baseR + shift)},${Math.round(baseG + shift)},${Math.round(baseB + shift * 0.8)})`;
    ctx.fillRect(x + 1, 0, slatW - 2, height);
    ctx.fillStyle = 'rgba(26, 20, 14, 0.32)';
    ctx.fillRect(x, 0, 2, height);
  }

  // Mottled clay plaster overlay
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(226, 218, 192, 0.13)' : 'rgba(32, 24, 16, 0.16)';
    ctx.beginPath();
    ctx.arc(rand() * width, rand() * height, 4 + rand() * 14, 0, Math.PI * 2);
    ctx.fill();
  }

  const topShadow = ctx.createLinearGradient(0, 0, 0, height);
  topShadow.addColorStop(0.0, 'rgba(18, 13, 10, 0.72)');
  topShadow.addColorStop(0.22, 'rgba(18, 13, 10, 0.08)');
  topShadow.addColorStop(0.84, 'rgba(20, 14, 10, 0.06)');
  topShadow.addColorStop(1.0, 'rgba(18, 12, 8, 0.55)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, width, height);

  const emblemColors: Record<Exclude<UnitTeamId, 1>, [string, string]> = {
    2: ['#e02d1c', '#9c170c'], // Red Tribe
    3: ['#f0a914', '#b06d06'], // Yellow/Sunlight Tribe
    4: ['#1ed176', '#0e7d43'], // Green Tribe
    5: ['#ff8c1a', '#b54c08'], // Solar Warlord
    6: ['#1fe0b4', '#0b8268'], // Jade Oracle
    7: ['#eb468c', '#961952'], // Iron Dreadlord
    8: ['#54dcff', '#137ca8'], // Glacier Sovereign
  };
  const [emblemBright, emblemDark] = emblemColors[team];

  const faceW = width / 6;
  for (let face = 0; face < 6; face++) {
    const fx = face * faceW;
    const cx = fx + faceW * 0.5;

    ctx.fillStyle = 'rgba(30, 18, 12, 0.45)';
    ctx.fillRect(fx, 0, 4, height);
    ctx.fillRect(fx + faceW - 4, 0, 4, height);

    if (face === 0) {
      // Front (+Z): tall arched dark doorway
      ctx.fillStyle = '#100a07';
      ctx.beginPath();
      ctx.moveTo(cx - faceW * 0.28, height);
      ctx.lineTo(cx - faceW * 0.22, height * 0.32);
      ctx.quadraticCurveTo(cx, height * 0.08, cx + faceW * 0.22, height * 0.32);
      ctx.lineTo(cx + faceW * 0.28, height);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#927c5c';
      ctx.lineWidth = 4;
      ctx.stroke();
    } else if (face === 3) {
      // Rear small tribal vent
      ctx.fillStyle = '#15100c';
      ctx.beginPath();
      ctx.moveTo(cx, height * 0.24);
      ctx.quadraticCurveTo(cx + faceW * 0.24, height * 0.58, cx, height * 0.9);
      ctx.quadraticCurveTo(cx - faceW * 0.24, height * 0.58, cx, height * 0.24);
      ctx.closePath();
      ctx.fill();
    } else {
      // Flanks: Bold painted arch shield carrying this tribe's unique emblem logo!
      ctx.fillStyle = 'rgba(20, 15, 10, 0.36)';
      ctx.beginPath();
      ctx.moveTo(cx - faceW * 0.27, height * 0.92);
      ctx.quadraticCurveTo(cx - faceW * 0.29, height * 0.44, cx, height * 0.16);
      ctx.quadraticCurveTo(cx + faceW * 0.29, height * 0.44, cx + faceW * 0.27, height * 0.92);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = emblemBright;
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.stroke();

      drawTribeEmblemGlyph(
        ctx,
        team,
        cx,
        height * 0.58,
        faceW * 0.21,
        emblemBright,
        emblemDark,
      );
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates the steep 6-faceted roof spire texture with team-colored tribal
 * flame triangles for all 4 teams (Team 1 Blue, Team 2 Red, Team 3 Yellow, Team 4 Green).
 */
export function createHutTeamSpireTexture(
  team: UnitTeamId,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  if (team === 1) {
    return createLevel1SpireTexture(maxAnisotropy);
  }

  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(4600 + team * 19);

  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0.0, '#6e4a2f');
  baseGrad.addColorStop(0.55, '#9b7550');
  baseGrad.addColorStop(1.0, '#785537');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 480; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(235, 205, 162, 0.22)' : 'rgba(38, 22, 12, 0.26)';
    ctx.fillRect(rand() * width, rand() * height, 2, 14 + rand() * 24);
  }

  const flamePalettes: Record<Exclude<UnitTeamId, 1>, [string, string, string]> = {
    2: ['#ff6e54', '#e02d1c', '#99150b'],
    3: ['#ffe169', '#f2ae16', '#b37106'],
    4: ['#6ff2a8', '#1fd173', '#0e7d43'],
    5: ['#ffd070', '#ff8c1a', '#ad4706'],
    6: ['#7affdf', '#18d9ac', '#0a7a61'],
    7: ['#ff94c4', '#e64289', '#8c164b'],
    8: ['#b8f3ff', '#46d2ff', '#1076a6'],
  };
  const [cTop, cMid, cBot] = flamePalettes[team];

  const facetW = width / 6;
  for (let i = 0; i < 6; i++) {
    const fx = i * facetW;
    const cx = fx + facetW * 0.5;
    const g = ctx.createLinearGradient(0, height * 0.14, 0, height * 0.94);
    g.addColorStop(0.0, cTop);
    g.addColorStop(0.45, cMid);
    g.addColorStop(1.0, cBot);

    ctx.beginPath();
    ctx.moveTo(cx, height * 0.12);
    ctx.lineTo(cx + facetW * 0.34, height * 0.94);
    ctx.lineTo(cx - facetW * 0.34, height * 0.94);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();

    ctx.strokeStyle = '#8b6440';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, height * 0.22);
    ctx.lineTo(cx, height * 0.95);
    ctx.stroke();

    ctx.fillStyle = 'rgba(42, 20, 10, 0.55)';
    ctx.fillRect(fx, 0, 4, height);
    ctx.fillRect(fx + facetW - 4, 0, 4, height);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a seamless, tileable painterly cumulus cloud blanket texture
 * (with sunlit ivory tops, soft silver-blue undersides, and feathered alpha).
 * When `dense` is true, overlapping cloud banks leave only tiny wispy gaps.
 */
export function createCloudCanopyTexture(
  dense: boolean,
  seed: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(seed);

  ctx.clearRect(0, 0, size, size);

  if (dense) {
    // Soft overcast under-mist so dense layers nearly completely obscure terrain
    ctx.fillStyle = 'rgba(218, 229, 240, 0.72)';
    ctx.fillRect(0, 0, size, size);
  }

  // Paint wrapped radial puffs across all 9 periodic tiles for seamless UVs
  const paintWrappedPuff = (
    cx: number,
    cy: number,
    r: number,
    innerColor: string,
    midColor: string,
    outerColor: string,
  ) => {
    for (let ox = -size; ox <= size; ox += size) {
      if (cx + ox + r < 0 || cx + ox - r > size) continue;
      for (let oy = -size; oy <= size; oy += size) {
        if (cy + oy + r < 0 || cy + oy - r > size) continue;
        const px = cx + ox;
        const py = cy + oy;
        const grad = ctx.createRadialGradient(px, py, r * 0.08, px, py, r);
        grad.addColorStop(0.0, innerColor);
        grad.addColorStop(0.55, midColor);
        grad.addColorStop(1.0, outerColor);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  // Pass 1: Cool blue-gray cloud undersides (cumulus depth)
  const underCount = dense ? 48 : 26;
  for (let i = 0; i < underCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = (dense ? 64 : 52) + rand() * (dense ? 78 : 66);
    paintWrappedPuff(
      x,
      y,
      r,
      dense ? 'rgba(176, 196, 218, 0.56)' : 'rgba(182, 200, 220, 0.42)',
      dense ? 'rgba(190, 208, 226, 0.34)' : 'rgba(196, 212, 228, 0.22)',
      'rgba(196, 212, 228, 0)',
    );
  }

  // Pass 2: Bright billowing cumulus body clusters
  const bodyCount = dense ? 74 : 42;
  for (let i = 0; i < bodyCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = (dense ? 46 : 36) + rand() * (dense ? 62 : 54);
    paintWrappedPuff(
      x,
      y,
      r,
      dense ? 'rgba(244, 248, 253, 0.72)' : 'rgba(242, 247, 253, 0.58)',
      dense ? 'rgba(232, 240, 249, 0.44)' : 'rgba(226, 236, 246, 0.28)',
      'rgba(226, 236, 246, 0)',
    );
  }

  // Pass 3: Sunlit ivory-white cloud crown highlights
  const crownCount = dense ? 56 : 30;
  for (let i = 0; i < crownCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 24 + rand() * 44;
    paintWrappedPuff(
      x - 6,
      y - 6,
      r,
      'rgba(255, 255, 255, 0.68)',
      'rgba(248, 251, 255, 0.32)',
      'rgba(248, 251, 255, 0)',
    );
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const normalMapCache = new WeakMap<
  THREE.CanvasTexture,
  Map<number, THREE.CanvasTexture>
>();

/**
 * Generates a tileable tangent-space normal map from any procedural CanvasTexture
 * using a 3x3 Sobel luminance gradient kernel (inspired by poptb-hd 4x surface relief).
 * Results are cached per (sourceTexture, strength) so shared materials incur zero overhead.
 */
export function createNormalMapFromCanvasTexture(
  colorTex: THREE.CanvasTexture,
  strength = 2.4,
): THREE.CanvasTexture {
  const key = Math.round(strength * 100);
  let byStrength = normalMapCache.get(colorTex);
  if (byStrength) {
    const cached = byStrength.get(key);
    if (cached) return cached;
  } else {
    byStrength = new Map();
    normalMapCache.set(colorTex, byStrength);
  }

  const src = colorTex.image as HTMLCanvasElement | undefined;
  const w = src && typeof src.width === 'number' && src.width > 0 ? src.width : 4;
  const h = src && typeof src.height === 'number' && src.height > 0 ? src.height : 4;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');

  if (outCtx && src && typeof src.getContext === 'function') {
    const srcCtx = src.getContext('2d');
    if (srcCtx) {
      const srcData = srcCtx.getImageData(0, 0, w, h).data;
      const lum = new Float32Array(w * h);
      for (let i = 0, p = 0; i < lum.length; i++, p += 4) {
        const a = srcData[p + 3] / 255;
        lum[i] =
          ((0.299 * srcData[p] + 0.587 * srcData[p + 1] + 0.114 * srcData[p + 2]) /
            255) *
          a;
      }

      const outImg = outCtx.createImageData(w, h);
      const dst = outImg.data;
      const sample = (x: number, y: number): number => {
        const wx = ((x % w) + w) % w;
        const wy = ((y % h) + h) % h;
        return lum[wy * w + wx];
      };

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const tl = sample(x - 1, y - 1);
          const t = sample(x, y - 1);
          const tr = sample(x + 1, y - 1);
          const l = sample(x - 1, y);
          const r = sample(x + 1, y);
          const bl = sample(x - 1, y + 1);
          const b = sample(x, y + 1);
          const br = sample(x + 1, y + 1);

          const dx = tr + 2 * r + br - (tl + 2 * l + bl);
          const dy = bl + 2 * b + br - (tl + 2 * t + tr);

          let nx = -dx * strength;
          let ny = -dy * strength;
          let nz = 1.0;
          const invLen = 1 / Math.hypot(nx, ny, nz);
          nx *= invLen;
          ny *= invLen;
          nz *= invLen;

          const idx = (y * w + x) * 4;
          dst[idx] = Math.max(0, Math.min(255, Math.round((nx * 0.5 + 0.5) * 255)));
          dst[idx + 1] = Math.max(0, Math.min(255, Math.round((ny * 0.5 + 0.5) * 255)));
          dst[idx + 2] = Math.max(0, Math.min(255, Math.round((nz * 0.5 + 0.5) * 255)));
          dst[idx + 3] = 255;
        }
      }
      outCtx.putImageData(outImg, 0, 0);
    } else {
      outCtx.fillStyle = '#8080ff';
      outCtx.fillRect(0, 0, w, h);
    }
  } else if (outCtx) {
    outCtx.fillStyle = '#8080ff';
    outCtx.fillRect(0, 0, w, h);
  }

  const normalTex = new THREE.CanvasTexture(outCanvas);
  normalTex.colorSpace = THREE.NoColorSpace;
  normalTex.wrapS = colorTex.wrapS;
  normalTex.wrapT = colorTex.wrapT;
  normalTex.repeat.copy(colorTex.repeat);
  normalTex.anisotropy = Math.max(4, colorTex.anisotropy || 4);
  normalTex.needsUpdate = true;

  byStrength.set(key, normalTex);
  return normalTex;
}



