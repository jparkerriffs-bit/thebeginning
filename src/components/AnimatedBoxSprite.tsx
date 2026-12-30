import { useEffect, useRef } from 'react';
import {
  buildKnightSheetRects,
  extractKnightSheetRows,
  KnightSheetRects,
} from '../game/knightSheetSlicer';

export type BoxSpriteKind =
  | 'brave'
  | 'brave_yellow'
  | 'brave_loki'
  | 'brave_frost'
  | 'brave_templar'
  | 'wildman';

type BoxBraveKind = Exclude<BoxSpriteKind, 'wildman'>;

const BRAVE_SHEET_URLS: Record<BoxBraveKind, string> = {
  brave: '/assets/aistudio/blue_shaman_knights_hd2x_spritesheet.png',
  brave_yellow: '/assets/aistudio/yellow_shaman_knights_hd2x_spritesheet.png',
  brave_loki: '/assets/aistudio/loki_knights_hd2x_spritesheet.png',
  brave_frost: '/assets/aistudio/frost_vanguard_spritesheet.png',
  brave_templar: '/assets/aistudio/crimson_templar_spritesheet.png',
};

const WILDMAN_WALK_URLS: readonly string[] = [
  '/assets/aistudio/72_8fc12d1e.png',
  '/assets/aistudio/73_9e850e8f.png',
  '/assets/aistudio/74_4bbe14d0.png',
  '/assets/aistudio/75_db40358d.png',
];

const cachedImages = new Map<string, HTMLImageElement>();
const cachedBraveRects = new Map<string, KnightSheetRects>();
const failedSheets = new Set<string>();

function loadImage(url: string): HTMLImageElement {
  let img = cachedImages.get(url);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    cachedImages.set(url, img);
    img.src = url;
  }
  return img;
}

interface AnimatedBoxSpriteProps {
  kind: BoxSpriteKind;
  action?: 'walk' | 'attack' | 'work' | 'idle';
  size?: number;
  fps?: number;
  className?: string;
}

export function AnimatedBoxSprite({
  kind,
  action = 'walk',
  size = 40,
  fps = 7,
  className = '',
}: AnimatedBoxSpriteProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(size * dpr));
    canvas.height = canvas.width;
    ctx.imageSmoothingEnabled = false;

    const drawContain = (
      img: HTMLImageElement,
      sx: number,
      sy: number,
      sw: number,
      sh: number,
    ) => {
      const scale = Math.min(canvas.width / sw, canvas.height / sh) * 0.94;
      const dw = sw * scale;
      const dh = sh * scale;
      const dx = (canvas.width - dw) / 2;
      const dy = canvas.height - dh - canvas.height * 0.03;
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    };

    let raf = 0;
    let start: number | null = null;

    if (kind === 'wildman') {
      const frames = WILDMAN_WALK_URLS.map(loadImage);
      const loop = (now: number) => {
        if (start === null) start = now;
        const elapsed = Math.max(0, (now - start) / 1000);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const idx = Math.floor(elapsed * fps) % frames.length;
        const img = frames[idx];
        if (img && img.complete && img.naturalWidth > 0) {
          drawContain(img, 0, 0, img.naturalWidth, img.naturalHeight);
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(raf);
    }

    const url = BRAVE_SHEET_URLS[kind];
    const sheetImg = loadImage(url);

    const loop = (now: number) => {
      if (start === null) start = now;
      const elapsed = Math.max(0, (now - start) / 1000);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (sheetImg.complete && sheetImg.naturalWidth > 0) {
        let rects = cachedBraveRects.get(url);
        if (!rects && !failedSheets.has(url)) {
          try {
            rects = buildKnightSheetRects(extractKnightSheetRows(sheetImg));
            cachedBraveRects.set(url, rects);
          } catch {
            failedSheets.add(url);
          }
        }
        const actionRows = rects?.[action];
        const framesList =
          (actionRows && actionRows[0] && actionRows[0].length > 0
            ? actionRows[0]
            : rects?.walk?.[0]) ?? null;
        if (framesList && framesList.length > 0) {
          const idx = Math.floor(elapsed * fps) % framesList.length;
          const frame = framesList[idx];
          if (frame) {
            const [sx, sy, sw, sh] = frame;
            drawContain(sheetImg, sx, sy, sw, sh);
          }
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [kind, action, size, fps]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none shrink-0 object-contain ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  );
}
