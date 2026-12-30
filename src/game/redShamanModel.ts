import * as THREE from 'three';

/**
 * High-detail articulated procedural 3D Red Shaman (Crimson Shaman) model.
 *
 * Closely follows the detailed tribal shaman concept:
 *  - Sculpted carved wooden tribal mask with red geometric war-paint, raised
 *    ivory forehead crest, crimson-rimmed hollow eye sockets, stern carved
 *    features, braided dreadlocks with beads, bronze hoop earrings, and a
 *    dense layered raven/crimson/ivory barbed feather crown
 *  - Draped asymmetrical crimson shoulder mantle (replacing any puffy cowl),
 *    weathered crimson tunic, tightly contoured tooled-leather crossed chest
 *    bandoliers with bone plaques & brass rivets
 *  - Double-layered sweeping tattered cloak: ornate coral-swirl crimson outer
 *    mantle and glowing ember-rune obsidian inner lining
 *  - Fur waist trim, layered dark leather buckled belts, rounded stitched hip
 *    pouch, tan fur flank pelts, carved talisman, and ragged crimson-glyph
 *    front loincloth tabard
 *  - Warm bronze muscular arms with shoulder tribal tattoo, patterned crimson
 *    armbands, fur-trimmed carved leather bracers, and sculpted hands
 *  - Olive-charcoal trousers, shaggy layered fur boot cuffs, and cross-strapped
 *    dark brown leather boots seated flush at y = 0
 *  - Gnarled dark driftwood spiral staff with organic tapered flame-branch
 *    thorns, glowing ruby inner crook channel, hemp & crimson cord bindings,
 *    barred hanging feathers, crimson crown feathers, and dangling charm
 *  - Built at ~2.95 world units tall (staff top ~3.32), feet flush at y = 0,
 *    facing +Z.
 */

export interface RedShaman3DModel {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  capePivot: THREE.Group;
  loinclothPivot: THREE.Group;
  leftLegGroup: THREE.Group;
  rightLegGroup: THREE.Group;
  leftArmGroup: THREE.Group;
  rightArmGroup: THREE.Group;
  staffGroup: THREE.Group;
  staffCharmGroup: THREE.Group;
  staffGlowSprite: THREE.Sprite;
  staffSpiralMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

interface SharedRedShamanTextures {
  maskMap: THREE.CanvasTexture;
  maskBump: THREE.CanvasTexture;
  cloakOuterMap: THREE.CanvasTexture;
  cloakInnerMap: THREE.CanvasTexture;
  cloakInnerEmissive: THREE.CanvasTexture;
  mantleMap: THREE.CanvasTexture;
  tunicMap: THREE.CanvasTexture;
  clothBump: THREE.CanvasTexture;
  strapLeatherMap: THREE.CanvasTexture;
  bracerMap: THREE.CanvasTexture;
  loinclothMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  featherDarkMap: THREE.CanvasTexture;
  featherRedMap: THREE.CanvasTexture;
  featherPaleMap: THREE.CanvasTexture;
  skinArmRightMap: THREE.CanvasTexture;
  glowTex: THREE.CanvasTexture;
}

let cachedTextures: SharedRedShamanTextures | null = null;

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  wrapS: THREE.Wrapping = THREE.ClampToEdgeWrapping,
  wrapT: THREE.Wrapping = THREE.ClampToEdgeWrapping,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.anisotropy = 4;
  return tex;
}

function finalizeDataTex(
  canvas: HTMLCanvasElement,
  wrapS: THREE.Wrapping = THREE.ClampToEdgeWrapping,
  wrapT: THREE.Wrapping = THREE.ClampToEdgeWrapping,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.anisotropy = 4;
  return tex;
}

function makeMaskTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const btx = b.getContext('2d')!;

  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, size, size);

  // Dark carved weathered wood base
  const bg = ctx.createRadialGradient(256, 230, 40, 256, 256, 290);
  bg.addColorStop(0, '#8d6c4d');
  bg.addColorStop(0.55, '#684c35');
  bg.addColorStop(1, '#3d2a1c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Vertical carved wood grain striations
  for (let i = 0; i < 90; i++) {
    const x = (i / 90) * size;
    const dark = i % 3 === 0;
    ctx.strokeStyle = dark
      ? 'rgba(38, 22, 12, 0.24)'
      : 'rgba(195, 162, 124, 0.14)';
    ctx.lineWidth = 1.5 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + Math.sin(i * 0.7) * 10,
      170,
      x - Math.cos(i * 0.5) * 10,
      340,
      x,
      size,
    );
    ctx.stroke();

    btx.strokeStyle = dark ? '#646464' : '#969696';
    btx.lineWidth = 2;
    btx.beginPath();
    btx.moveTo(x, 0);
    btx.lineTo(x + Math.sin(i) * 4, size);
    btx.stroke();
  }

  // Raised ivory-bone center forehead plate
  const plateGrad = ctx.createLinearGradient(256, 10, 256, 180);
  plateGrad.addColorStop(0, '#bfa078');
  plateGrad.addColorStop(0.65, '#9d7c56');
  plateGrad.addColorStop(1, '#7a5c3e');
  ctx.fillStyle = plateGrad;
  ctx.beginPath();
  ctx.moveTo(214, 18);
  ctx.lineTo(298, 18);
  ctx.lineTo(286, 164);
  ctx.lineTo(256, 200);
  ctx.lineTo(226, 164);
  ctx.closePath();
  ctx.fill();

  btx.fillStyle = '#c8c8c8';
  btx.beginPath();
  btx.moveTo(214, 18);
  btx.lineTo(298, 18);
  btx.lineTo(286, 164);
  btx.lineTo(256, 200);
  btx.lineTo(226, 164);
  btx.closePath();
  btx.fill();

  // Sharp crimson forehead war-paint chevrons
  ctx.strokeStyle = '#a81e22';
  ctx.fillStyle = '#921a1e';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(118, 92);
  ctx.lineTo(256, 194);
  ctx.lineTo(394, 92);
  ctx.stroke();

  ctx.strokeStyle = '#c82e30';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(154, 60);
  ctx.lineTo(256, 142);
  ctx.lineTo(358, 60);
  ctx.stroke();

  // Forehead carved notches flanking center plate
  ctx.fillStyle = '#b42326';
  for (const dir of [-1, 1] as const) {
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(256 + dir * (58 + k * 28), 112 - k * 12);
      ctx.lineTo(256 + dir * (74 + k * 28), 126 - k * 12);
      ctx.lineTo(256 + dir * (62 + k * 28), 178 - k * 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Bone-trimmed fierce arched brow ridges
  ctx.strokeStyle = '#c9ae88';
  ctx.lineWidth = 16;
  for (const dir of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(256 + dir * 24, 214);
    ctx.quadraticCurveTo(256 + dir * 88, 174, 256 + dir * 158, 208);
    ctx.stroke();

    btx.strokeStyle = '#dcdcdc';
    btx.lineWidth = 18;
    btx.beginPath();
    btx.moveTo(256 + dir * 24, 214);
    btx.quadraticCurveTo(256 + dir * 88, 174, 256 + dir * 158, 208);
    btx.stroke();
  }

  // Crimson-rimmed deep hollow eye sockets
  for (const dir of [-1, 1] as const) {
    const ex = 256 + dir * 92;
    const ey = 240;

    // Outer carved rim
    ctx.fillStyle = '#b81d22';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 62, 36, dir * -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Inner bright crimson inner rim edge
    ctx.strokeStyle = '#e0282c';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 48, 24, dir * -0.18, 0, Math.PI * 2);
    ctx.stroke();

    // Deep pitch-black hollow socket
    ctx.fillStyle = '#0e0708';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 43, 21, dir * -0.18, 0, Math.PI * 2);
    ctx.fill();

    btx.fillStyle = '#181818';
    btx.beginPath();
    btx.ellipse(ex, ey, 50, 26, dir * -0.18, 0, Math.PI * 2);
    btx.fill();
  }

  // Carved nose bridge highlight & nostrils
  ctx.fillStyle = '#9c7852';
  ctx.beginPath();
  ctx.moveTo(234, 204);
  ctx.lineTo(278, 204);
  ctx.lineTo(286, 336);
  ctx.lineTo(256, 352);
  ctx.lineTo(226, 336);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#b82226';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(256, 202);
  ctx.lineTo(256, 324);
  ctx.stroke();

  btx.fillStyle = '#e2e2e2';
  btx.beginPath();
  btx.moveTo(240, 202);
  btx.lineTo(272, 202);
  btx.lineTo(278, 334);
  btx.lineTo(256, 348);
  btx.lineTo(234, 334);
  btx.closePath();
  btx.fill();

  // Flowing carved cheekbone red swirls & ivory accent bands
  for (const dir of [-1, 1] as const) {
    ctx.strokeStyle = '#ab2024';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(256 + dir * 168, 232);
    ctx.quadraticCurveTo(
      256 + dir * 184,
      316,
      256 + dir * 92,
      376,
    );
    ctx.stroke();

    ctx.strokeStyle = '#c8aa84';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(256 + dir * 144, 286);
    ctx.quadraticCurveTo(
      256 + dir * 138,
      336,
      256 + dir * 74,
      362,
    );
    ctx.stroke();

    ctx.strokeStyle = '#a81e22';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(256 + dir * 130, 328);
    ctx.lineTo(256 + dir * 68, 412);
    ctx.stroke();

    btx.strokeStyle = '#b4b4b4';
    btx.lineWidth = 10;
    btx.beginPath();
    btx.moveTo(256 + dir * 144, 286);
    btx.quadraticCurveTo(
      256 + dir * 138,
      336,
      256 + dir * 74,
      362,
    );
    btx.stroke();
  }

  // Stern carved lips & jaw border
  ctx.fillStyle = '#382419';
  ctx.beginPath();
  ctx.ellipse(256, 392, 54, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#c6a278';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(202, 382);
  ctx.quadraticCurveTo(256, 370, 310, 382);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(208, 404);
  ctx.quadraticCurveTo(256, 416, 304, 404);
  ctx.stroke();

  // Carved chin red & bone vertical stripes
  ctx.fillStyle = '#a81e22';
  ctx.fillRect(246, 416, 20, 74);
  ctx.fillStyle = '#c6a880';
  ctx.fillRect(216, 422, 16, 62);
  ctx.fillRect(280, 422, 16, 62);

  // Subtle dark rim vignette around mask perimeter
  const vig = ctx.createRadialGradient(256, 256, 170, 256, 256, 275);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(18,10,8,0.68)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);

  return {
    map: finalizeColorTex(c),
    bump: finalizeDataTex(b),
  };
}

function makeClothBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? '#727272' : '#8e8e8e';
    ctx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, 0, 2, size);
  }
  return finalizeDataTex(c, THREE.RepeatWrapping, THREE.RepeatWrapping);
}

function drawSpiral(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  dir: number,
  turns = 2.4,
) {
  ctx.beginPath();
  const steps = 34;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = dir * t * Math.PI * turns;
    const rr = r * (1 - t * 0.78);
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function makeCloakOuterTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#961e20');
  grad.addColorStop(0.28, '#7c181d');
  grad.addColorStop(0.72, '#531117');
  grad.addColorStop(1, '#30090e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Diagonal wool weave & faint soot folds
  ctx.strokeStyle = 'rgba(255, 195, 175, 0.045)';
  ctx.lineWidth = 2;
  for (let i = -size; i < size * 2; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - size * 0.4, size);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const fx = 64 + i * 76;
    const fg = ctx.createLinearGradient(fx - 26, 0, fx + 26, 0);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.5, 'rgba(0,0,0,0.28)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 26, 0, 52, size);
  }

  // Ornate tribal coral-red spirals
  ctx.strokeStyle = '#df483a';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  drawSpiral(ctx, 108, 118, 66, 1, 2.5);
  drawSpiral(ctx, 256, 86, 52, -1, 2.3);
  drawSpiral(ctx, 404, 118, 66, -1, 2.5);

  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(228, 72, 56, 0.8)';
  drawSpiral(ctx, 148, 286, 60, -1, 2.4);
  drawSpiral(ctx, 364, 286, 60, 1, 2.4);

  // Flowing ribbon border arcs
  ctx.strokeStyle = '#e8523e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(12, 188);
  ctx.quadraticCurveTo(256, 240, 500, 188);
  ctx.stroke();

  // Geometric triangle frieze along top and bottom borders
  ctx.fillStyle = '#e94a38';
  for (let x = 16; x < size; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x - 10, 466);
    ctx.lineTo(x, 444);
    ctx.lineTo(x + 10, 466);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x - 8, 22);
    ctx.lineTo(x, 38);
    ctx.lineTo(x + 8, 22);
    ctx.closePath();
    ctx.fill();
  }

  // Lower crimson diamond runes
  ctx.strokeStyle = '#ef5540';
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    const x = 44 + i * 84;
    const y = 398;
    ctx.beginPath();
    ctx.moveTo(x, y - 34);
    ctx.lineTo(x + 22, y);
    ctx.lineTo(x, y + 34);
    ctx.lineTo(x - 22, y);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = '#f25842';
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fiery scarlet lower hem edge glow
  const hemGrad = ctx.createLinearGradient(0, size - 48, 0, size);
  hemGrad.addColorStop(0, 'rgba(255, 58, 42, 0)');
  hemGrad.addColorStop(0.75, 'rgba(240, 52, 36, 0.65)');
  hemGrad.addColorStop(1, 'rgba(255, 86, 56, 0.92)');
  ctx.fillStyle = hemGrad;
  ctx.fillRect(0, size - 48, size, 48);

  return finalizeColorTex(c);
}

function makeCloakInnerTextures(): {
  map: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const e = document.createElement('canvas');
  e.width = size;
  e.height = size;
  const etx = e.getContext('2d')!;

  // Deep charcoal-obsidian lining base
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#2a1214');
  grad.addColorStop(0.28, '#1a1414');
  grad.addColorStop(0.85, '#171112');
  grad.addColorStop(1, '#320b0c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  etx.fillStyle = '#000000';
  etx.fillRect(0, 0, size, size);

  const drawGlowGlyphs = (g: CanvasRenderingContext2D, color: string, blur: number) => {
    g.save();
    g.strokeStyle = color;
    g.fillStyle = color;
    g.shadowColor = '#ff2818';
    g.shadowBlur = blur;
    g.lineCap = 'round';
    g.lineJoin = 'round';

    // Glowing vertical mystic side columns (diamonds, eyes, spear-points)
    for (const cx of [86, 426]) {
      // Top branching flame rune
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(cx, 128);
      g.lineTo(cx, 250);
      g.moveTo(cx - 24, 176);
      g.quadraticCurveTo(cx, 206, cx + 24, 176);
      g.moveTo(cx - 32, 224);
      g.quadraticCurveTo(cx, 246, cx + 32, 224);
      g.stroke();

      // Big diamond emblem
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(cx, 276);
      g.lineTo(cx + 38, 336);
      g.lineTo(cx, 396);
      g.lineTo(cx - 38, 336);
      g.closePath();
      g.stroke();

      g.beginPath();
      g.arc(cx, 336, 12, 0, Math.PI * 2);
      g.fill();

      // Outer rune tick marks around diamond
      for (let i = 0; i < 6; i++) {
        const y = 414 + (i % 3) * 20;
        g.beginPath();
        g.arc(cx - 26 + Math.floor(i / 3) * 52, y, 4, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Center dark subtle runes
    g.lineWidth = 5;
    g.globalAlpha = 0.7;
    for (const cx of [190, 322]) {
      g.beginPath();
      g.moveTo(cx, 300);
      g.lineTo(cx + 18, 336);
      g.lineTo(cx, 372);
      g.lineTo(cx - 18, 336);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.arc(cx, 412, 16, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(cx, 412, 5, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;

    // Vivid glowing ember edges along outer hem & side edges
    const edgeGradL = g.createLinearGradient(0, 0, 44, 0);
    edgeGradL.addColorStop(0, '#ff4830');
    edgeGradL.addColorStop(1, 'rgba(255,40,24,0)');
    g.fillStyle = edgeGradL;
    g.fillRect(0, 0, 44, size);

    const edgeGradR = g.createLinearGradient(size, 0, size - 44, 0);
    edgeGradR.addColorStop(0, '#ff4830');
    edgeGradR.addColorStop(1, 'rgba(255,40,24,0)');
    g.fillStyle = edgeGradR;
    g.fillRect(size - 44, 0, 44, size);

    const edgeGradB = g.createLinearGradient(0, size, 0, size - 64);
    edgeGradB.addColorStop(0, '#ff5638');
    edgeGradB.addColorStop(0.45, 'rgba(220,38,24,0.6)');
    edgeGradB.addColorStop(1, 'rgba(220,38,24,0)');
    g.fillStyle = edgeGradB;
    g.fillRect(0, size - 64, size, 64);

    // Inner bright triangle hem points
    g.fillStyle = '#ff6a46';
    for (let x = 22; x < size; x += 38) {
      g.beginPath();
      g.moveTo(x - 10, size - 8);
      g.lineTo(x, size - 26);
      g.lineTo(x + 10, size - 8);
      g.closePath();
      g.fill();
    }

    g.restore();
  };

  drawGlowGlyphs(ctx, '#e83e2e', 8);
  drawGlowGlyphs(etx, '#ff3a24', 10);

  return {
    map: finalizeColorTex(c),
    emissive: finalizeColorTex(e),
  };
}

function makeMantleTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#7c171b');
  grad.addColorStop(0.45, '#9d2024');
  grad.addColorStop(0.85, '#6d1317');
  grad.addColorStop(1, '#3b0b0e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle draped fold shading
  for (let i = 0; i < 5; i++) {
    const fy = 30 + i * 44;
    ctx.strokeStyle = 'rgba(20, 4, 6, 0.25)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, fy);
    ctx.quadraticCurveTo(256, fy + 28, w, fy);
    ctx.stroke();
  }

  // Sweeping bold coral spirals across the chest mantle
  ctx.strokeStyle = '#ef4d3c';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  drawSpiral(ctx, 118, 124, 54, 1, 2.35);
  drawSpiral(ctx, 256, 134, 48, -1, 2.35);
  drawSpiral(ctx, 394, 124, 54, -1, 2.35);

  // Lower stitched geometric border band (matches reference closely)
  ctx.fillStyle = '#2d0c0e';
  ctx.fillRect(0, h - 38, w, 38);
  ctx.strokeStyle = '#f05440';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, h - 38);
  ctx.lineTo(w, h - 38);
  ctx.moveTo(0, h - 8);
  ctx.lineTo(w, h - 8);
  ctx.stroke();

  ctx.fillStyle = '#eb4e3a';
  for (let x = 10; x < w; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x - 7, h - 10);
    ctx.lineTo(x, h - 33);
    ctx.lineTo(x + 7, h - 10);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeColorTex(c, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping);
}

function makeTunicTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#9e1f23');
  grad.addColorStop(0.55, '#86191e');
  grad.addColorStop(1, '#581014');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Woven vertical ribbed grain & diagonal creases
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(0,0,0,0.12)' : 'rgba(255,140,120,0.06)';
    ctx.fillRect(x, 0, 2, size);
  }
  ctx.strokeStyle = 'rgba(28, 6, 8, 0.25)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(20 + i * 38, 0);
    ctx.quadraticCurveTo(40 + i * 36, 128, 12 + i * 40, size);
    ctx.stroke();
  }

  // Hand-stitched seam slashes
  ctx.strokeStyle = 'rgba(232, 92, 74, 0.42)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(64, 0);
  ctx.lineTo(148, 256);
  ctx.stroke();

  return finalizeColorTex(c, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping);
}

function makeStrapLeatherTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#473123';
  ctx.fillRect(0, 0, w, h);

  // Edge bevel dark trim
  ctx.fillStyle = '#291a12';
  ctx.fillRect(0, 0, w, 14);
  ctx.fillRect(0, h - 14, w, 14);

  // Carved leather chevron/diagonal tool marks
  ctx.strokeStyle = '#73533d';
  ctx.lineWidth = 4;
  for (let x = 10; x < w; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, 22);
    ctx.lineTo(x + 9, 64);
    ctx.lineTo(x, 106);
    ctx.stroke();
  }

  // Red stitched border accents
  ctx.strokeStyle = '#b4352c';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(w, 18);
  ctx.moveTo(0, h - 18);
  ctx.lineTo(w, h - 18);
  ctx.stroke();
  ctx.setLineDash([]);

  // Brass rivets
  ctx.fillStyle = '#b79662';
  for (let x = 24; x < w; x += 64) {
    ctx.beginPath();
    ctx.arc(x, 64, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeColorTex(c, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping);
}

function makeBracerTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#3b281c';
  ctx.fillRect(0, 0, w, h);

  // Leather wrap grooves
  ctx.strokeStyle = '#22160f';
  ctx.lineWidth = 5;
  for (let y = 22; y < h; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Etched crimson tribal diamonds
  ctx.strokeStyle = '#cf382e';
  ctx.lineWidth = 4;
  for (let x = 32; x < w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 22, 64);
    ctx.lineTo(x, 102);
    ctx.lineTo(x - 22, 64);
    ctx.closePath();
    ctx.stroke();
  }

  return finalizeColorTex(c, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping);
}

function makeLoinclothTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#2a2420');
  grad.addColorStop(0.65, '#211c19');
  grad.addColorStop(1, '#14110f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle weathered red paint spatter & fabric grain
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(180, 42, 36, ${(i % 4) * 0.04 + 0.06})`;
    ctx.beginPath();
    ctx.arc(
      ((i * 73) % 210) + 22,
      ((i * 119) % 440) + 24,
      2 + (i % 5),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Vivid scarlet tribal diamond-eye emblem & chevrons
  ctx.save();
  ctx.strokeStyle = '#e53d2e';
  ctx.fillStyle = '#d93226';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Outer frame chevron border
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(22, 22);
  ctx.lineTo(22, 290);
  ctx.lineTo(128, 434);
  ctx.lineTo(234, 290);
  ctx.lineTo(234, 22);
  ctx.stroke();

  // Inner concentric chevron
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(50, 44);
  ctx.lineTo(50, 268);
  ctx.lineTo(128, 382);
  ctx.lineTo(206, 268);
  ctx.lineTo(206, 44);
  ctx.stroke();

  // Central diamond eye
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(128, 108);
  ctx.lineTo(176, 178);
  ctx.lineTo(128, 248);
  ctx.lineTo(80, 178);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(128, 178, 16, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Side flame triangles
  for (let i = 0; i < 6; i++) {
    const yy = 68 + i * 38;
    ctx.beginPath();
    ctx.moveTo(28, yy);
    ctx.lineTo(46, yy + 10);
    ctx.lineTo(28, yy + 20);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(228, yy);
    ctx.lineTo(210, yy + 10);
    ctx.lineTo(228, yy + 20);
    ctx.closePath();
    ctx.fill();
  }

  // Lower crimson flame tooth border
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 286);
  ctx.lineTo(148, 326);
  ctx.lineTo(128, 362);
  ctx.lineTo(108, 326);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
  return finalizeColorTex(c);
}

function makeWoodTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = w;
  b.height = h;
  const btx = b.getContext('2d')!;

  ctx.fillStyle = '#6c492e';
  ctx.fillRect(0, 0, w, h);
  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, w, h);

  // Twisted weathered driftwood bark grain & crevices
  for (let i = 0; i < 72; i++) {
    const x = (i / 72) * w;
    const isCrevice = i % 3 === 0;
    const isHighlight = i % 5 === 0;
    ctx.strokeStyle = isCrevice
      ? 'rgba(34, 20, 10, 0.56)'
      : isHighlight
        ? 'rgba(196, 152, 102, 0.34)'
        : 'rgba(116, 78, 46, 0.25)';
    ctx.lineWidth = isCrevice ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + Math.sin(i * 0.8) * 14,
      h * 0.33,
      x - Math.cos(i * 0.6) * 14,
      h * 0.66,
      x,
      h,
    );
    ctx.stroke();

    btx.strokeStyle = isCrevice ? '#363636' : isHighlight ? '#c8c8c8' : '#8a8a8a';
    btx.lineWidth = 3;
    btx.beginPath();
    btx.moveTo(x, 0);
    btx.bezierCurveTo(
      x + Math.sin(i * 0.8) * 14,
      h * 0.33,
      x - Math.cos(i * 0.6) * 14,
      h * 0.66,
      x,
      h,
    );
    btx.stroke();
  }

  // Painted deep crimson tribal wraps stained into the wood
  ctx.strokeStyle = 'rgba(176, 36, 28, 0.52)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.16);
  ctx.lineTo(w, h * 0.22);
  ctx.moveTo(0, h * 0.58);
  ctx.lineTo(w, h * 0.64);
  ctx.stroke();

  return {
    map: finalizeColorTex(c, THREE.RepeatWrapping, THREE.RepeatWrapping),
    bump: finalizeDataTex(b, THREE.RepeatWrapping, THREE.RepeatWrapping),
  };
}

function makeFeatherTexture(
  base: string,
  tip: string,
  barColor: string,
): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, base);
  grad.addColorStop(0.68, base);
  grad.addColorStop(1, tip);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Diagonal feather barbs
  ctx.strokeStyle = barColor;
  ctx.lineWidth = 3;
  for (let y = 16; y < h; y += 12) {
    ctx.beginPath();
    ctx.moveTo(w / 2, y);
    ctx.lineTo(4, y - 16);
    ctx.moveTo(w / 2, y);
    ctx.lineTo(w - 4, y - 16);
    ctx.stroke();
  }

  // Central dark quill spine
  ctx.strokeStyle = '#140f10';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w / 2, h);
  ctx.lineTo(w / 2, 0);
  ctx.stroke();

  return finalizeColorTex(c);
}

function makeRightArmSkinTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#9c6c4d');
  grad.addColorStop(0.5, '#8f6043');
  grad.addColorStop(1, '#784e35');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle crimson tribal shoulder mark
  ctx.strokeStyle = 'rgba(176, 44, 36, 0.72)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(94, 58);
  ctx.quadraticCurveTo(128, 36, 162, 66);
  ctx.moveTo(106, 86);
  ctx.lineTo(148, 86);
  ctx.stroke();

  return finalizeColorTex(c);
}

function makeGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 198, 178, 0.92)');
  grad.addColorStop(0.32, 'rgba(235, 42, 32, 0.78)');
  grad.addColorStop(0.68, 'rgba(150, 14, 22, 0.25)');
  grad.addColorStop(1, 'rgba(80, 0, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return finalizeColorTex(c);
}

function getSharedTextures(): SharedRedShamanTextures {
  if (cachedTextures) return cachedTextures;
  const mask = makeMaskTextures();
  const cloakInner = makeCloakInnerTextures();
  const wood = makeWoodTextures();
  cachedTextures = {
    maskMap: mask.map,
    maskBump: mask.bump,
    cloakOuterMap: makeCloakOuterTexture(),
    cloakInnerMap: cloakInner.map,
    cloakInnerEmissive: cloakInner.emissive,
    mantleMap: makeMantleTexture(),
    tunicMap: makeTunicTexture(),
    clothBump: makeClothBumpTexture(),
    strapLeatherMap: makeStrapLeatherTexture(),
    bracerMap: makeBracerTexture(),
    loinclothMap: makeLoinclothTexture(),
    woodMap: wood.map,
    woodBump: wood.bump,
    featherDarkMap: makeFeatherTexture('#1f1a1e', '#a99782', 'rgba(80,68,66,0.45)'),
    featherRedMap: makeFeatherTexture('#7c181d', '#241418', 'rgba(204,58,48,0.48)'),
    featherPaleMap: makeFeatherTexture('#cbb08c', '#5e432e', 'rgba(92,64,40,0.46)'),
    skinArmRightMap: makeRightArmSkinTexture(),
    glowTex: makeGlowTexture(),
  };
  return cachedTextures;
}

/**
 * Generates a tapered organic tube BufferGeometry along a CatmullRomCurve3.
 * Used for the gnarled driftwood staff, spiral flame-crook, flame thorns,
 * inner glowing ruby channel, and dreadlocks.
 */
function buildTaperedTubeGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radialSegments: number,
  radiusFn: (t: number, angle: number) => number,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const s = j / radialSegments;
      const angle = s * Math.PI * 2;
      const r = Math.max(0.002, radiusFn(t, angle));
      const sin = Math.sin(angle);
      const cos = -Math.cos(angle);

      v.set(
        pt.x + r * (cos * N.x + sin * B.x),
        pt.y + r * (cos * N.y + sin * B.y),
        pt.z + r * (cos * N.z + sin * B.z),
      );
      positions.push(v.x, v.y, v.z);
      uvs.push(s, t * 2.5);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j;
      const b = a + (radialSegments + 1);
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a flat curved strap ribbon hugging a 3D curve (used for
 * contoured leather chest bandoliers and hip straps).
 */
function buildStrapRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  width: number,
  thickness: number,
  segs = 18,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const radialOut = new THREE.Vector3();
  const side = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tan);
    radialOut.set(pt.x, 0, pt.z).normalize();
    side.crossVectors(tan, radialOut).normalize();

    const hw = width * 0.5;
    const ht = thickness * 0.5;
    const corners: [number, number][] = [
      [-hw, ht],
      [hw, ht],
      [hw, -ht],
      [-hw, -ht],
    ];
    for (let k = 0; k < 4; k++) {
      const [sx, sy] = corners[k];
      positions.push(
        pt.x + side.x * sx + radialOut.x * sy,
        pt.y + side.y * sx + radialOut.y * sy,
        pt.z + side.z * sx + radialOut.z * sy,
      );
      uvs.push(t * 2.4, k === 0 || k === 3 ? 0 : 1);
    }
  }

  for (let i = 0; i < segs; i++) {
    const base = i * 4;
    const next = base + 4;
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      indices.push(base + k, next + k, base + k2, base + k2, next + k, next + k2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Gently arched barbed feather blade geometry with normalized UVs.
 */
function buildFeatherGeometry(
  length: number,
  width: number,
  arch = 0.04,
): THREE.BufferGeometry {
  const segY = 7;
  const segX = 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY; // 0 = base, 1 = tip
    const profile = Math.sin(Math.pow(v, 0.72) * Math.PI);
    const halfW = width * 0.5 * profile * (1 - v * 0.25);
    const y = v * length;
    const zCurve = Math.sin(v * Math.PI) * arch;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX; // 0..1
      const nx = (u - 0.5) * 2; // -1..1
      const zFold = -Math.abs(nx) * 0.012; // subtle V cross-section
      positions.push(nx * halfW, y, zCurve + zFold);
      uvs.push(u, 1 - v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Draped asymmetrical tribal shoulder mantle (replaces puffy torus donut).
 */
function buildSculptedMantleGeometry(): THREE.BufferGeometry {
  const segU = 28;
  const segV = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = high neck collar, 1 = lower shoulder drape edge
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // wraps full 360 around torso, u=0.5 is front (+Z)
      const angle = (u - 0.5) * Math.PI * 2; // 0 = +Z front, +/-PI = back
      const frontFactor = (Math.cos(angle) + 1) * 0.5;
      // Asymmetrical diagonal drape higher on right shoulder (-X), sweeping across chest
      const asymBias = Math.sin(angle) * 0.07;

      const radX = 0.2 + v * (0.28 + frontFactor * 0.01);
      const radZ = 0.17 + v * 0.16;

      // Cloth wave ripples
      const ripple = Math.sin(angle * 4) * 0.014 * v;
      const x = Math.sin(angle) * (radX + ripple);
      const z = Math.cos(angle) * (radZ + ripple) - v * 0.03;

      const drop = v * (0.2 + frontFactor * 0.08 + asymBias);
      const y = 0.59 - drop;

      positions.push(x, y, z);
      uvs.push(u, 1 - v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-detail sweeping jagged tattered cloak mesh (paired as outer crimson +
 * inner glowing-rune obsidian lining via radial offset).
 */
function buildTatteredCloakGeometry(zOffset = 0): THREE.BufferGeometry {
  const segX = 24;
  const segY = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY; // 0 = shoulders, 1 = ragged bottom hem
    const halfWidth = 0.34 + Math.pow(v, 0.88) * 0.56;
    const dropY = -v * 1.44;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX; // 0..1 left -> right
      const nx = (u - 0.5) * 2; // -1..1
      const x = nx * halfWidth;

      // Wrap sides smoothly forward to frame the body silhouette
      const foldWave = Math.sin(u * Math.PI * 6.0) * 0.032 * v;
      const curlZ = -0.17 - v * 0.24 + nx * nx * (0.28 + v * 0.24) + foldWave + zOffset;

      // Dramatic multi-pointed tattered hem notches with long winged outer tips
      const hemT = Math.max(0, (v - 0.68) / 0.32);
      const wingDrop = Math.pow(Math.abs(nx), 1.65) * 0.24 * v;
      const jag =
        hemT *
        (Math.sin(u * Math.PI * 7.0) * 0.095 +
          Math.cos(u * Math.PI * 13.0) * 0.038);

      positions.push(x, dropY - wingDrop + jag, curlZ);
      uvs.push(u, 1 - v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted curved tribal mask shield with contoured cheekbones, brow arch,
 * and tapered chin (facing +Z).
 */
function buildCarvedMaskGeometry(): THREE.BufferGeometry {
  const segX = 16;
  const segY = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY; // 0 = bottom chin, 1 = top crest
    // Mask outline: narrower rounded chin, wide cheekbones, slightly tapered crown
    const chinFactor = Math.sin(v * Math.PI);
    const crownTaper = v > 0.72 ? 1 - (v - 0.72) * 0.85 : 1;
    const halfW = 0.215 * (0.48 + 0.56 * Math.pow(chinFactor, 0.78)) * crownTaper;
    const y = -0.24 + v * 0.52;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX; // 0..1 left -> right
      const nx = (u - 0.5) * 2; // -1..1
      const x = nx * halfW;

      // Wrap around the face curve + slight raised nose ridge & brow curve
      const faceCurve = Math.cos(nx * Math.PI * 0.44) * 0.12;
      const noseRidge =
        Math.exp(-nx * nx * 24) * Math.exp(-Math.pow((v - 0.46) * 3.8, 2)) * 0.042;
      const browArch =
        Math.exp(-Math.pow((v - 0.63) * 7.5, 2)) * (1 - nx * nx * 0.35) * 0.02;
      const eyeRecess =
        (Math.exp(-Math.pow((nx - 0.42) * 4.8, 2)) +
          Math.exp(-Math.pow((nx + 0.42) * 4.8, 2))) *
        Math.exp(-Math.pow((v - 0.53) * 9, 2)) *
        -0.028;

      const z = 0.145 + faceCurve + noseRidge + browArch + eyeRecess;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Ragged jagged front loincloth tabard matching the concept art.
 */
function buildLoinclothGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.22, 0);
  shape.lineTo(0.22, 0);
  shape.lineTo(0.25, -0.52);
  shape.lineTo(0.17, -0.45);
  shape.lineTo(0.13, -0.68);
  shape.lineTo(0.06, -0.58);
  shape.lineTo(0.0, -0.78);
  shape.lineTo(-0.07, -0.6);
  shape.lineTo(-0.14, -0.7);
  shape.lineTo(-0.18, -0.46);
  shape.lineTo(-0.25, -0.52);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.026,
    bevelEnabled: false,
  });
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uv.setXY(i, (px + 0.25) / 0.5, 1 + py / 0.78);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Constructs an articulated high-detail 3D Red Shaman grounded at y = 0, facing +Z.
 */
export function createRedShaman3DModel(scale = 1.0): RedShaman3DModel {
  const tex = getSharedTextures();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Distinct PBR roughness/metalness contrast across wood, cloth, leather, skin, fur, metal
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b6b4c,
      roughness: 0.58,
      metalness: 0.05,
    }),
  );
  const skinArmRightMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.skinArmRightMap,
      roughness: 0.58,
      metalness: 0.05,
    }),
  );
  const maskMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.maskMap,
      bumpMap: tex.maskBump,
      bumpScale: 0.026,
      roughness: 0.52,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
  );
  // Dark shadowed mask eye glow (pulses crimson subtly during spells!)
  const eyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x420608,
      emissive: 0xff1e24,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );
  const tunicMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.tunicMap,
      bumpMap: tex.clothBump,
      bumpScale: 0.012,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );
  const mantleMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.mantleMap,
      bumpMap: tex.clothBump,
      bumpScale: 0.014,
      roughness: 0.84,
      metalness: 0.03,
      side: THREE.DoubleSide,
    }),
  );
  const cloakOuterMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.cloakOuterMap,
      bumpMap: tex.clothBump,
      bumpScale: 0.015,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.BackSide, // outward facing when looking at shaman's back
    }),
  );
  const cloakInnerMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.cloakInnerMap,
      emissive: 0xff2818,
      emissiveMap: tex.cloakInnerEmissive,
      emissiveIntensity: 0.95,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.FrontSide, // inner glowing rune side seen from front/3-quarter view
    }),
  );
  const strapLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.strapLeatherMap,
      roughness: 0.56,
      metalness: 0.1,
    }),
  );
  const bracerMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.bracerMap,
      roughness: 0.52,
      metalness: 0.12,
    }),
  );
  const leatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x452f21,
      roughness: 0.56,
      metalness: 0.08,
    }),
  );
  const darkLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2d1f16,
      roughness: 0.6,
      metalness: 0.1,
    }),
  );
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x252420,
      bumpMap: tex.clothBump,
      bumpScale: 0.008,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const furMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c534a,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );
  const furTanMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x826a4d,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );
  const loinclothMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.loinclothMap,
      bumpMap: tex.clothBump,
      bumpScale: 0.01,
      roughness: 0.86,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e1819,
      roughness: 0.84,
      metalness: 0.04,
    }),
  );
  const silverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2cbd2,
      roughness: 0.28,
      metalness: 0.88,
    }),
  );
  const bronzeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb9925a,
      roughness: 0.34,
      metalness: 0.82,
    }),
  );
  const boneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd0b892,
      roughness: 0.52,
      metalness: 0.04,
    }),
  );
  const featherDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.featherDarkMap,
      roughness: 0.72,
      metalness: 0.05,
      side: THREE.DoubleSide,
    }),
  );
  const featherRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.featherRedMap,
      roughness: 0.64,
      metalness: 0.05,
      side: THREE.DoubleSide,
    }),
  );
  const featherPaleMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.featherPaleMap,
      roughness: 0.74,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const staffWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.woodMap,
      bumpMap: tex.woodBump,
      bumpScale: 0.024,
      roughness: 0.76,
      metalness: 0.03,
    }),
  );
  const staffWrapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b7f5e,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const crimsonCordMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa82224,
      roughness: 0.72,
      metalness: 0.06,
    }),
  );
  // Glowing ruby inner channel tucked inside the carved dark wood spiral crook
  const staffSpiralMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd62420,
      emissive: 0xff2c1a,
      emissiveIntensity: 1.0,
      roughness: 0.36,
      metalness: 0.1,
    }),
  );
  const staffGlowSpriteMat = trackMat(
    new THREE.SpriteMaterial({
      map: tex.glowTex,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const addShadowMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(trackGeo(geo), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. LEGS, SHAGGY FUR CUFFS & MULTI-STRAPPED TRIBAL BOOTS (hip y = 0.94)
  // =========================================================================
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.195, 0.94, 0);

    // Thigh (draped dark olive-charcoal trousers)
    const thigh = addShadowMesh(
      leg,
      new THREE.CylinderGeometry(0.148, 0.128, 0.42, 12),
      pantsMat,
    );
    thigh.position.set(0, -0.2, 0);

    // Knee fold
    const knee = addShadowMesh(
      leg,
      new THREE.SphereGeometry(0.128, 12, 10),
      pantsMat,
    );
    knee.position.set(0, -0.42, 0.015);

    const shin = addShadowMesh(
      leg,
      new THREE.CylinderGeometry(0.118, 0.104, 0.28, 12),
      pantsMat,
    );
    shin.position.set(0, -0.54, 0);

    // Layered shaggy grey-brown fur boot cuff (no puffy donut!)
    const furBand = addShadowMesh(
      leg,
      new THREE.CylinderGeometry(0.132, 0.148, 0.09, 12),
      furMat,
    );
    furBand.position.set(0, -0.535, 0);

    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const tuftLen = 0.13 + (i % 3) * 0.032;
      const tuft = addShadowMesh(
        leg,
        new THREE.ConeGeometry(0.036, tuftLen, 5),
        i === 2 && side === 1 ? crimsonCordMat : furMat,
      );
      tuft.position.set(
        Math.cos(a) * 0.136,
        -0.59 - (i % 2) * 0.015,
        Math.sin(a) * 0.136,
      );
      tuft.rotation.x = Math.PI + Math.sin(a) * 0.24;
      tuft.rotation.z = -Math.cos(a) * 0.24;
    }

    // Dark brown leather boot shaft
    const bootShaft = addShadowMesh(
      leg,
      new THREE.CylinderGeometry(0.114, 0.102, 0.34, 12),
      darkLeatherMat,
    );
    bootShaft.position.set(0, -0.71, 0);

    // Criss-cross leather wrap straps around calf & ankle
    for (const [sy, tilt] of [
      [-0.65, 0.18],
      [-0.71, -0.22],
      [-0.78, 0.12],
    ] as const) {
      const wrap = addShadowMesh(
        leg,
        new THREE.TorusGeometry(0.11, 0.014, 6, 12),
        leatherMat,
      );
      wrap.rotation.x = Math.PI / 2 + tilt;
      wrap.position.set(0, sy, 0);
    }

    // Sculpted boot sole & stitched rounded toe planted flush at world y = 0
    const sole = addShadowMesh(
      leg,
      new THREE.BoxGeometry(0.19, 0.045, 0.33),
      hairMat,
    );
    sole.position.set(0, -0.917, 0.07);

    const foot = addShadowMesh(
      leg,
      new THREE.BoxGeometry(0.175, 0.095, 0.28),
      darkLeatherMat,
    );
    foot.position.set(0, -0.86, 0.055);

    const toe = addShadowMesh(
      leg,
      new THREE.SphereGeometry(0.088, 12, 10),
      darkLeatherMat,
    );
    toe.scale.set(0.98, 0.62, 1.25);
    toe.position.set(0, -0.865, 0.18);

    const footStrap = addShadowMesh(
      leg,
      new THREE.TorusGeometry(0.085, 0.012, 6, 10),
      leatherMat,
    );
    footStrap.rotation.y = Math.PI / 2;
    footStrap.position.set(0, -0.855, 0.12);

    return leg;
  };

  const leftLegGroup = buildLeg(1);
  const rightLegGroup = buildLeg(-1);
  bodyPivot.add(leftLegGroup, rightLegGroup);

  // =========================================================================
  // 2. PELVIS, FUR WAIST TRIM, DOUBLE BELTS, POUCH, PELTS & LOINCLOTH
  // =========================================================================
  const pelvis = addShadowMesh(
    bodyPivot,
    new THREE.CylinderGeometry(0.285, 0.255, 0.25, 14),
    pantsMat,
  );
  pelvis.position.set(0, 0.96, 0);

  // Shaggy fur waistband peeking out above the belt
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const tuft = addShadowMesh(
      bodyPivot,
      new THREE.ConeGeometry(0.044, 0.11, 5),
      furMat,
    );
    tuft.position.set(Math.cos(a) * 0.288, 1.155, Math.sin(a) * 0.238);
    tuft.rotation.z = -Math.cos(a) * 0.22;
    tuft.rotation.x = Math.sin(a) * 0.22;
  }

  // Primary horizontal tooled leather waist belt
  const belt = addShadowMesh(
    bodyPivot,
    new THREE.CylinderGeometry(0.312, 0.302, 0.145, 16),
    strapLeatherMat,
  );
  belt.scale.set(1.04, 1.0, 0.85);
  belt.position.set(0, 1.075, 0);

  // Secondary lower angled strap running down to the left hip pouch
  const pouchStrapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.28, 1.05, 0.09),
    new THREE.Vector3(0.0, 1.0, 0.275),
    new THREE.Vector3(0.31, 0.96, 0.14),
    new THREE.Vector3(0.28, 0.99, -0.14),
  ]);
  addShadowMesh(
    bodyPivot,
    buildStrapRibbonGeometry(pouchStrapCurve, 0.048, 0.022, 18),
    leatherMat,
  );

  // Rectangular silver-iron belt buckle frame + pin on front (+Z)
  const bTop = addShadowMesh(bodyPivot, new THREE.BoxGeometry(0.11, 0.022, 0.028), silverMat);
  bTop.position.set(-0.02, 1.115, 0.268);
  const bBot = addShadowMesh(bodyPivot, new THREE.BoxGeometry(0.11, 0.022, 0.028), silverMat);
  bBot.position.set(-0.02, 1.035, 0.268);
  const bL = addShadowMesh(bodyPivot, new THREE.BoxGeometry(0.022, 0.096, 0.028), silverMat);
  bL.position.set(-0.068, 1.075, 0.268);
  const bR = addShadowMesh(bodyPivot, new THREE.BoxGeometry(0.022, 0.096, 0.028), silverMat);
  bR.position.set(0.028, 1.075, 0.268);
  const bPin = addShadowMesh(bodyPivot, new THREE.BoxGeometry(0.055, 0.016, 0.032), silverMat);
  bPin.position.set(0.005, 1.075, 0.275);

  // Rounded stitched leather hip pouch with brass button (+X)
  const pouchGroup = new THREE.Group();
  pouchGroup.position.set(0.33, 0.92, 0.11);
  pouchGroup.rotation.z = 0.22;
  pouchGroup.rotation.y = 0.35;
  bodyPivot.add(pouchGroup);

  const pouchBody = addShadowMesh(
    pouchGroup,
    new THREE.SphereGeometry(0.105, 12, 10),
    leatherMat,
  );
  pouchBody.scale.set(0.75, 1.05, 1.0);

  const pouchFlap = addShadowMesh(
    pouchGroup,
    new THREE.CylinderGeometry(0.088, 0.095, 0.08, 10),
    darkLeatherMat,
  );
  pouchFlap.scale.set(0.78, 1.0, 1.0);
  pouchFlap.position.set(0.012, 0.045, 0);

  const pouchStud = addShadowMesh(
    pouchGroup,
    new THREE.SphereGeometry(0.016, 6, 6),
    bronzeMat,
  );
  pouchStud.position.set(0.075, 0.01, 0);

  // Tan shaggy hip fur pelts + carved bone talisman (-X)
  for (let i = 0; i < 4; i++) {
    const pelt = addShadowMesh(
      bodyPivot,
      new THREE.ConeGeometry(0.078, 0.34 + (i % 2) * 0.08, 6),
      i % 2 === 0 ? furTanMat : furMat,
    );
    pelt.rotation.x = Math.PI + 0.12;
    pelt.rotation.z = -(0.18 + i * 0.11);
    pelt.position.set(-0.24 - i * 0.032, 0.84, 0.14 - i * 0.065);
  }
  const talismanCord = addShadowMesh(
    bodyPivot,
    new THREE.CylinderGeometry(0.008, 0.008, 0.14, 5),
    darkLeatherMat,
  );
  talismanCord.position.set(-0.21, 0.94, 0.215);
  const hipCharm = addShadowMesh(
    bodyPivot,
    new THREE.CylinderGeometry(0.044, 0.056, 0.11, 7),
    boneMat,
  );
  hipCharm.scale.set(1.0, 1.0, 0.45);
  hipCharm.position.set(-0.21, 0.83, 0.22);

  // Articulated jagged front loincloth tabard & tattered side/back flaps
  const loinclothPivot = new THREE.Group();
  loinclothPivot.position.set(0, 1.01, 0);
  bodyPivot.add(loinclothPivot);

  const frontTabard = addShadowMesh(
    loinclothPivot,
    buildLoinclothGeometry(),
    loinclothMat,
  );
  frontTabard.position.set(0, 0, 0.245);
  frontTabard.rotation.x = -0.06;

  // Ragged side skirt flaps framing the tabard
  for (const side of [-1, 1] as const) {
    const flap = addShadowMesh(
      loinclothPivot,
      new THREE.ConeGeometry(0.16, 0.48, 5),
      darkLeatherMat,
    );
    flap.scale.set(1.1, 1.0, 0.35);
    flap.rotation.x = Math.PI;
    flap.rotation.z = side * 0.18;
    flap.position.set(side * 0.25, -0.26, 0.08);
  }

  const backTabard = addShadowMesh(
    loinclothPivot,
    new THREE.BoxGeometry(0.42, 0.56, 0.04),
    pantsMat,
  );
  backTabard.position.set(0, -0.28, -0.23);

  // =========================================================================
  // 3. TORSO, TEXTURED TUNIC, CONTOURED BANDOLIERS, MANTLE & DUAL-LAYER CLOAK
  // =========================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 1.12, 0);
  bodyPivot.add(torsoGroup);

  const chest = addShadowMesh(
    torsoGroup,
    new THREE.CylinderGeometry(0.325, 0.275, 0.6, 16),
    tunicMat,
  );
  chest.position.set(0, 0.29, 0);
  chest.scale.set(1.06, 1.0, 0.82);

  // Tightly contoured crossed tooled-leather chest bandoliers wrapping torso curve
  const strapCurveA = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.27, 0.54, 0.15),
    new THREE.Vector3(-0.08, 0.37, 0.268),
    new THREE.Vector3(0.14, 0.16, 0.26),
    new THREE.Vector3(0.28, 0.04, 0.14),
  ]);
  addShadowMesh(
    torsoGroup,
    buildStrapRibbonGeometry(strapCurveA, 0.072, 0.028, 16),
    strapLeatherMat,
  );

  const strapCurveB = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.26, 0.53, 0.16),
    new THREE.Vector3(0.06, 0.34, 0.28),
    new THREE.Vector3(-0.15, 0.15, 0.265),
    new THREE.Vector3(-0.28, 0.04, 0.14),
  ]);
  addShadowMesh(
    torsoGroup,
    buildStrapRibbonGeometry(strapCurveB, 0.078, 0.032, 16),
    strapLeatherMat,
  );

  // Subtle carved bone clasp plaque sitting flush where straps cross
  const clasp = addShadowMesh(
    torsoGroup,
    new THREE.BoxGeometry(0.085, 0.095, 0.024),
    boneMat,
  );
  clasp.position.set(0.01, 0.31, 0.292);
  clasp.rotation.z = 0.52;

  // Sculpted draped asymmetrical shoulder mantle (replaces puffy donut torus!)
  const mantle = addShadowMesh(
    torsoGroup,
    buildSculptedMantleGeometry(),
    mantleMat,
  );
  mantle.position.set(0, 0.01, 0);

  // Dual-layer sweeping tattered cloak:
  //  - Outer crimson swirl mantle (visible from behind)
  //  - Inner charcoal lining with glowing crimson runes & fiery edge (seen from front!)
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.54, 0);
  torsoGroup.add(capePivot);

  const capeOuter = addShadowMesh(
    capePivot,
    buildTatteredCloakGeometry(-0.008),
    cloakOuterMat,
  );
  capeOuter.position.set(0, 0.02, -0.02);

  const capeInner = addShadowMesh(
    capePivot,
    buildTatteredCloakGeometry(0.004),
    cloakInnerMat,
  );
  capeInner.position.set(0, 0.02, -0.02);

  // =========================================================================
  // 4. HEAD, CARVED WOODEN MASK, DREADLOCKS, HOOP EARRINGS & FEATHER CROWN
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.62, 0.02);
  torsoGroup.add(headGroup);

  const neck = addShadowMesh(
    headGroup,
    new THREE.CylinderGeometry(0.118, 0.142, 0.18, 12),
    skinMat,
  );
  neck.position.set(0, 0.06, 0);

  // Dark shadowed skull core behind mask
  const skullCore = addShadowMesh(
    headGroup,
    new THREE.SphereGeometry(0.215, 16, 14),
    hairMat,
  );
  skullCore.scale.set(0.92, 1.08, 0.96);
  skullCore.position.set(0, 0.28, -0.02);

  // Sculpted carved wooden tribal mask on the front (+Z)
  const maskMesh = addShadowMesh(
    headGroup,
    buildCarvedMaskGeometry(),
    maskMat,
  );
  maskMesh.position.set(0, 0.27, 0.012);

  // Deep crimson-lit shadow recesses inside the mask's hollow eye sockets
  for (const side of [-1, 1] as const) {
    const eyeSocket = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.036, 10, 8)),
      eyeMat,
    );
    eyeSocket.scale.set(1.25, 0.62, 0.35);
    eyeSocket.position.set(side * 0.072, 0.295, 0.222);
    eyeSocket.rotation.z = side * -0.16;
    headGroup.add(eyeSocket);
  }

  // Hanging braided dreadlocks with bone/bronze beads framing both sides of mask
  for (const side of [-1, 1] as const) {
    for (let d = 0; d < 4; d++) {
      const zOff = 0.06 - d * 0.06;
      const xOff = side * (0.205 + d * 0.015);
      const dreadLen = 0.36 + (d % 2) * 0.11;
      const dreadCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(xOff, 0.36 - d * 0.02, zOff),
        new THREE.Vector3(xOff + side * 0.032, 0.18 - d * 0.02, zOff + 0.015),
        new THREE.Vector3(xOff + side * 0.048, 0.36 - dreadLen, zOff + 0.03),
      ]);
      addShadowMesh(
        headGroup,
        buildTaperedTubeGeometry(dreadCurve, 8, 6, (t) => 0.022 * (1 - t * 0.35)),
        hairMat,
      );

      // Bead on the front two dreadlocks
      if (d < 2) {
        const bead = addShadowMesh(
          headGroup,
          new THREE.CylinderGeometry(0.022, 0.022, 0.038, 6),
          d === 0 ? boneMat : crimsonCordMat,
        );
        bead.position.set(xOff + side * 0.034, 0.14 - d * 0.04, zOff + 0.02);
      }
    }

    // Bronze tribal hoop earring
    const hoop = addShadowMesh(
      headGroup,
      new THREE.TorusGeometry(0.042, 0.008, 6, 12),
      bronzeMat,
    );
    hoop.rotation.y = Math.PI / 2;
    hoop.position.set(side * 0.215, 0.2, 0.035);
  }

  // Dense multi-layered spiky barbed feather headdress (dark raven + crimson + ivory tips)
  const featherLong = trackGeo(buildFeatherGeometry(0.46, 0.115, 0.06));
  const featherMed = trackGeo(buildFeatherGeometry(0.36, 0.095, 0.045));
  const featherShort = trackGeo(buildFeatherGeometry(0.28, 0.08, 0.035));

  // Back outer fan (19 long dark/crimson feathers)
  for (let i = 0; i < 19; i++) {
    const t = i / 18;
    const ang = -Math.PI * 0.86 + t * Math.PI * 1.72;
    const mat =
      i % 4 === 0 ? featherRedMat : i === 13 || i === 14 ? featherPaleMat : featherDarkMat;
    const f = new THREE.Mesh(i % 2 === 0 ? featherLong : featherMed, mat);
    f.castShadow = true;
    const rad = 0.195;
    f.position.set(
      Math.sin(ang) * rad,
      0.34 + Math.cos(ang) * 0.13,
      -0.085 - Math.abs(Math.sin(ang)) * 0.04,
    );
    f.rotation.z = -ang;
    f.rotation.x = -0.3 + Math.cos(ang) * 0.14;
    headGroup.add(f);
  }

  // Secondary inner stagger row for fuller silhouette depth
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const ang = -Math.PI * 0.78 + t * Math.PI * 1.56;
    const f = new THREE.Mesh(
      featherShort,
      i % 3 === 1 ? featherRedMat : featherDarkMat,
    );
    f.castShadow = true;
    const rad = 0.185;
    f.position.set(
      Math.sin(ang) * rad,
      0.33 + Math.cos(ang) * 0.125,
      -0.025 - Math.abs(Math.sin(ang)) * 0.03,
    );
    f.rotation.z = -ang * 1.05;
    f.rotation.x = -0.18;
    headGroup.add(f);
  }

  // 3 carved ivory/pale feathers angled outward on character's left crown (+X)
  for (let k = 0; k < 3; k++) {
    const tf = new THREE.Mesh(featherMed, featherPaleMat);
    tf.castShadow = true;
    tf.position.set(0.14 + k * 0.038, 0.45 - k * 0.055, 0.02);
    tf.rotation.z = -(0.52 + k * 0.36);
    tf.rotation.x = -0.1;
    headGroup.add(tf);
  }

  // =========================================================================
  // 5. MUSCULAR ARMS, TATTOO, ARMBANDS, FUR-TRIMMED BRACERS & HANDS
  // =========================================================================
  const buildArm = (side: -1 | 1): { group: THREE.Group; hand: THREE.Group } => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.36, 0.48, 0.0);

    // Deltoid shoulder
    const shoulder = addShadowMesh(
      arm,
      new THREE.SphereGeometry(0.118, 12, 10),
      side === -1 ? skinArmRightMat : skinMat,
    );
    shoulder.position.set(0, 0, 0);

    // Sculpted tapered bicep
    const bicep = addShadowMesh(
      arm,
      new THREE.CylinderGeometry(0.098, 0.084, 0.32, 12),
      side === -1 ? skinArmRightMat : skinMat,
    );
    bicep.position.set(side * 0.06, -0.17, 0.02);
    bicep.rotation.z = side * 0.28;

    // Crimson patterned tribal armband
    const band = addShadowMesh(
      arm,
      new THREE.CylinderGeometry(0.096, 0.092, 0.052, 12),
      strapLeatherMat,
    );
    band.position.set(side * 0.05, -0.14, 0.02);
    band.rotation.z = side * 0.28;

    const bandStripe = addShadowMesh(
      arm,
      new THREE.TorusGeometry(0.093, 0.011, 6, 12),
      crimsonCordMat,
    );
    bandStripe.rotation.x = Math.PI / 2;
    bandStripe.rotation.y = side * -0.26;
    bandStripe.position.set(side * 0.05, -0.14, 0.02);

    // Forearm wrapped in etched leather bracer
    const bracer = addShadowMesh(
      arm,
      new THREE.CylinderGeometry(0.095, 0.072, 0.32, 12),
      bracerMat,
    );
    bracer.position.set(side * 0.165, -0.4, 0.11);
    bracer.rotation.z = side * 0.34;
    bracer.rotation.x = -0.58;

    // Shaggy dark fur trim around top elbow cuff of bracer
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const tuft = addShadowMesh(
        arm,
        new THREE.ConeGeometry(0.022, 0.065, 5),
        furMat,
      );
      tuft.position.set(
        side * 0.125 + Math.cos(a) * 0.088,
        -0.295,
        0.06 + Math.sin(a) * 0.088,
      );
      tuft.rotation.z = -Math.cos(a) * 0.38;
      tuft.rotation.x = -0.4 + Math.sin(a) * 0.28;
    }

    const hand = new THREE.Group();
    hand.position.set(side * 0.225, -0.535, 0.2);
    arm.add(hand);

    const palm = addShadowMesh(
      hand,
      new THREE.SphereGeometry(0.068, 10, 8),
      skinMat,
    );
    palm.scale.set(0.94, 0.88, 1.18);

    return { group: arm, hand };
  };

  const rightArm = buildArm(-1);
  const leftArm = buildArm(1);
  torsoGroup.add(rightArm.group, leftArm.group);

  // Splayed fingers + thumb on left casting hand
  for (let f = 0; f < 4; f++) {
    const finger = addShadowMesh(
      leftArm.hand,
      new THREE.CylinderGeometry(0.012, 0.009, 0.092, 6),
      skinMat,
    );
    finger.position.set(-0.032 + f * 0.022, -0.066, 0.045);
    finger.rotation.x = -0.38;
    finger.rotation.z = (f - 1.5) * 0.14;
  }
  const leftThumb = addShadowMesh(
    leftArm.hand,
    new THREE.CylinderGeometry(0.014, 0.011, 0.072, 6),
    skinMat,
  );
  leftThumb.position.set(-0.058, -0.028, 0.042);
  leftThumb.rotation.z = 0.72;

  // Curled fingers gripping staff on right hand
  for (let f = 0; f < 4; f++) {
    const finger = addShadowMesh(
      rightArm.hand,
      new THREE.CylinderGeometry(0.012, 0.01, 0.072, 6),
      skinMat,
    );
    finger.position.set(-0.038 + f * 0.022, -0.02, 0.062);
    finger.rotation.x = 1.25;
  }

  // =========================================================================
  // 6. GNARLED DARK DRIFTWOOD SPIRAL STAFF (ORGANIC TAPERED GEOMETRY)
  // =========================================================================
  const staffGroup = new THREE.Group();
  staffGroup.position.set(-0.03, 0.0, 0.045);
  staffGroup.rotation.z = 0.06;
  staffGroup.rotation.x = -0.14;
  rightArm.hand.add(staffGroup);

  // Main gnarled organic wooden shaft with knot bulges & tapered tip
  const shaftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.04, -1.06, 0.0),
    new THREE.Vector3(-0.025, -0.68, 0.025),
    new THREE.Vector3(0.035, -0.24, -0.015),
    new THREE.Vector3(-0.018, 0.28, 0.022),
    new THREE.Vector3(0.025, 0.76, 0.0),
    new THREE.Vector3(0.095, 0.94, 0.01),
  ]);
  addShadowMesh(
    staffGroup,
    buildTaperedTubeGeometry(shaftCurve, 28, 10, (t, angle) => {
      const base = t < 0.08 ? 0.024 + t * 0.34 : 0.044 + t * 0.014;
      const knot = Math.sin(t * 28) * 0.004 + Math.cos(angle * 3 + t * 14) * 0.004;
      return base + knot;
    }),
    staffWoodMat,
  );

  // Detailed hemp & crimson cord criss-cross bindings around lower shaft, grip & neck
  for (const [wy, mat, tilt] of [
    [-0.86, staffWrapMat, 0.22],
    [-0.8, staffWrapMat, -0.18],
    [-0.08, staffWrapMat, 0.14],
    [0.02, crimsonCordMat, -0.22],
    [0.12, staffWrapMat, 0.2],
    [0.58, staffWrapMat, 0.18],
    [0.64, crimsonCordMat, -0.22],
    [0.7, staffWrapMat, 0.16],
    [0.76, crimsonCordMat, -0.12],
  ] as const) {
    const wrap = addShadowMesh(
      staffGroup,
      new THREE.TorusGeometry(0.056, 0.014, 6, 12),
      mat,
    );
    wrap.rotation.x = Math.PI / 2 + tilt;
    wrap.position.set(0.01, wy, 0.01);
  }

  // Hanging leather cord strips mid-shaft
  for (let i = 0; i < 2; i++) {
    const stripCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, -0.16 - i * 0.06, 0.04),
      new THREE.Vector3(-0.11 - i * 0.02, -0.32 - i * 0.08, 0.06),
      new THREE.Vector3(-0.15, -0.46 - i * 0.06, 0.03),
    ]);
    addShadowMesh(
      staffGroup,
      buildTaperedTubeGeometry(stripCurve, 8, 5, (t) => 0.012 * (1 - t * 0.55)),
      staffWrapMat,
    );
  }

  // Twin barred pale tan feathers hanging from the upper staff collar
  for (let i = 0; i < 2; i++) {
    const f = new THREE.Mesh(featherMed, featherPaleMat);
    f.castShadow = true;
    f.position.set(0.045 + i * 0.035, 0.61, 0.048);
    f.rotation.z = -(2.32 + i * 0.36);
    f.rotation.y = 0.22 * i;
    staffGroup.add(f);
  }

  // Sculpted organic gnarled driftwood spiral crook (thick base tapering to sharp curled hook!)
  const outerSpiralPts: THREE.Vector3[] = [];
  const outerSteps = 32;
  for (let i = 0; i <= outerSteps; i++) {
    const t = i / outerSteps;
    const angle = -Math.PI * 0.35 + t * Math.PI * 2.25;
    const radius = 0.33 * (1 - t * 0.72);
    outerSpiralPts.push(
      new THREE.Vector3(
        -0.02 + Math.cos(angle) * radius,
        1.19 + Math.sin(angle) * radius * 1.18,
        0.015 + Math.sin(t * Math.PI) * 0.03,
      ),
    );
  }
  const outerSpiralCurve = new THREE.CatmullRomCurve3(outerSpiralPts);
  addShadowMesh(
    staffGroup,
    buildTaperedTubeGeometry(outerSpiralCurve, 34, 10, (t, angle) => {
      // Thick gnarled branch base tapering smoothly into a razor-sharp curled hook tip
      const taper = 0.068 * Math.pow(1 - t * 0.88, 0.82);
      const ridge = Math.sin(angle * 4 + t * 18) * 0.006 * (1 - t * 0.5);
      return Math.max(0.008, taper + ridge);
    }),
    staffWoodMat,
  );

  // Glowing ruby-crimson inner groove channel tucked inside the spiral curve!
  const innerGlowPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const angle = -Math.PI * 0.3 + t * Math.PI * 2.15;
    const radius = 0.275 * (1 - t * 0.7);
    innerGlowPts.push(
      new THREE.Vector3(
        -0.02 + Math.cos(angle) * radius,
        1.19 + Math.sin(angle) * radius * 1.16,
        0.03 + Math.sin(t * Math.PI) * 0.025,
      ),
    );
  }
  const innerGlowCurve = new THREE.CatmullRomCurve3(innerGlowPts);
  const innerGlowMesh = addShadowMesh(
    staffGroup,
    buildTaperedTubeGeometry(innerGlowCurve, 28, 7, (t) => 0.026 * (1 - t * 0.65)),
    staffSpiralMat,
  );
  innerGlowMesh.castShadow = false;

  // Curved organic flame-branch wood thorns sweeping off the spiral crest
  const branchSpecs = [
    [
      new THREE.Vector3(-0.28, 1.38, 0.01),
      new THREE.Vector3(-0.37, 1.56, 0.02),
      new THREE.Vector3(-0.28, 1.72, 0.01),
    ],
    [
      new THREE.Vector3(-0.14, 1.54, 0.01),
      new THREE.Vector3(-0.2, 1.72, 0.02),
      new THREE.Vector3(-0.08, 1.84, 0.01),
    ],
    [
      new THREE.Vector3(0.02, 1.56, 0.01),
      new THREE.Vector3(0.11, 1.7, 0.01),
      new THREE.Vector3(0.24, 1.76, 0.0),
    ],
    [
      new THREE.Vector3(0.26, 1.24, 0.02),
      new THREE.Vector3(0.39, 1.33, 0.02),
      new THREE.Vector3(0.42, 1.46, 0.01),
    ],
    [
      new THREE.Vector3(0.18, 1.0, 0.01),
      new THREE.Vector3(0.32, 1.08, 0.01),
      new THREE.Vector3(0.36, 1.18, 0.01),
    ],
  ];
  for (const pts of branchSpecs) {
    const bCurve = new THREE.CatmullRomCurve3(pts);
    addShadowMesh(
      staffGroup,
      buildTaperedTubeGeometry(bCurve, 10, 6, (t) => 0.036 * Math.pow(1 - t, 0.85)),
      staffWoodMat,
    );
  }

  // Two vivid crimson feathers protruding from the back of the crook
  for (let i = 0; i < 2; i++) {
    const rf = new THREE.Mesh(featherMed, featherRedMat);
    rf.castShadow = true;
    rf.position.set(0.16, 1.42 - i * 0.07, -0.02);
    rf.rotation.z = -(0.58 + i * 0.44);
    staffGroup.add(rf);
  }

  // Dangling red feather charm beneath the spiral crook
  const staffCharmGroup = new THREE.Group();
  staffCharmGroup.position.set(0.27, 1.1, 0.02);
  staffGroup.add(staffCharmGroup);
  const charmCord = addShadowMesh(
    staffCharmGroup,
    new THREE.CylinderGeometry(0.007, 0.007, 0.2, 5),
    darkLeatherMat,
  );
  charmCord.position.set(0, -0.1, 0);
  const charmFeather = new THREE.Mesh(
    trackGeo(buildFeatherGeometry(0.22, 0.068, 0.02)),
    featherRedMat,
  );
  charmFeather.rotation.x = Math.PI;
  charmFeather.position.set(0, -0.16, 0);
  staffCharmGroup.add(charmFeather);

  // Subtle ruby ember aura glowing softly inside the spiral curl
  const staffGlowSprite = new THREE.Sprite(staffGlowSpriteMat);
  staffGlowSprite.position.set(-0.02, 1.2, 0.065);
  staffGlowSprite.scale.set(0.56, 0.56, 1);
  staffGroup.add(staffGlowSprite);

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return {
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    capePivot,
    loinclothPivot,
    leftLegGroup,
    rightLegGroup,
    leftArmGroup: leftArm.group,
    rightArmGroup: rightArm.group,
    staffGroup,
    staffCharmGroup,
    staffGlowSprite,
    staffSpiralMat,
    eyeMat,
    dispose,
  };
}

/**
 * Animates the articulated 3D Red Shaman across idle, walk, cast, attack,
 * reincarnate, and airborne/tornado states. Zero allocations per frame.
 */
export function animateRedShaman3DModel(
  model: RedShaman3DModel,
  elapsed: number,
  isMoving: boolean,
  castAnim: number,
  attackAnim: number,
  reincarnateAnim: number,
  isAirborne: boolean,
  seed = 0,
): void {
  const t = elapsed + seed;
  const walkPhase = t * 8.4;

  if (isAirborne) {
    model.leftLegGroup.rotation.x = Math.sin(t * 16) * 0.65;
    model.rightLegGroup.rotation.x = -Math.sin(t * 16) * 0.65;
    model.leftArmGroup.rotation.x = -2.1 + Math.sin(t * 14) * 0.4;
    model.leftArmGroup.rotation.z = 0.55;
    model.rightArmGroup.rotation.x = -1.7 + Math.cos(t * 14) * 0.4;
    model.rightArmGroup.rotation.z = -0.5;
    model.capePivot.rotation.x = 0.55 + Math.sin(t * 18) * 0.25;
    model.loinclothPivot.rotation.x = -0.45;
    model.bodyPivot.position.y = 0;
  } else {
    const stride = isMoving ? Math.sin(walkPhase) : 0;
    const bob = isMoving
      ? Math.abs(Math.sin(walkPhase)) * 0.042
      : Math.sin(t * 2.2) * 0.008;

    model.leftLegGroup.rotation.x = stride * 0.56;
    model.rightLegGroup.rotation.x = -stride * 0.56;
    model.bodyPivot.position.y = bob;

    const castArc = Math.sin(castAnim * Math.PI);
    const attackArc = Math.sin(attackAnim * Math.PI);
    const reincArc = Math.sin(reincarnateAnim * Math.PI);

    model.torsoGroup.rotation.x =
      (isMoving ? 0.08 : Math.sin(t * 2.2) * 0.025) -
      castArc * 0.18 +
      attackArc * 0.24 -
      reincArc * 0.2;
    model.torsoGroup.rotation.y =
      (isMoving ? Math.sin(walkPhase) * 0.12 : Math.sin(t * 1.1) * 0.05) +
      attackArc * 0.38 -
      castArc * 0.16;
    model.torsoGroup.rotation.z = isMoving ? Math.cos(walkPhase) * 0.035 : 0;

    model.headGroup.rotation.x =
      Math.sin(t * 2.2) * 0.03 - castArc * 0.22 - reincArc * 0.26;
    model.headGroup.rotation.y = Math.sin(t * 1.35) * 0.08;

    if (castAnim > 0.01) {
      model.rightArmGroup.rotation.x = -0.35 - castArc * 1.45;
      model.rightArmGroup.rotation.z = -0.18 - castArc * 0.22;
      model.leftArmGroup.rotation.x = -0.35 - castArc * 1.25;
      model.leftArmGroup.rotation.z = 0.25 + castArc * 0.32;
    } else if (attackAnim > 0.01) {
      model.rightArmGroup.rotation.x = -1.25 * attackArc + 0.3 * (1 - attackArc);
      model.rightArmGroup.rotation.z = -0.18;
      model.leftArmGroup.rotation.x = 0.35 * attackArc;
      model.leftArmGroup.rotation.z = 0.18;
    } else if (reincarnateAnim > 0.01) {
      model.rightArmGroup.rotation.x = -1.5 * reincArc;
      model.rightArmGroup.rotation.z = -0.32 * reincArc;
      model.leftArmGroup.rotation.x = -1.5 * reincArc;
      model.leftArmGroup.rotation.z = 0.32 * reincArc;
    } else {
      model.rightArmGroup.rotation.x = -0.22 - stride * 0.28 + Math.sin(t * 2.2) * 0.04;
      model.rightArmGroup.rotation.z = -0.12;
      model.leftArmGroup.rotation.x = stride * 0.42 + Math.sin(t * 1.8) * 0.04;
      model.leftArmGroup.rotation.z = 0.12;
    }

    model.capePivot.rotation.x =
      (isMoving ? 0.28 + Math.abs(Math.sin(walkPhase)) * 0.12 : 0.08) +
      castArc * 0.22 +
      Math.sin(t * 3.1) * 0.05;
    model.loinclothPivot.rotation.x = isMoving
      ? -0.18 - Math.abs(stride) * 0.14
      : Math.sin(t * 2.4) * 0.03;
  }

  model.staffCharmGroup.rotation.z = Math.sin(t * 4.2) * 0.16;
  model.staffCharmGroup.rotation.x = Math.cos(t * 3.3) * 0.08;

  const energyBoost = Math.max(
    Math.sin(castAnim * Math.PI),
    Math.sin(reincarnateAnim * Math.PI) * 1.15,
  );
  const pulse = 0.5 + 0.5 * Math.sin(t * 4.5);
  model.staffSpiralMat.emissiveIntensity = 0.85 + pulse * 0.35 + energyBoost * 1.8;
  model.eyeMat.emissiveIntensity = 0.65 + pulse * 0.3 + energyBoost * 2.1;

  const glowScale = 0.52 + pulse * 0.12 + energyBoost * 0.85;
  model.staffGlowSprite.scale.set(glowScale, glowScale, 1);
  (model.staffGlowSprite.material as THREE.SpriteMaterial).opacity = Math.min(
    1,
    0.38 + pulse * 0.1 + energyBoost * 0.48,
  );
}
