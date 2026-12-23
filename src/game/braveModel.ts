import * as THREE from 'three';

/**
 * High-detail articulated procedural 3D Tribal Brave model shared across all 4
 * tribes (1 = Blue, 2 = Red, 3 = Yellow, 4 = Green).
 *
 * Crafted at the same sculptural, texturing, and rigging fidelity as the Red
 * Shaman:
 *  - Carved wooden tribal mask matching the Red Shaman's mask (wood-grain
 *    bump map, raised ivory-bone forehead plate, sharp tribe-colored war-paint
 *    chevrons & cheek swirls, bone-trimmed brows, deep hollow glowing-rimmed
 *    eye sockets) seated flush onto a closed dark skull core framed by braided
 *    dreadlocks so there are zero gaps or hollow edges from any angle.
 *  - Solid continuous sculpted torso with closed top/bottom caps, tapered
 *    waist, natural sloping clavicle/trapezius, and 512x512 painted skin +
 *    anatomical bump map.
 *  - Seamless two-bone articulated arms (no protruding action-figure ball
 *    deltoids!) with elbow joints, tooled leather wrist bracers, sculpted
 *    hands with fingers/thumb, and a carved driftwood tribal war club/hatchet
 *    drawn during fighting and building/chopping.
 *  - Properly fitted contoured wrap belt (no flat brown cylinder lid!) with
 *    hollow rounded silver C-buckle, pin, and curved leather tail strap.
 *  - Wider flared double-layered tribe-colored wrap kilt with thick inner
 *    modesty shorts so thighs never clip through the cloth even at full lunge.
 *  - Two-bone articulated legs with knee pivots, multi-strapped tooled leather
 *    shin boots, and sandals seated flush at y = 0.
 */

export type BraveTribeTeam = 1 | 2 | 3 | 4;

export interface BraveAnimOptions {
  isFighting?: boolean;
  isWorking?: boolean;
  isPraying?: boolean;
  isSitting?: boolean;
  isSharpening?: boolean;
  isCarrying?: boolean;
  hitReact?: number;
}

export interface Brave3DModel {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  skirtPivot: THREE.Group;
  leftLegGroup: THREE.Group;
  leftShinGroup: THREE.Group;
  rightLegGroup: THREE.Group;
  rightShinGroup: THREE.Group;
  leftArmGroup: THREE.Group;
  leftForearmGroup: THREE.Group;
  rightArmGroup: THREE.Group;
  rightForearmGroup: THREE.Group;
  weaponGroup: THREE.Group;
  eyeMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

interface TribePalette {
  top: string;
  mid: string;
  shade: string;
  accent: string;
  inner: string;
  paintDark: string;
  paintBright: string;
  eyeGlow: number;
  featherHex: number;
}

const TRIBE_PALETTES: Record<BraveTribeTeam, TribePalette> = {
  1: {
    top: '#2564b8',
    mid: '#1d4d8f',
    shade: '#102e59',
    accent: '#4e8ee6',
    inner: '#0f2340',
    paintDark: '#1b58b8',
    paintBright: '#4aa8ff',
    eyeGlow: 0x3b9eff,
    featherHex: 0x2f7be0,
  }, // Blue tribe
  2: {
    top: '#96272e',
    mid: '#7b1d24',
    shade: '#4c1116',
    accent: '#bf3a43',
    inner: '#2d0c10',
    paintDark: '#a81e22',
    paintBright: '#e0282c',
    eyeGlow: 0xff3b30,
    featherHex: 0xc82b2e,
  }, // Red tribe
  3: {
    top: '#cc9b24',
    mid: '#a67b19',
    shade: '#6e4e0e',
    accent: '#e8c14d',
    inner: '#402f0b',
    paintDark: '#b37a10',
    paintBright: '#ffd242',
    eyeGlow: 0xffcb30,
    featherHex: 0xd9a120,
  }, // Yellow tribe
  4: {
    top: '#2c8246',
    mid: '#206334',
    shade: '#123b1e',
    accent: '#48b067',
    inner: '#0e2916',
    paintDark: '#1c7a3e',
    paintBright: '#3ee072',
    eyeGlow: 0x35e06a,
    featherHex: 0x2e9e52,
  }, // Green tribe
};

interface SharedBraveTextures {
  torsoMap: THREE.CanvasTexture;
  torsoBump: THREE.CanvasTexture;
  maskMaps: Record<BraveTribeTeam, THREE.CanvasTexture>;
  maskBumps: Record<BraveTribeTeam, THREE.CanvasTexture>;
  skirtMaps: Record<BraveTribeTeam, THREE.CanvasTexture>;
  skirtFlapMaps: Record<BraveTribeTeam, THREE.CanvasTexture>;
  clothBump: THREE.CanvasTexture;
  leatherMap: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  bootLeatherMap: THREE.CanvasTexture;
}

let cachedBraveTex: SharedBraveTextures | null = null;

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

function makeTorsoTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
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

  // Warm weathered bronze skin matching the Red Shaman's tone
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#c08762');
  grad.addColorStop(0.45, '#b27a56');
  grad.addColorStop(0.82, '#9c6746');
  grad.addColorStop(1, '#7c4e32');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const cx = 256; // +Z front center

  // Collarbone & neck hollow shading
  ctx.strokeStyle = 'rgba(92, 50, 28, 0.36)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 72, 74);
  ctx.quadraticCurveTo(cx - 28, 92, cx - 10, 82);
  ctx.moveTo(cx + 72, 74);
  ctx.quadraticCurveTo(cx + 28, 92, cx + 10, 82);
  ctx.stroke();

  // Pectorals
  for (const dir of [-1, 1] as const) {
    const px = cx + dir * 48;
    const pg = ctx.createRadialGradient(px, 148, 8, px, 160, 56);
    pg.addColorStop(0, 'rgba(238, 194, 158, 0.3)');
    pg.addColorStop(0.7, 'rgba(208, 156, 118, 0.08)');
    pg.addColorStop(1, 'rgba(96, 52, 28, 0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(px, 154, 50, 38, dir * -0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(90, 48, 26, 0.44)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx + dir * 10, 190);
    ctx.quadraticCurveTo(px, 204, cx + dir * 92, 176);
    ctx.stroke();

    ctx.fillStyle = 'rgba(122, 64, 42, 0.56)';
    ctx.beginPath();
    ctx.arc(px + dir * 12, 176, 6.5, 0, Math.PI * 2);
    ctx.fill();

    btx.fillStyle = '#c2c2c2';
    btx.beginPath();
    btx.ellipse(px, 152, 42, 30, dir * -0.1, 0, Math.PI * 2);
    btx.fill();
    btx.strokeStyle = '#4c4c4c';
    btx.lineWidth = 8;
    btx.beginPath();
    btx.moveTo(cx + dir * 10, 190);
    btx.quadraticCurveTo(px, 204, cx + dir * 92, 176);
    btx.stroke();
  }

  // Sternum & six-pack abs
  ctx.strokeStyle = 'rgba(92, 50, 28, 0.36)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx, 108);
  ctx.lineTo(cx, 415);
  ctx.stroke();
  btx.strokeStyle = '#585858';
  btx.lineWidth = 7;
  btx.beginPath();
  btx.moveTo(cx, 110);
  btx.lineTo(cx, 415);
  btx.stroke();

  for (let row = 0; row < 3; row++) {
    const yy = 230 + row * 52;
    for (const dir of [-1, 1] as const) {
      const ax = cx + dir * 26;
      ctx.fillStyle = 'rgba(238, 194, 158, 0.22)';
      ctx.beginPath();
      ctx.roundRect(ax - 19, yy, 38, 36, 11);
      ctx.fill();

      ctx.strokeStyle = 'rgba(90, 48, 26, 0.32)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ax - 18, yy + 40);
      ctx.lineTo(ax + 18, yy + 40);
      ctx.stroke();

      btx.fillStyle = '#b4b4b4';
      btx.beginPath();
      btx.roundRect(ax - 17, yy, 34, 32, 10);
      btx.fill();
    }
  }

  // Subtle back spine furrow & shoulder blades (u near 0 and 1)
  for (const bx of [0, 512]) {
    ctx.strokeStyle = 'rgba(84, 44, 24, 0.38)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(bx, 60);
    ctx.lineTo(bx, 440);
    ctx.stroke();

    btx.strokeStyle = '#505050';
    btx.lineWidth = 10;
    btx.beginPath();
    btx.moveTo(bx, 60);
    btx.lineTo(bx, 440);
    btx.stroke();
  }
  for (const sbx of [54, 458]) {
    ctx.strokeStyle = 'rgba(84, 44, 24, 0.26)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(sbx, 128);
    ctx.quadraticCurveTo(sbx + (sbx < 256 ? 26 : -26), 192, sbx, 248);
    ctx.stroke();
  }

  // Subtle tribal scar/war-paint sheen & mottling
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255, 224, 196, 0.04)' : 'rgba(80, 40, 20, 0.05)';
    ctx.beginPath();
    ctx.arc((i * 83) % size, (i * 127) % size, 6 + (i % 10), 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeColorTex(c, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
    bump: finalizeDataTex(b, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
  };
}

/**
 * Carved wooden tribal mask textures matching the Red Shaman's mask aesthetic,
 * accented in each tribe's signature war-paint color.
 */
function makeTribalMaskTextures(team: BraveTribeTeam): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const pal = TRIBE_PALETTES[team];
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

  // Dark carved weathered wood base (exact same wood tone as Red Shaman)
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

  // Sharp tribe-colored forehead war-paint chevrons
  ctx.strokeStyle = pal.paintDark;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(118, 92);
  ctx.lineTo(256, 194);
  ctx.lineTo(394, 92);
  ctx.stroke();

  ctx.strokeStyle = pal.paintBright;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(154, 60);
  ctx.lineTo(256, 142);
  ctx.lineTo(358, 60);
  ctx.stroke();

  // Forehead carved notches flanking center plate
  ctx.fillStyle = pal.paintDark;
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

  // Tribe-rimmed deep hollow eye sockets (matches Red Shaman!)
  for (const dir of [-1, 1] as const) {
    const ex = 256 + dir * 92;
    const ey = 240;

    ctx.fillStyle = pal.paintDark;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 62, 36, dir * -0.18, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = pal.paintBright;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 48, 24, dir * -0.18, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#0e0708';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 43, 21, dir * -0.18, 0, Math.PI * 2);
    ctx.fill();

    btx.fillStyle = '#181818';
    btx.beginPath();
    btx.ellipse(ex, ey, 50, 26, dir * -0.18, 0, Math.PI * 2);
    btx.fill();
  }

  // Carved nose bridge highlight
  ctx.fillStyle = '#9c7852';
  ctx.beginPath();
  ctx.moveTo(234, 204);
  ctx.lineTo(278, 204);
  ctx.lineTo(286, 336);
  ctx.lineTo(256, 352);
  ctx.lineTo(226, 336);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = pal.paintDark;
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

  // Flowing carved cheekbone swirls & ivory accent bands
  for (const dir of [-1, 1] as const) {
    ctx.strokeStyle = pal.paintDark;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(256 + dir * 168, 232);
    ctx.quadraticCurveTo(256 + dir * 184, 316, 256 + dir * 92, 376);
    ctx.stroke();

    ctx.strokeStyle = '#c8aa84';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(256 + dir * 144, 286);
    ctx.quadraticCurveTo(256 + dir * 138, 336, 256 + dir * 74, 362);
    ctx.stroke();

    ctx.strokeStyle = pal.paintDark;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(256 + dir * 130, 328);
    ctx.lineTo(256 + dir * 68, 412);
    ctx.stroke();

    btx.strokeStyle = '#b4b4b4';
    btx.lineWidth = 10;
    btx.beginPath();
    btx.moveTo(256 + dir * 144, 286);
    ctx.quadraticCurveTo(256 + dir * 138, 336, 256 + dir * 74, 362);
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

  // Carved chin war-paint & bone vertical stripes
  ctx.fillStyle = pal.paintDark;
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
    ctx.fillStyle = y % 8 === 0 ? '#707070' : '#909090';
    ctx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, 0, 2, size);
  }
  return finalizeDataTex(c, THREE.RepeatWrapping, THREE.RepeatWrapping);
}

function makeSkirtTexture(team: BraveTribeTeam, isFlap: boolean): THREE.CanvasTexture {
  const palette = TRIBE_PALETTES[team];
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, palette.top);
  grad.addColorStop(0.55, palette.mid);
  grad.addColorStop(1, palette.shade);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 2;
  for (let y = 0; y < h; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  for (let i = 0; i < 6; i++) {
    const fx = 42 + i * 86;
    const fg = ctx.createLinearGradient(fx - 26, 0, fx + 26, 0);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(0.5, 'rgba(0,0,0,0.32)');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 26, 0, 52, h);
  }

  // Woven tribal diamond motif
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 6;
  ctx.globalAlpha = isFlap ? 0.72 : 0.36;
  const centers = isFlap ? [256] : [128, 256, 384];
  for (const cx of centers) {
    for (let row = 0; row < 3; row++) {
      const cy = 110 + row * 140;
      const rx = isFlap ? 58 : 42;
      const ry = isFlap ? 66 : 48;
      ctx.beginPath();
      ctx.moveTo(cx, cy - ry);
      ctx.lineTo(cx + rx, cy);
      ctx.lineTo(cx, cy + ry);
      ctx.lineTo(cx - rx, cy);
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy - ry * 0.56);
      ctx.lineTo(cx + rx * 0.56, cy);
      ctx.lineTo(cx, cy + ry * 0.56);
      ctx.lineTo(cx - rx * 0.56, cy);
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  if (isFlap) {
    ctx.strokeStyle = 'rgba(0,0,0,0.46)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(14, h);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(235, 224, 206, 0.28)';
  for (let i = 0; i < 36; i++) {
    ctx.fillRect((i * 73) % w, h - 18 - (i % 7) * 9, 4, 4);
  }

  return finalizeColorTex(
    c,
    isFlap ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping,
    THREE.ClampToEdgeWrapping,
  );
}

function makeLeatherTextures(): {
  beltMap: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  bootMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = w;
  b.height = h;
  const btx = b.getContext('2d')!;

  ctx.fillStyle = '#5a3c27';
  ctx.fillRect(0, 0, w, h);
  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#2d1d12';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 12, w, 12);

  ctx.strokeStyle = '#9c7858';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(w, 18);
  ctx.moveTo(0, h - 18);
  ctx.lineTo(w, h - 18);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let y = 26; y < h - 18; y += 22) {
    ctx.strokeStyle = 'rgba(30, 18, 10, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();

    btx.strokeStyle = '#484848';
    btx.lineWidth = 4;
    btx.beginPath();
    btx.moveTo(0, y);
    btx.lineTo(w, y);
    btx.stroke();
  }

  const bc = document.createElement('canvas');
  bc.width = w;
  bc.height = h;
  const bctx = bc.getContext('2d')!;
  const grad = bctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#6a4730');
  grad.addColorStop(0.6, '#563824');
  grad.addColorStop(1, '#3c2516');
  bctx.fillStyle = grad;
  bctx.fillRect(0, 0, w, h);

  bctx.strokeStyle = 'rgba(28, 16, 8, 0.42)';
  bctx.lineWidth = 4;
  for (let y = 18; y < h; y += 20) {
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(w, y);
    bctx.stroke();
  }

  return {
    beltMap: finalizeColorTex(c, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
    bump: finalizeDataTex(b, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
    bootMap: finalizeColorTex(bc, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping),
  };
}

function getSharedBraveTextures(): SharedBraveTextures {
  if (cachedBraveTex) return cachedBraveTex;
  const torso = makeTorsoTextures();
  const leather = makeLeatherTextures();
  const m1 = makeTribalMaskTextures(1);
  const m2 = makeTribalMaskTextures(2);
  const m3 = makeTribalMaskTextures(3);
  const m4 = makeTribalMaskTextures(4);
  cachedBraveTex = {
    torsoMap: torso.map,
    torsoBump: torso.bump,
    maskMaps: { 1: m1.map, 2: m2.map, 3: m3.map, 4: m4.map },
    maskBumps: { 1: m1.bump, 2: m2.bump, 3: m3.bump, 4: m4.bump },
    skirtMaps: {
      1: makeSkirtTexture(1, false),
      2: makeSkirtTexture(2, false),
      3: makeSkirtTexture(3, false),
      4: makeSkirtTexture(4, false),
    },
    skirtFlapMaps: {
      1: makeSkirtTexture(1, true),
      2: makeSkirtTexture(2, true),
      3: makeSkirtTexture(3, true),
      4: makeSkirtTexture(4, true),
    },
    clothBump: makeClothBumpTexture(),
    leatherMap: leather.beltMap,
    leatherBump: leather.bump,
    bootLeatherMap: leather.bootMap,
  };
  return cachedBraveTex;
}

/**
 * Solid closed anatomical torso BufferGeometry extending cleanly down into the
 * hips and smoothly tapering into the shoulders/neck — ZERO hollow caps or gaps.
 */
function buildSculptedTorsoGeometry(): THREE.BufferGeometry {
  const segU = 28;
  const segV = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = inside hips (-0.08), 1 = neck base (0.62)
    const y = -0.08 + v * 0.7;

    let rx: number;
    let rz: number;
    if (v < 0.14) {
      // Closed lower hip base seated neatly inside kilt & belt
      const t = v / 0.14;
      rx = 0.178 + t * 0.022;
      rz = 0.138 + t * 0.014;
    } else if (v < 0.42) {
      // Narrow waist expanding into lower ribs
      const t = (v - 0.14) / 0.28;
      rx = 0.2 + t * 0.032;
      rz = 0.152 + t * 0.018;
    } else if (v < 0.78) {
      // Athletic chest / broad shoulders (arms tuck right into this!)
      const t = (v - 0.42) / 0.36;
      rx = 0.232 + Math.sin(t * Math.PI * 0.5) * 0.086;
      rz = 0.17 + Math.sin(t * Math.PI * 0.5) * 0.028;
    } else {
      // Smooth trapezius rounding seamlessly into the neck base
      const t = (v - 0.78) / 0.22;
      rx = 0.318 * (1 - t * 0.64);
      rz = 0.198 * (1 - t * 0.46);
    }

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0 = -Z back, 0.5 = +Z front, 1 = -Z back
      const angle = (u - 0.5) * Math.PI * 2;
      const front = Math.cos(angle);
      const side = Math.sin(angle);

      const pecBump =
        front > 0
          ? Math.exp(-Math.pow((v - 0.68) * 6.5, 2)) *
            Math.exp(-Math.pow((Math.abs(side) - 0.42) * 3.8, 2)) *
            0.03 *
            front
          : 0;

      const backBump =
        front < 0
          ? Math.exp(-Math.pow((v - 0.72) * 5.0, 2)) *
            Math.exp(-Math.pow((Math.abs(side) - 0.44) * 3.2, 2)) *
            0.018 *
            -front
          : 0;

      const x = side * (rx + backBump * 0.3);
      const z = front * (rz + pecBump + backBump);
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

  // Solid bottom cap (y = -0.08)
  const botCenterIdx = positions.length / 3;
  positions.push(0, -0.08, 0);
  uvs.push(0.5, 1);
  for (let iu = 0; iu < segU; iu++) {
    indices.push(botCenterIdx, iu, iu + 1);
  }

  // Solid top cap (y = 0.62)
  const topRow = segV * (segU + 1);
  const topCenterIdx = positions.length / 3;
  positions.push(0, 0.62, 0);
  uvs.push(0.5, 0);
  for (let iu = 0; iu < segU; iu++) {
    indices.push(topCenterIdx, topRow + iu + 1, topRow + iu);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Closed-edge sculpted carved wooden tribal mask matching the Red Shaman's mask!
 * Wraps tightly around the closed skull core with a beveled wooden rim return
 * so it NEVER looks like a floating paper shell from the side or rear.
 */
function buildCarvedMaskGeometry(): THREE.BufferGeometry {
  const segX = 16;
  const segY = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY; // 0 = chin, 1 = forehead crest
    const chinFactor = Math.sin(v * Math.PI);
    const crownTaper = v > 0.72 ? 1 - (v - 0.72) * 0.78 : 1;
    const halfW = 0.195 * (0.48 + 0.54 * Math.pow(chinFactor, 0.78)) * crownTaper;
    const y = -0.215 + v * 0.465;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const nx = (u - 0.5) * 2; // -1..1
      const x = nx * halfW;

      // Deep wrap curving snugly into the skull sides (eliminates floating gap!)
      const edgeTuck = Math.pow(Math.abs(nx), 2.4) * -0.08;
      const faceCurve = Math.cos(nx * Math.PI * 0.44) * 0.135;
      const noseRidge =
        Math.exp(-nx * nx * 24) * Math.exp(-Math.pow((v - 0.46) * 3.8, 2)) * 0.038;
      const browArch =
        Math.exp(-Math.pow((v - 0.63) * 7.5, 2)) * (1 - nx * nx * 0.35) * 0.018;
      const eyeRecess =
        (Math.exp(-Math.pow((nx - 0.42) * 4.8, 2)) +
          Math.exp(-Math.pow((nx + 0.42) * 4.8, 2))) *
        Math.exp(-Math.pow((v - 0.53) * 9, 2)) *
        -0.025;

      const z = 0.095 + faceCurve + noseRidge + browArch + eyeRecess + edgeTuck;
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
 * Wider flared wrap kilt wrapping cleanly over hips & upper thighs (ZERO clipping!).
 */
function buildWrapSkirtGeometry(): THREE.BufferGeometry {
  const segU = 26;
  const segV = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = waist, 1 = ragged hem
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const angle = (u - 0.5) * Math.PI * 2;
      const radX = 0.236 + Math.pow(v, 0.85) * 0.128;
      const radZ = 0.194 + Math.pow(v, 0.85) * 0.112;
      const pleat = Math.sin(angle * 7.0) * 0.015 * v;
      const hemT = Math.max(0, (v - 0.72) / 0.28);
      const jag =
        hemT *
        (Math.sin(u * Math.PI * 13) * 0.036 + Math.cos(u * Math.PI * 23) * 0.018);

      const x = Math.sin(angle) * (radX + pleat);
      const z = Math.cos(angle) * (radZ + pleat);
      const y = -v * 0.45 + jag;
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
 * Overlapping diagonal longer front kilt flap.
 */
function buildFrontLapGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.11, 0);
  shape.lineTo(0.21, 0);
  shape.lineTo(0.26, -0.45);
  shape.lineTo(0.18, -0.43);
  shape.lineTo(0.11, -0.52);
  shape.lineTo(0.03, -0.49);
  shape.lineTo(-0.08, -0.58);
  shape.lineTo(-0.12, -0.54);
  shape.lineTo(-0.11, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: false,
  });
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uv.setXY(i, (px + 0.12) / 0.38, 1 + py / 0.58);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Constructs a high-detail articulated 3D Tribal Brave grounded at y = 0, facing +Z.
 */
export function createBrave3DModel(
  team: BraveTribeTeam = 1,
  scale = 1.0,
): Brave3DModel {
  const pal = TRIBE_PALETTES[team] ?? TRIBE_PALETTES[1];
  const tex = getSharedBraveTextures();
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

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb57d58,
      roughness: 0.56,
      metalness: 0.04,
    }),
  );
  const torsoSkinMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.torsoMap,
      bumpMap: tex.torsoBump,
      bumpScale: 0.014,
      roughness: 0.54,
      metalness: 0.04,
    }),
  );
  const maskMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.maskMaps[team] ?? tex.maskMaps[1],
      bumpMap: tex.maskBumps[team] ?? tex.maskBumps[1],
      bumpScale: 0.022,
      roughness: 0.62,
      metalness: 0.06,
      side: THREE.DoubleSide,
    }),
  );
  const eyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pal.eyeGlow,
      emissive: pal.eyeGlow,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    }),
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1716,
      roughness: 0.84,
      metalness: 0.06,
    }),
  );
  const beadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8a46c,
      roughness: 0.42,
      metalness: 0.45,
    }),
  );
  const skirtMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.skirtMaps[team] ?? tex.skirtMaps[1],
      bumpMap: tex.clothBump,
      bumpScale: 0.014,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const skirtFlapMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.skirtFlapMaps[team] ?? tex.skirtFlapMaps[1],
      bumpMap: tex.clothBump,
      bumpScale: 0.014,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const leatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.leatherMap,
      bumpMap: tex.leatherBump,
      bumpScale: 0.014,
      roughness: 0.58,
      metalness: 0.1,
    }),
  );
  const bootLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.bootLeatherMap,
      bumpMap: tex.leatherBump,
      bumpScale: 0.012,
      roughness: 0.6,
      metalness: 0.08,
    }),
  );
  const darkLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x352216,
      roughness: 0.66,
      metalness: 0.08,
    }),
  );
  const buckleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbac2ca,
      roughness: 0.28,
      metalness: 0.88,
    }),
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b472b,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const boneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9cbb0,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );
  const featherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pal.featherHex,
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
  );

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const addMesh = (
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
  // 1. TWO-BONE ARTICULATED LEGS, STRAPPED BOOTS & SANDALS (hip y = 0.86)
  //    Tucked inward at x = ±0.118 so thighs stay 100% inside the kilt!
  // =========================================================================
  const buildLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.118, 0.86, 0);

    // Rounded hip ball seated inside pelvis shorts
    addMesh(hip, new THREE.SphereGeometry(0.098, 10, 8), darkLeatherMat);

    // Solid muscular thigh
    const thigh = addMesh(
      hip,
      new THREE.CylinderGeometry(0.096, 0.082, 0.4, 12),
      skinMat,
    );
    thigh.position.set(0, -0.2, 0);

    // Articulated knee pivot!
    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    hip.add(knee);

    const kneeCap = addMesh(knee, new THREE.SphereGeometry(0.081, 10, 8), skinMat);
    kneeCap.position.set(0, 0, 0.008);

    const calf = addMesh(
      knee,
      new THREE.CylinderGeometry(0.08, 0.07, 0.12, 12),
      skinMat,
    );
    calf.position.set(0, -0.05, 0);

    // Strapped brown leather shin boot
    const boot = addMesh(
      knee,
      new THREE.CylinderGeometry(0.088, 0.068, 0.3, 12),
      bootLeatherMat,
    );
    boot.position.set(0, -0.23, 0);

    for (const [ry, rad, tilt] of [
      [-0.09, 0.09, 0.06],
      [-0.135, 0.085, -0.05],
      [-0.25, 0.078, 0.14],
      [-0.31, 0.074, -0.15],
      [-0.355, 0.071, 0.04],
    ] as const) {
      const wrap = addMesh(
        knee,
        new THREE.TorusGeometry(rad, 0.011, 6, 12),
        darkLeatherMat,
      );
      wrap.rotation.x = Math.PI / 2 + tilt;
      wrap.position.set(0, ry, 0);
    }

    // Sandal sole flush at world y = 0 (hip 0.86 + knee -0.40 + -0.46 = 0)
    const sole = addMesh(
      knee,
      new THREE.BoxGeometry(0.118, 0.032, 0.255),
      darkLeatherMat,
    );
    sole.position.set(0, -0.444, 0.062);

    const foot = addMesh(knee, new THREE.BoxGeometry(0.104, 0.058, 0.21), skinMat);
    foot.position.set(0, -0.404, 0.05);

    const toes = addMesh(knee, new THREE.SphereGeometry(0.052, 10, 8), skinMat);
    toes.scale.set(1.0, 0.52, 1.16);
    toes.position.set(0, -0.41, 0.148);

    const sandalStrap = addMesh(
      knee,
      new THREE.TorusGeometry(0.056, 0.01, 5, 10),
      darkLeatherMat,
    );
    sandalStrap.rotation.y = Math.PI / 2;
    sandalStrap.position.set(0, -0.392, 0.088);

    return { hip, knee };
  };

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);
  bodyPivot.add(leftLeg.hip, rightLeg.hip);

  // =========================================================================
  // 2. PELVIS CORE, FLARED WRAP KILT & OPEN-RING CONTOURED LEATHER BELT
  // =========================================================================
  // Solid modesty shorts filling the inner hip space (no hollow gap from underneath!)
  const pelvisCore = addMesh(
    bodyPivot,
    new THREE.SphereGeometry(0.195, 12, 10),
    darkLeatherMat,
  );
  pelvisCore.scale.set(1.08, 0.72, 0.86);
  pelvisCore.position.set(0, 0.86, 0);

  const skirtPivot = new THREE.Group();
  skirtPivot.position.set(0, 0.94, 0);
  bodyPivot.add(skirtPivot);

  addMesh(skirtPivot, buildWrapSkirtGeometry(), skirtMat);

  // Longer overlapping diagonal front lap drape panel
  const frontLap = addMesh(skirtPivot, buildFrontLapGeometry(), skirtFlapMat);
  frontLap.position.set(-0.02, 0.0, 0.192);
  frontLap.rotation.x = -0.14;
  frontLap.rotation.y = 0.08;

  // Open-ended contoured leather belt ring hugging the waist (NO flat brown top lid!)
  const beltBand = addMesh(
    bodyPivot,
    new THREE.CylinderGeometry(0.222, 0.232, 0.092, 20, 1, true),
    leatherMat,
  );
  beltBand.scale.set(1.04, 1.0, 0.84);
  beltBand.position.set(0, 0.945, 0);

  // Rounded top & bottom leather trim rims sealing the belt seamlessly into the torso
  for (const [by, rad] of [
    [0.99, 0.214],
    [0.9, 0.226],
  ] as const) {
    const rim = addMesh(
      bodyPivot,
      new THREE.TorusGeometry(rad, 0.019, 8, 22),
      darkLeatherMat,
    );
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.04, 0.84, 1.0);
    rim.position.set(0, by, 0);
  }

  // Hollow rounded silver-iron C-frame belt buckle + pin
  const bRing = addMesh(
    bodyPivot,
    new THREE.TorusGeometry(0.038, 0.011, 6, 12),
    buckleMat,
  );
  bRing.scale.set(1.18, 0.94, 0.72);
  bRing.position.set(-0.005, 0.945, 0.196);
  const bPin = addMesh(
    bodyPivot,
    new THREE.BoxGeometry(0.044, 0.012, 0.02),
    buckleMat,
  );
  bPin.position.set(0.01, 0.945, 0.202);

  // Curved hanging leather belt tail strap draping over front lap
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.088, 0.935, 0.192),
    new THREE.Vector3(-0.118, 0.825, 0.216),
    new THREE.Vector3(-0.138, 0.695, 0.226),
  ]);
  const beltTail = addMesh(
    bodyPivot,
    new THREE.TubeGeometry(tailCurve, 10, 0.02, 6, false),
    darkLeatherMat,
  );
  beltTail.scale.set(1.15, 1.0, 0.45);

  // =========================================================================
  // 3. SOLID CONTINUOUS SCULPTED ANATOMICAL TORSO
  // =========================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.94, 0);
  bodyPivot.add(torsoGroup);

  addMesh(torsoGroup, buildSculptedTorsoGeometry(), torsoSkinMat);

  // =========================================================================
  // 4. HEAD, CARVED SHAMAN-STYLE TRIBAL MASK, DREADLOCKS & FEATHER CREST
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.6, 0.01);
  torsoGroup.add(headGroup);

  const neck = addMesh(
    headGroup,
    new THREE.CylinderGeometry(0.088, 0.115, 0.2, 12),
    skinMat,
  );
  neck.position.set(0, 0.04, -0.01);

  // Solid closed dark skull core (slightly larger & deeper so mask wraps flush — zero gap!)
  const skullCore = addMesh(
    headGroup,
    new THREE.SphereGeometry(0.188, 16, 14),
    hairMat,
  );
  skullCore.scale.set(0.92, 1.06, 0.98);
  skullCore.position.set(0, 0.245, -0.015);

  // Carved wooden tribal mask matching the Red Shaman's mask (with tribe colors!)
  const maskMesh = addMesh(headGroup, buildCarvedMaskGeometry(), maskMat);
  maskMesh.position.set(0, 0.235, 0.008);

  // Subtle glowing recesses inside the mask's hollow eye sockets
  for (const side of [-1, 1] as const) {
    const eyeSocket = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.029, 10, 8)),
      eyeMat,
    );
    eyeSocket.scale.set(1.25, 0.6, 0.38);
    eyeSocket.position.set(side * 0.062, 0.258, 0.205);
    eyeSocket.rotation.z = side * -0.16;
    headGroup.add(eyeSocket);
  }

  // Hanging braided dreadlocks with bone/bronze beads framing BOTH sides of mask (seals mask edge!)
  for (const side of [-1, 1] as const) {
    for (let d = 0; d < 4; d++) {
      const zOff = 0.068 - d * 0.056;
      const xOff = side * (0.168 + d * 0.012);
      const dreadLen = 0.3 + (d % 2) * 0.09;
      const dreadCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(xOff, 0.335 - d * 0.018, zOff),
        new THREE.Vector3(xOff + side * 0.026, 0.19 - d * 0.018, zOff + 0.012),
        new THREE.Vector3(xOff + side * 0.04, 0.335 - dreadLen, zOff + 0.024),
      ]);
      addMesh(headGroup, new THREE.TubeGeometry(dreadCurve, 8, 0.022, 6, false), hairMat);

      if (d % 2 === 0) {
        const bead = addMesh(headGroup, new THREE.CylinderGeometry(0.026, 0.026, 0.032, 6), beadMat);
        bead.position.set(xOff + side * 0.028, 0.19 - d * 0.018, zOff + 0.014);
      }
    }
  }

  // Compact tribal feather crest fanning cleanly behind the mask crown
  for (let i = -3; i <= 3; i++) {
    const angle = i * 0.34;
    const isCenter = Math.abs(i) <= 1;
    const fh = isCenter ? 0.22 : 0.175;
    const fShape = new THREE.Shape();
    fShape.moveTo(0, 0);
    fShape.quadraticCurveTo(0.038, fh * 0.45, 0, fh);
    fShape.quadraticCurveTo(-0.038, fh * 0.45, 0, 0);
    const fGeo = new THREE.ShapeGeometry(fShape, 4);
    const fMesh = addMesh(headGroup, fGeo, i % 2 === 0 ? featherMat : hairMat);
    fMesh.position.set(Math.sin(angle) * 0.115, 0.395, -0.055);
    fMesh.rotation.z = -angle;
    fMesh.rotation.x = -0.32;
  }

  // Woven headband strap around the upper crown securing the mask
  const maskStrap = addMesh(
    headGroup,
    new THREE.TorusGeometry(0.178, 0.016, 6, 20),
    darkLeatherMat,
  );
  maskStrap.rotation.x = Math.PI / 2 - 0.14;
  maskStrap.scale.set(0.95, 1.0, 1.0);
  maskStrap.position.set(0, 0.33, -0.015);

  // =========================================================================
  // 5. SEAMLESS TWO-BONE ARTICULATED ARMS, BRACERS, HANDS & TRIBAL CLUB
  //    Upper arm tucked smoothly INSIDE shoulder slope (no ball deltoids!)
  // =========================================================================
  const buildArm = (
    side: -1 | 1,
  ): {
    shoulder: THREE.Group;
    forearm: THREE.Group;
    hand: THREE.Group;
  } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.242, 0.495, 0);

    // Subtle integrated shoulder cap blending flush inside the torso chest
    const cap = addMesh(shoulder, new THREE.SphereGeometry(0.088, 12, 10), skinMat);
    cap.scale.set(0.95, 1.0, 0.94);

    // Slightly tapered solid muscular upper arm
    const bicep = addMesh(
      shoulder,
      new THREE.CylinderGeometry(0.078, 0.064, 0.27, 12),
      skinMat,
    );
    bicep.position.set(side * 0.032, -0.13, 0);
    bicep.rotation.z = side * 0.16;

    // Articulated elbow / forearm pivot!
    const forearm = new THREE.Group();
    forearm.position.set(side * 0.056, -0.26, 0);
    shoulder.add(forearm);

    const elbow = addMesh(forearm, new THREE.SphereGeometry(0.062, 10, 8), skinMat);
    elbow.position.set(0, 0, 0);

    const upperForearm = addMesh(
      forearm,
      new THREE.CylinderGeometry(0.064, 0.053, 0.145, 12),
      skinMat,
    );
    upperForearm.position.set(0, -0.065, 0.008);
    upperForearm.rotation.x = -0.12;

    // Tooled leather wrist wrap bracer
    const bracer = addMesh(
      forearm,
      new THREE.CylinderGeometry(0.058, 0.05, 0.15, 12),
      bootLeatherMat,
    );
    bracer.position.set(0, -0.185, 0.022);
    bracer.rotation.x = -0.12;

    for (const wy of [-0.13, -0.19, -0.245]) {
      const strap = addMesh(
        forearm,
        new THREE.TorusGeometry(0.057, 0.0085, 5, 10),
        darkLeatherMat,
      );
      strap.rotation.x = Math.PI / 2 - 0.12;
      strap.position.set(0, wy, 0.018);
    }

    // Sculpted palm + curled fingers + thumb
    const hand = new THREE.Group();
    hand.position.set(0, -0.278, 0.034);
    forearm.add(hand);

    const palm = addMesh(hand, new THREE.SphereGeometry(0.046, 8, 8), skinMat);
    palm.scale.set(0.84, 1.04, 0.94);

    for (let f = 0; f < 4; f++) {
      const finger = addMesh(
        hand,
        new THREE.CylinderGeometry(0.0085, 0.0075, 0.062, 5),
        skinMat,
      );
      finger.position.set(-0.02 + f * 0.014, -0.044, 0.025);
      finger.rotation.x = -0.35;
    }
    const thumb = addMesh(
      hand,
      new THREE.CylinderGeometry(0.01, 0.0085, 0.052, 5),
      skinMat,
    );
    thumb.position.set(-side * 0.038, -0.018, 0.026);
    thumb.rotation.z = -side * 0.6;

    return { shoulder, forearm, hand };
  };

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);
  torsoGroup.add(leftArm.shoulder, rightArm.shoulder);

  // =========================================================================
  // 6. CARVED TRIBAL WAR CLUB / HATCHET (held in right hand during combat/work)
  // =========================================================================
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.02, 0.035);
  weaponGroup.rotation.x = Math.PI * 0.48;
  rightArm.hand.add(weaponGroup);

  const shaft = addMesh(
    weaponGroup,
    new THREE.CylinderGeometry(0.022, 0.016, 0.72, 7),
    woodMat,
  );
  shaft.position.set(0, 0.24, 0);

  // Leather grip wraps
  for (const gy of [-0.04, 0.02, 0.08]) {
    const wrap = addMesh(
      weaponGroup,
      new THREE.TorusGeometry(0.021, 0.006, 5, 8),
      darkLeatherMat,
    );
    wrap.rotation.x = Math.PI / 2;
    wrap.position.set(0, gy, 0);
  }

  // Carved bulbous driftwood club head studded with bone teeth
  const clubHead = addMesh(
    weaponGroup,
    new THREE.CylinderGeometry(0.058, 0.032, 0.26, 7),
    woodMat,
  );
  clubHead.position.set(0, 0.56, 0);

  for (const [ang, hy] of [
    [0, 0.6],
    [Math.PI, 0.54],
    [Math.PI * 0.5, 0.64],
  ] as const) {
    const spike = addMesh(
      weaponGroup,
      new THREE.ConeGeometry(0.022, 0.11, 5),
      boneMat,
    );
    spike.position.set(Math.cos(ang) * 0.06, hy, Math.sin(ang) * 0.06);
    spike.rotation.z = -Math.cos(ang) * (Math.PI * 0.45);
    spike.rotation.x = Math.sin(ang) * (Math.PI * 0.45);
  }

  // Tribe-colored feather tied just below club head
  const wFeather = addMesh(
    weaponGroup,
    new THREE.ConeGeometry(0.028, 0.16, 4),
    featherMat,
  );
  wFeather.scale.set(0.45, 1.0, 1.0);
  wFeather.position.set(0.038, 0.36, 0.02);
  wFeather.rotation.z = -0.5;
  wFeather.rotation.x = 0.2;

  weaponGroup.visible = false;

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return {
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    skirtPivot,
    leftLegGroup: leftLeg.hip,
    leftShinGroup: leftLeg.knee,
    rightLegGroup: rightLeg.hip,
    rightShinGroup: rightLeg.knee,
    leftArmGroup: leftArm.shoulder,
    leftForearmGroup: leftArm.forearm,
    rightArmGroup: rightArm.shoulder,
    rightForearmGroup: rightArm.forearm,
    weaponGroup,
    eyeMat,
    dispose,
  };
}

/**
 * Full articulated animation driver covering idle, walk/sprint, battle stance,
 * 3 alternating melee combat attacks, work/chop, praying, sitting by fire,
 * sharpening, swimming, and airborne flailing. Zero per-frame allocations.
 */
export function animateBrave3DModel(
  model: Brave3DModel,
  elapsed: number,
  isMoving: boolean,
  workAnim: number,
  attackAnim: number,
  isAirborne: boolean,
  isSwimming: boolean,
  seed = 0,
  options?: BraveAnimOptions,
): void {
  const t = elapsed + seed;
  const walkPhase = t * 10.0;
  const isFighting = Boolean(options?.isFighting) || attackAnim > 0.01;
  const isWorking = Boolean(options?.isWorking) || workAnim > 0.01;
  const isSitting = Boolean(options?.isSitting);
  const isSharpening = Boolean(options?.isSharpening);
  const isPraying = Boolean(options?.isPraying);

  // Show carved tribal club/hatchet during combat, work, or sharpening
  model.weaponGroup.visible = isFighting || isWorking || isSharpening;

  // Pulse glowing mask eyes intensely during fighting or praying!
  model.eyeMat.emissiveIntensity = isFighting
    ? 1.15 + Math.sin(t * 14) * 0.25
    : isPraying
      ? 1.3 + Math.sin(t * 7) * 0.35
      : 0.72 + Math.sin(t * 2.5) * 0.08;

  // Reset minor rotations cleanly
  model.bodyPivot.rotation.set(0, 0, 0);
  model.leftArmGroup.rotation.z = 0.08;
  model.rightArmGroup.rotation.z = -0.08;
  model.torsoGroup.rotation.z = 0;

  if (isAirborne) {
    model.leftLegGroup.rotation.x = Math.sin(t * 17) * 0.65;
    model.rightLegGroup.rotation.x = -Math.sin(t * 17) * 0.65;
    model.leftShinGroup.rotation.x = 0.45 + Math.sin(t * 17) * 0.25;
    model.rightShinGroup.rotation.x = 0.45 - Math.sin(t * 17) * 0.25;
    model.leftArmGroup.rotation.x = -2.25 + Math.sin(t * 15) * 0.45;
    model.rightArmGroup.rotation.x = -1.95 + Math.cos(t * 15) * 0.45;
    model.leftForearmGroup.rotation.x = -0.6;
    model.rightForearmGroup.rotation.x = -0.6;
    model.torsoGroup.rotation.x = -0.18;
    model.torsoGroup.rotation.y = Math.sin(t * 9) * 0.2;
    model.headGroup.rotation.set(-0.2, Math.sin(t * 11) * 0.25, 0);
    model.bodyPivot.position.y = 0;
    model.skirtPivot.rotation.x = -0.3;
    return;
  }

  if (isSwimming) {
    model.leftLegGroup.rotation.x = Math.sin(t * 9) * 0.42;
    model.rightLegGroup.rotation.x = -Math.sin(t * 9) * 0.42;
    model.leftShinGroup.rotation.x = 0.35 + Math.max(0, Math.sin(t * 9)) * 0.35;
    model.rightShinGroup.rotation.x = 0.35 + Math.max(0, -Math.sin(t * 9)) * 0.35;
    model.leftArmGroup.rotation.x = -1.45 + Math.sin(t * 7.5) * 0.65;
    model.rightArmGroup.rotation.x = -1.45 + Math.cos(t * 7.5) * 0.65;
    model.leftForearmGroup.rotation.x = -0.45;
    model.rightForearmGroup.rotation.x = -0.45;
    model.torsoGroup.rotation.x = 0.68;
    model.torsoGroup.rotation.y = Math.sin(t * 3.7) * 0.14;
    model.headGroup.rotation.set(-0.45, 0, 0);
    model.bodyPivot.position.y = -0.18 + Math.sin(t * 4) * 0.03;
    model.skirtPivot.rotation.x = -0.22;
    return;
  }

  if (isSitting) {
    model.bodyPivot.position.y = -0.28 + Math.sin(t * 2.2) * 0.01;
    model.leftLegGroup.rotation.x = -1.15;
    model.rightLegGroup.rotation.x = -1.15;
    model.leftShinGroup.rotation.x = 1.25;
    model.rightShinGroup.rotation.x = 1.25;
    model.torsoGroup.rotation.x = 0.22 + Math.sin(t * 2.0) * 0.03;
    model.torsoGroup.rotation.y = Math.sin(t * 1.1) * 0.06;
    model.headGroup.rotation.set(0.1, Math.sin(t * 1.4) * 0.12, 0);
    model.leftArmGroup.rotation.x = -0.85 + Math.sin(t * 2.6) * 0.08;
    model.rightArmGroup.rotation.x = -0.82 + Math.cos(t * 2.6) * 0.08;
    model.leftForearmGroup.rotation.x = -0.55;
    model.rightForearmGroup.rotation.x = -0.55;
    model.skirtPivot.rotation.x = -0.32;
    return;
  }

  if (isFighting) {
    // Low athletic battle stance with dynamic alternating melee strikes!
    const atkRaw = attackAnim > 0.01 ? 1 - Math.max(0, Math.min(1, attackAnim)) : 0;
    const isSwinging = attackAnim > 0.01;
    // Fast wind-up (0..0.32) -> explosive snap strike (0.32..0.58) -> follow-through recover (0.58..1)
    let strike = 0;
    let wind = 0;
    if (isSwinging) {
      if (atkRaw < 0.32) {
        wind = atkRaw / 0.32;
      } else if (atkRaw < 0.58) {
        const p = (atkRaw - 0.32) / 0.26;
        wind = 1 - p;
        strike = Math.sin(p * Math.PI * 0.5);
      } else {
        const p = (atkRaw - 0.58) / 0.42;
        strike = 1 - p;
      }
    }

    const comboIdx = Math.floor((elapsed * 1.8 + seed * 3) % 3);
    const guardBob = Math.sin(t * 7.5) * 0.025;

    // Lunging knees & athletic stance
    const lunge = isSwinging ? strike * 0.24 - wind * 0.08 : 0;
    model.bodyPivot.position.y = -0.055 + guardBob + (isSwinging ? -strike * 0.04 : 0);
    model.leftLegGroup.rotation.x = -0.32 - lunge;
    model.leftShinGroup.rotation.x = 0.34 + lunge * 0.6;
    model.rightLegGroup.rotation.x = 0.28 + lunge * 0.8;
    model.rightShinGroup.rotation.x = 0.22 + Math.max(0, -lunge) * 0.5;

    if (!isSwinging) {
      // Aggressive bouncing battle-ready guard!
      model.torsoGroup.rotation.x = 0.16;
      model.torsoGroup.rotation.y = -0.22 + Math.sin(t * 5.2) * 0.05;
      model.headGroup.rotation.set(-0.08, 0.22, 0);
      model.rightArmGroup.rotation.x = -0.95 + Math.sin(t * 6.5) * 0.08;
      model.rightArmGroup.rotation.z = -0.24;
      model.rightForearmGroup.rotation.x = -1.05;
      model.leftArmGroup.rotation.x = -1.08 + Math.cos(t * 6.5) * 0.08;
      model.leftArmGroup.rotation.z = 0.32;
      model.leftForearmGroup.rotation.x = -1.15;
    } else if (comboIdx === 0) {
      // Attack 1: Explosive Overhead Club Slam!
      model.torsoGroup.rotation.x = 0.12 - wind * 0.28 + strike * 0.44;
      model.torsoGroup.rotation.y = -0.38 * wind + 0.42 * strike;
      model.headGroup.rotation.set(-0.12 * strike, -model.torsoGroup.rotation.y * 0.65, 0);
      model.rightArmGroup.rotation.x = -1.1 - wind * 1.45 + strike * 1.65;
      model.rightArmGroup.rotation.z = -0.22 - wind * 0.18;
      model.rightForearmGroup.rotation.x = -1.1 + wind * 0.35 + strike * 0.55;
      model.leftArmGroup.rotation.x = -0.85 + strike * 0.65;
      model.leftForearmGroup.rotation.x = -1.1;
    } else if (comboIdx === 1) {
      // Attack 2: Wide Forehand Horizontal Slash!
      model.torsoGroup.rotation.x = 0.2 + strike * 0.16;
      model.torsoGroup.rotation.y = -0.68 * wind + 0.85 * strike;
      model.headGroup.rotation.set(-0.08, -model.torsoGroup.rotation.y * 0.72, 0);
      model.rightArmGroup.rotation.x = -1.18 + strike * 0.35;
      model.rightArmGroup.rotation.z = -0.88 * wind + 0.72 * strike;
      model.rightForearmGroup.rotation.x = -0.75 + strike * 0.35;
      model.leftArmGroup.rotation.x = -0.9 + wind * 0.35;
      model.leftArmGroup.rotation.z = 0.45;
      model.leftForearmGroup.rotation.x = -1.15;
    } else {
      // Attack 3: Left Hook / Bash + Right Cross!
      model.torsoGroup.rotation.x = 0.22 + strike * 0.2;
      model.torsoGroup.rotation.y = 0.55 * wind - 0.58 * strike;
      model.headGroup.rotation.set(-0.1, -model.torsoGroup.rotation.y * 0.7, 0);
      model.leftArmGroup.rotation.x = -0.7 - wind * 0.85 + strike * -0.4;
      model.leftArmGroup.rotation.z = 0.65 * wind - 0.35 * strike;
      model.leftForearmGroup.rotation.x = -1.25 + strike * 0.65;
      model.rightArmGroup.rotation.x = -1.15 + strike * 0.42;
      model.rightForearmGroup.rotation.x = -1.05;
    }

    model.skirtPivot.rotation.x = -0.18 - lunge * 0.35;
    return;
  }

  if (isWorking) {
    // Rhythmic building/chopping strike with club/hatchet & knee dip
    const chop = Math.sin(workAnim * Math.PI);
    const kneeDip = Math.max(0, chop) * 0.14;
    model.bodyPivot.position.y = -kneeDip * 0.28;
    model.leftLegGroup.rotation.x = -0.18 - kneeDip;
    model.leftShinGroup.rotation.x = 0.2 + kneeDip * 0.8;
    model.rightLegGroup.rotation.x = 0.16;
    model.rightShinGroup.rotation.x = 0.14;
    model.torsoGroup.rotation.x = 0.12 + chop * 0.34;
    model.torsoGroup.rotation.y = -0.25 + chop * 0.48;
    model.headGroup.rotation.set(0.08, -0.12, 0);
    model.rightArmGroup.rotation.x = -2.25 + chop * 1.95;
    model.rightArmGroup.rotation.z = -0.2;
    model.rightForearmGroup.rotation.x = -0.85 + chop * 0.55;
    model.leftArmGroup.rotation.x = -1.4 + chop * 1.1;
    model.leftForearmGroup.rotation.x = -0.9;
    model.skirtPivot.rotation.x = -0.1 - chop * 0.08;
    return;
  }

  if (isSharpening) {
    const stroke = Math.sin(t * 7.5);
    model.bodyPivot.position.y = -0.06;
    model.leftLegGroup.rotation.x = -0.22;
    model.rightLegGroup.rotation.x = 0.18;
    model.leftShinGroup.rotation.x = 0.25;
    model.rightShinGroup.rotation.x = 0.18;
    model.torsoGroup.rotation.x = 0.24;
    model.torsoGroup.rotation.y = 0.1;
    model.headGroup.rotation.set(0.28, -0.05, 0);
    model.leftArmGroup.rotation.x = -0.82;
    model.leftForearmGroup.rotation.x = -0.85;
    model.rightArmGroup.rotation.x = -0.78 + stroke * 0.22;
    model.rightForearmGroup.rotation.x = -0.95 - stroke * 0.25;
    model.skirtPivot.rotation.x = -0.12;
    return;
  }

  if (isPraying) {
    const sway = Math.sin(t * 3.8);
    model.bodyPivot.position.y = Math.sin(t * 7.6) * 0.015;
    model.leftLegGroup.rotation.x = -0.06;
    model.rightLegGroup.rotation.x = -0.06;
    model.leftShinGroup.rotation.x = 0.08;
    model.rightShinGroup.rotation.x = 0.08;
    model.torsoGroup.rotation.x = -0.08 + sway * 0.05;
    model.torsoGroup.rotation.y = Math.sin(t * 2.0) * 0.1;
    model.headGroup.rotation.set(-0.24, Math.sin(t * 2.2) * 0.08, 0);
    model.leftArmGroup.rotation.x = -2.35 + sway * 0.18;
    model.rightArmGroup.rotation.x = -2.35 - sway * 0.18;
    model.leftArmGroup.rotation.z = 0.35;
    model.rightArmGroup.rotation.z = -0.35;
    model.leftForearmGroup.rotation.x = -0.45;
    model.rightForearmGroup.rotation.x = -0.45;
    model.skirtPivot.rotation.x = 0;
    return;
  }

  // Standard Walk / Sprint & Idle Breathing
  const stride = isMoving ? Math.sin(walkPhase) : 0;
  const kneeLiftL = isMoving ? Math.max(0, Math.cos(walkPhase)) * 0.62 : 0.03;
  const kneeLiftR = isMoving ? Math.max(0, -Math.cos(walkPhase)) * 0.62 : 0.03;
  const bob = isMoving
    ? Math.abs(Math.sin(walkPhase)) * 0.044
    : Math.sin(t * 2.3) * 0.008;

  model.leftLegGroup.rotation.x = stride * 0.58;
  model.rightLegGroup.rotation.x = -stride * 0.58;
  model.leftShinGroup.rotation.x = kneeLiftL;
  model.rightShinGroup.rotation.x = kneeLiftR;
  model.bodyPivot.position.y = bob;

  model.torsoGroup.rotation.x = isMoving ? 0.12 : Math.sin(t * 2.3) * 0.015;
  model.torsoGroup.rotation.y = isMoving
    ? Math.sin(walkPhase) * 0.16
    : Math.sin(t * 1.1) * 0.045;
  model.headGroup.rotation.set(
    isMoving ? -0.06 : Math.sin(t * 1.6) * 0.02,
    Math.sin(t * 1.45) * 0.07 - model.torsoGroup.rotation.y * 0.3,
    0,
  );

  model.rightArmGroup.rotation.x = isMoving
    ? -stride * 0.58
    : -0.05 + Math.sin(t * 2.1) * 0.03;
  model.leftArmGroup.rotation.x = isMoving
    ? stride * 0.58
    : -0.05 - Math.sin(t * 2.1) * 0.03;
  model.rightForearmGroup.rotation.x = isMoving
    ? -0.28 - Math.max(0, -stride) * 0.38
    : -0.18;
  model.leftForearmGroup.rotation.x = isMoving
    ? -0.28 - Math.max(0, stride) * 0.38
    : -0.18;
  model.skirtPivot.rotation.x = isMoving ? -Math.abs(stride) * 0.12 : 0;
}
