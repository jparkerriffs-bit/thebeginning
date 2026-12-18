import * as THREE from 'three';

export const MYSTIC_SHAMAN_SPRITESHEET_URL = '/assets/aistudio/thor_spritesheet__2__d49cbdeb.png';

interface SpriteRect {
  x: number;
  y: number;
  w: number;
  h: number;
  footYOffset?: number; // pixels from bottom of rect where feet rest (handles dangling bottom lightning)
}

// Verified exact pixel bounding boxes from thor_spritesheet__2__d49cbdeb.png (475x506 RGBA):
// Idle front-facing stances (band y=324..354) + Arcane Lightning channeling sequence (row y=0..40)
const SHAMAN_ANIM_RECTS: SpriteRect[] = [
  // Standing / breathing idle front-facing stances
  { x: 1, y: 324, w: 19, h: 31, footYOffset: 0 },
  { x: 21, y: 324, w: 20, h: 31, footYOffset: 0 },
  { x: 1, y: 324, w: 19, h: 31, footYOffset: 0 },
  { x: 42, y: 324, w: 20, h: 31, footYOffset: 0 },
  // Iconic arcane lightning channeling cycle
  { x: 1, y: 1, w: 37, h: 34, footYOffset: 0 },
  { x: 42, y: 0, w: 35, h: 34, footYOffset: 0 },
  { x: 82, y: 1, w: 36, h: 39, footYOffset: 5 },
  { x: 121, y: 2, w: 36, h: 38, footYOffset: 4 },
  { x: 42, y: 0, w: 35, h: 34, footYOffset: 0 },
  { x: 1, y: 1, w: 37, h: 34, footYOffset: 0 },
];

const FRAME_W = 42;
const FRAME_H = 44;

export interface MysticShamanSpriteAssets {
  textures: THREE.CanvasTexture[];
  previewUrl: string;
}

let cachedAssets: MysticShamanSpriteAssets | null = null;
let loadPromise: Promise<MysticShamanSpriteAssets> | null = null;

/**
 * Recolors ONLY the original blue team-color tunic & lightning pixels into
 * Team 1 Mystic Arcanist Black & Purple while keeping horns, skin, staff, and gold trim intact.
 */
function recolorToMysticArcanist(imgData: ImageData): void {
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 20) {
      data[i + 3] = 0;
      continue;
    }
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const bOverR = b - r;
    const bOverG = b - g;

    // Saturated blue tunic / arcane lightning channel
    if (bOverR > 22 && bOverG > 10) {
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (lum < 0.24) {
        // Deep obsidian black-violet shadow
        const t = lum / 0.24;
        data[i] = Math.round(16 + t * 42);
        data[i + 1] = Math.round(10 + t * 18);
        data[i + 2] = Math.round(28 + t * 76);
      } else if (lum < 0.62) {
        // Rich Mystic Arcanist arcane purple tunic
        const t = (lum - 0.24) / 0.38;
        data[i] = Math.round(92 + t * 94);
        data[i + 1] = Math.round(28 + t * 62);
        data[i + 2] = Math.round(168 + t * 84);
      } else {
        // Bright electric violet-lavender lightning arcs
        const t = Math.min(1, (lum - 0.62) / 0.38);
        data[i] = Math.round(198 + t * 52);
        data[i + 1] = Math.round(124 + t * 112);
        data[i + 2] = 255;
      }
      data[i + 3] = 255;
    } else if (bOverR > 16 && lumIsDarkBlue(r, g, b)) {
      // Dark navy-black shadow trim -> obsidian violet
      data[i] = Math.round(24 + r * 0.45);
      data[i + 1] = Math.round(14 + g * 0.32);
      data[i + 2] = Math.round(42 + b * 0.62);
      data[i + 3] = 255;
    } else {
      data[i + 3] = 255;
    }
  }
}

function lumIsDarkBlue(r: number, g: number, b: number): boolean {
  return b < 115 && r < 70 && g < 80;
}

function extractRecoloredFrame(
  img: HTMLImageElement,
  rect: SpriteRect
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = FRAME_W;
  canvas.height = FRAME_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, FRAME_W, FRAME_H);

  const footBaseline = FRAME_H - 6;
  const dx = Math.floor((FRAME_W - rect.w) * 0.5);
  const dy = Math.max(0, footBaseline - (rect.h - (rect.footYOffset ?? 0)));

  ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h, dx, dy, rect.w, rect.h);
  const imgData = ctx.getImageData(0, 0, FRAME_W, FRAME_H);
  recolorToMysticArcanist(imgData);
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

export function getMysticShamanFramesSync(): MysticShamanSpriteAssets | null {
  return cachedAssets;
}

export function loadMysticShamanFrames(): Promise<MysticShamanSpriteAssets> {
  if (cachedAssets) return Promise.resolve(cachedAssets);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<MysticShamanSpriteAssets>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const textures: THREE.CanvasTexture[] = [];
        let previewUrl = MYSTIC_SHAMAN_SPRITESHEET_URL;

        for (let i = 0; i < SHAMAN_ANIM_RECTS.length; i++) {
          const frameCanvas = extractRecoloredFrame(img, SHAMAN_ANIM_RECTS[i]);
          if (i === 4) {
            // Iconic front-facing lightning-channeling Shaman frame as HUD thumbnail
            previewUrl = frameCanvas.toDataURL('image/png');
          }
          const tex = new THREE.CanvasTexture(frameCanvas);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.magFilter = THREE.NearestFilter;
          tex.minFilter = THREE.NearestFilter;
          tex.generateMipmaps = false;
          tex.needsUpdate = true;
          textures.push(tex);
        }

        cachedAssets = { textures, previewUrl };
        resolve(cachedAssets);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => {
      reject(new Error('Failed to load Mystic Arcanist Shaman sprite sheet.'));
    };
    img.src = MYSTIC_SHAMAN_SPRITESHEET_URL;
  });

  return loadPromise;
}
