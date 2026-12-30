import { useEffect, useRef } from 'react';
import {
  GeneralAnimState,
  GeneralSpriteVariant,
  getGeneralAnimSource,
} from '../game/generalSprites';

interface GeneralPortraitSpriteProps {
  variant: GeneralSpriteVariant;
  animState: GeneralAnimState;
  /** 0 = Front (South) .. 4 = Back (North), camera-relative like the world sprite. */
  dir: number;
  flipX: boolean;
  /** CSS pixel size (square). */
  size: number;
  fallbackUrl: string;
}

type FrameRef =
  | { kind: 'sheet'; rect: readonly [number, number, number, number] }
  | { kind: 'url'; url: string };

const imageCache = new Map<string, HTMLImageElement>();

function getImage(url: string): HTMLImageElement {
  let img = imageCache.get(url);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    imageCache.set(url, img);
    img.src = url;
  }
  return img;
}

const isImageReady = (img: HTMLImageElement): boolean =>
  img.complete && img.naturalWidth > 0;

/** Frame durations matching the in-world sprite animator (general.ts). */
const STATE_FPS: Record<GeneralAnimState, number> = {
  idle: 2.4,
  walk: 11.0,
  cast: 12.0,
  attack: 14.0,
  airborne: 9.5,
  reincarnate: 8.0,
};

const ONE_SHOT_STATES: ReadonlySet<GeneralAnimState> = new Set([
  'cast',
  'attack',
  'reincarnate',
]);

export function GeneralPortraitSprite({
  variant,
  animState,
  dir,
  flipX,
  size,
  fallbackUrl,
}: GeneralPortraitSpriteProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef<{
    variant: GeneralSpriteVariant;
    animState: GeneralAnimState;
    dir: number;
    flipX: boolean;
    fallbackUrl: string;
  }>({ variant, animState, dir, flipX, fallbackUrl });
  propsRef.current = { variant, animState, dir, flipX, fallbackUrl };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(size * dpr));
    canvas.height = canvas.width;
    ctx.imageSmoothingEnabled = false;

    const source = getGeneralAnimSource(variant);
    const sheetImg =
      source.kind === 'sheet' ? getImage(source.sheetUrl) : null;
    let fallbackImg: HTMLImageElement | null =
      sheetImg ? null : getImage(fallbackUrl);
    const onSheetError = () => {
      if (!fallbackImg) {
        fallbackImg = getImage(fallbackUrl);
      }
    };
    if (sheetImg) {
      sheetImg.addEventListener('error', onSheetError);
    }

    // One-shot states play once then hold the last frame; loop states cycle.
    const oneShotStart = { current: 0 as number | null, state: '' as string };

    const frameListFor = (
      state: GeneralAnimState,
      d: number,
    ): FrameRef[] => {
      const safeDir = Math.max(0, Math.min(4, Math.round(d))) as 0 | 1 | 2 | 3 | 4;
      if (source.kind === 'sheet') {
        const rects = source.rects[state];
        // 'reincarnate' is a flat list (not per-direction); others are per-dir.
        const list =
          state === 'reincarnate'
            ? (rects as readonly (readonly [number, number, number, number])[])
            : (rects[safeDir] ?? rects[0] ?? []);
        return (list as readonly (readonly [
          number,
          number,
          number,
          number,
        ])[]).map((rect) => ({ kind: 'sheet' as const, rect }));
      }
      const urls =
        state === 'reincarnate'
          ? source.urls.reincarnate
          : (source.urls[state][safeDir] ?? source.urls[state][0] ?? []);
      return urls.map((url) => ({ kind: 'url' as const, url }));
    };

    let raf = 0;
    const draw = (now: number) => {
      const p = propsRef.current;
      const list = frameListFor(p.animState, p.dir);
      const fps = STATE_FPS[p.animState] ?? 10;
      let frameIdx = 0;
      if (list.length > 0) {
        if (ONE_SHOT_STATES.has(p.animState)) {
          if (oneShotStart.state !== p.animState) {
            oneShotStart.state = p.animState;
            oneShotStart.current = now;
          }
          const t = ((now - (oneShotStart.current ?? now)) / 1000) * fps;
          frameIdx = Math.min(list.length - 1, Math.max(0, Math.floor(t)));
        } else {
          oneShotStart.state = '';
          oneShotStart.current = null;
          frameIdx = Math.floor((now / 1000) * fps) % list.length;
        }
      }
      const frame = list[frameIdx];

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const paint = (
        img: HTMLImageElement,
        sx: number,
        sy: number,
        sw: number,
        sh: number,
      ) => {
        // Contain-fit the source rect into the canvas, pixelated.
        const scale = Math.min(
          canvas.width / sw,
          canvas.height / sh,
        );
        const dw = sw * scale;
        const dh = sh * scale;
        const dx = (canvas.width - dw) / 2;
        const dy = (canvas.height - dh) / 2;
        const shouldFlip =
          p.animState !== 'reincarnate' &&
          p.dir > 0 &&
          p.dir < 4 &&
          p.flipX;
        ctx.save();
        if (shouldFlip) {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
        ctx.restore();
      };

      let drew = false;
      if (frame) {
        if (frame.kind === 'sheet' && sheetImg && isImageReady(sheetImg)) {
          const [sx, sy, sw, sh] = frame.rect;
          paint(sheetImg, sx, sy, sw, sh);
          drew = true;
        } else if (frame.kind === 'url') {
          const img = getImage(frame.url);
          if (isImageReady(img)) {
            paint(img, 0, 0, img.naturalWidth, img.naturalHeight);
            drew = true;
          }
        }
      }
      if (!drew && fallbackImg && isImageReady(fallbackImg)) {
        paint(fallbackImg, 0, 0, fallbackImg.naturalWidth, fallbackImg.naturalHeight);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      if (sheetImg) {
        sheetImg.removeEventListener('error', onSheetError);
      }
    };
  }, [variant, fallbackUrl, size]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none object-contain"
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  );
}
