import React, { useCallback, useEffect, useRef } from 'react';
import { MinimapSnapshot, MinimapUnit } from '../game/rtsEngine';

interface MinimapProps {
  snapshot: MinimapSnapshot | null;
  onFocusWorld: (x: number, z: number) => void;
  docked?: boolean;
  width?: number;
  height?: number;
}

const DEFAULT_MAP_WIDTH = 208;
const DEFAULT_MAP_HEIGHT = 156;

const TEAM_COLORS: Record<
  MinimapUnit['team'],
  { fill: string; stroke: string }
> = {
  1: { fill: '#111318', stroke: '#f5e1a4' },
  2: { fill: '#ff3347', stroke: '#2b060a' },
  3: { fill: '#ffd629', stroke: '#332400' },
  4: { fill: '#2ce673', stroke: '#042913' },
  5: { fill: '#ff9d2e', stroke: '#3d1504' },
  6: { fill: '#1de6b8', stroke: '#052e27' },
  7: { fill: '#e84a90', stroke: '#380920' },
  8: { fill: '#5ce1ff', stroke: '#062638' },
  wild: { fill: '#e8d4ad', stroke: 'rgba(20, 16, 10, 0.7)' },
};

const STONE_BAR_H =
  'linear-gradient(180deg, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0.06) 30%, rgba(0,0,0,0.1) 64%, rgba(0,0,0,0.36) 100%), repeating-linear-gradient(90deg, #94968c 0px, #7f8177 26px, #595b53 29px, #888a81 31px, #6e7067 54px)';
const STONE_BAR_V =
  'linear-gradient(90deg, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0.06) 30%, rgba(0,0,0,0.1) 64%, rgba(0,0,0,0.36) 100%), repeating-linear-gradient(180deg, #94968c 0px, #7f8177 26px, #595b53 29px, #888a81 31px, #6e7067 54px)';
const STONE_CORNER =
  'linear-gradient(160deg, #9a9c92 0%, #7a7c72 45%, #5f6158 100%)';

function CornerMeander({ rotation }: { rotation: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      className="pointer-events-none block h-full w-full p-[14%]"
      style={{ transform: `rotate(${rotation}deg)` }}
    >
      <path
        d="M5 35 H35 V5 H12 V27 H28 V15 H20"
        fill="none"
        stroke="#43463d"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M29 29 h6 v6 h-6 z" fill="none" stroke="#43463d" strokeWidth="2.2" />
      <path
        d="M8 32 H32 V8"
        fill="none"
        stroke="rgba(255,255,255,0.35)"
        strokeWidth="1.2"
      />
    </svg>
  );
}

/**
 * Stone tablet cover for the minimap: segmented stone bars on all four
 * sides with carved meander corner blocks, recreated from the supplied
 * artwork in pure CSS/SVG. Purely decorative and click-transparent.
 */
function StoneMinimapFrame() {
  const barBase: React.CSSProperties = {
    position: 'absolute',
    pointerEvents: 'none',
    boxShadow:
      'inset 0 1px 0 rgba(255,255,255,0.35), inset 0 -2px 0 rgba(0,0,0,0.4)',
  };
  const cornerBase: React.CSSProperties = {
    position: 'absolute',
    width: '15%',
    height: '19%',
    backgroundImage: STONE_CORNER,
    border: '1px solid #3d3f38',
    boxShadow:
      'inset 0 1px 0 rgba(255,255,255,0.4), inset 0 -2px 0 rgba(0,0,0,0.35)',
    pointerEvents: 'none',
  };
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {/* Top / bottom stone bars */}
      <div style={{ ...barBase, top: 0, left: '15%', right: '15%', height: '11%', backgroundImage: STONE_BAR_H }} />
      <div style={{ ...barBase, bottom: 0, left: '15%', right: '15%', height: '11%', backgroundImage: STONE_BAR_H }} />
      {/* Left / right stone bars */}
      <div style={{ ...barBase, left: 0, top: '19%', bottom: '19%', width: '8%', backgroundImage: STONE_BAR_V }} />
      <div style={{ ...barBase, right: 0, top: '19%', bottom: '19%', width: '8%', backgroundImage: STONE_BAR_V }} />
      {/* Meander corner blocks */}
      <div style={{ ...cornerBase, top: 0, left: 0 }}>
        <CornerMeander rotation={0} />
      </div>
      <div style={{ ...cornerBase, top: 0, right: 0 }}>
        <CornerMeander rotation={90} />
      </div>
      <div style={{ ...cornerBase, bottom: 0, right: 0 }}>
        <CornerMeander rotation={180} />
      </div>
      <div style={{ ...cornerBase, bottom: 0, left: 0 }}>
        <CornerMeander rotation={270} />
      </div>
      {/* Moss flecks on the stone */}
      <span className="absolute block rounded-full" style={{ top: '9%', left: '30%', width: '3%', height: '3%', backgroundColor: 'rgba(90, 122, 58, 0.55)' }} />
      <span className="absolute block rounded-full" style={{ bottom: '10%', right: '26%', width: '3.5%', height: '3.5%', backgroundColor: 'rgba(90, 122, 58, 0.5)' }} />
      <span className="absolute block rounded-full" style={{ top: '38%', left: '6.5%', width: '2.5%', height: '2.5%', backgroundColor: 'rgba(90, 122, 58, 0.45)' }} />
    </div>
  );
}

export const Minimap: React.FC<MinimapProps> = ({
  snapshot,
  onFocusWorld,
  docked = false,
  width = DEFAULT_MAP_WIDTH,
  height = DEFAULT_MAP_HEIGHT,
}) => {
  const mapWidth = Math.max(120, Math.round(width));
  const mapHeight = Math.max(90, Math.round(height));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const terrainImgRef = useRef<HTMLImageElement | null>(null);
  const terrainSrcRef = useRef<string>('');
  const draggingRef = useRef(false);

  const drawSnapshot = useCallback(
    (snap: MinimapSnapshot | null, terrainImg: HTMLImageElement | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(mapWidth * dpr);
      const targetH = Math.round(mapHeight * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, mapWidth, mapHeight);

      if (!snap) {
        ctx.restore();
        return;
      }

      const { bounds, cameraQuad, units } = snap;
      const spanX = Math.max(1, bounds.maxX - bounds.minX);
      const spanZ = Math.max(1, bounds.maxZ - bounds.minZ);
      const toPx = (x: number) => ((x - bounds.minX) / spanX) * mapWidth;
      const toPy = (z: number) => ((z - bounds.minZ) / spanZ) * mapHeight;

      // 1. Translucent terrain heightmap silhouette
      if (terrainImg && terrainImg.complete && terrainImg.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = docked ? 0.78 : 1;
        ctx.drawImage(terrainImg, 0, 0, mapWidth, mapHeight);
        ctx.restore();
      }

      // Subtle tactical crosshair grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(mapWidth * 0.5, 0);
      ctx.lineTo(mapWidth * 0.5, mapHeight);
      ctx.moveTo(0, mapHeight * 0.5);
      ctx.lineTo(mapWidth, mapHeight * 0.5);
      ctx.stroke();

      // 1b. Warrior Guard Tower Call to Arms blue sight circles on world overview
      if (snap.alarmCircles && snap.alarmCircles.length > 0) {
        const pxPerWorldX = mapWidth / spanX;
        const pxPerWorldZ = mapHeight / spanZ;
        for (const circle of snap.alarmCircles) {
          const cx = toPx(circle.x);
          const cy = toPy(circle.z);
          const rx = Math.max(6, circle.radius * pxPerWorldX);
          const ry = Math.max(6, circle.radius * pxPerWorldZ);
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(69, 184, 255, 0.16)';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#45b8ff';
          ctx.stroke();
          ctx.restore();
        }
      }

      // 2. Unit markers: Wildmen first, then Knights, then Generals on top
      const wildmen: MinimapUnit[] = [];
      const knights: MinimapUnit[] = [];
      const generals: MinimapUnit[] = [];
      for (const u of units) {
        if (u.team === 'wild') {
          wildmen.push(u);
        } else if (u.isGeneral) {
          generals.push(u);
        } else {
          knights.push(u);
        }
      }

      for (const w of wildmen) {
        const px = toPx(w.x);
        const py = toPy(w.z);
        if (px < -4 || px > mapWidth + 4 || py < -4 || py > mapHeight + 4) {
          continue;
        }
        ctx.beginPath();
        ctx.arc(px, py, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = TEAM_COLORS.wild.fill;
        ctx.fill();
      }

      for (const k of knights) {
        const px = toPx(k.x);
        const py = toPy(k.z);
        if (px < -6 || px > mapWidth + 6 || py < -6 || py > mapHeight + 6) {
          continue;
        }
        const palette = TEAM_COLORS[k.team];
        ctx.beginPath();
        ctx.arc(px, py, k.selected ? 3.2 : 2.7, 0, Math.PI * 2);
        ctx.fillStyle = palette.fill;
        ctx.fill();
        ctx.lineWidth = k.selected ? 1.4 : 1.05;
        ctx.strokeStyle = k.selected ? '#ffffff' : palette.stroke;
        ctx.stroke();
      }

      for (const g of generals) {
        const px = toPx(g.x);
        const py = toPy(g.z);
        if (px < -8 || px > mapWidth + 8 || py < -8 || py > mapHeight + 8) {
          continue;
        }
        const palette = TEAM_COLORS[g.team];

        // Subtle outer halo ring so Generals read immediately apart from Knights
        ctx.beginPath();
        ctx.arc(px, py, g.selected ? 6.2 : 5.3, 0, Math.PI * 2);
        ctx.strokeStyle =
          g.team === 1
            ? 'rgba(245, 225, 164, 0.85)'
            : g.team === 2
              ? 'rgba(255, 82, 99, 0.72)'
              : g.team === 3
                ? 'rgba(255, 218, 72, 0.78)'
                : g.team === 4
                  ? 'rgba(66, 240, 132, 0.75)'
                  : g.team === 5
                    ? 'rgba(255, 157, 46, 0.8)'
                    : g.team === 6
                      ? 'rgba(29, 230, 184, 0.8)'
                      : g.team === 7
                        ? 'rgba(232, 74, 144, 0.8)'
                        : 'rgba(92, 225, 255, 0.82)';
        ctx.lineWidth = g.selected ? 1.5 : 1.15;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = palette.fill;
        ctx.fill();
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = palette.stroke;
        ctx.stroke();
      }

      // 3. Live camera frustum ground footprint trapezoid
      if (cameraQuad.length >= 4) {
        ctx.beginPath();
        ctx.moveTo(toPx(cameraQuad[0].x), toPy(cameraQuad[0].z));
        for (let i = 1; i < cameraQuad.length; i++) {
          ctx.lineTo(toPx(cameraQuad[i].x), toPy(cameraQuad[i].z));
        }
        ctx.closePath();

        ctx.fillStyle = 'rgba(255, 250, 232, 0.09)';
        ctx.fill();

        ctx.lineWidth = 1.45;
        ctx.strokeStyle = 'rgba(255, 245, 205, 0.92)';
        ctx.stroke();
      }

      ctx.restore();
    },
    [mapWidth, mapHeight, docked],
  );

  // Cache decoded terrain image whenever the heightmap image URL updates
  useEffect(() => {
    const nextSrc = snapshot?.terrainDataUrl ?? '';
    if (!nextSrc) {
      terrainSrcRef.current = '';
      terrainImgRef.current = null;
      return;
    }
    if (nextSrc !== terrainSrcRef.current) {
      terrainSrcRef.current = nextSrc;
      const img = new Image();
      img.onload = () => {
        terrainImgRef.current = img;
        drawSnapshot(snapshot, img);
      };
      img.src = nextSrc;
    }
  }, [snapshot, drawSnapshot]);

  // Redraw units and live camera view on every snapshot tick
  useEffect(() => {
    drawSnapshot(snapshot, terrainImgRef.current);
  }, [snapshot, drawSnapshot]);

  const focusFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas || !snapshot) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const u = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const v = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      const wx =
        snapshot.bounds.minX + u * (snapshot.bounds.maxX - snapshot.bounds.minX);
      const wz =
        snapshot.bounds.minZ + v * (snapshot.bounds.maxZ - snapshot.bounds.minZ);
      onFocusWorld(wx, wz);
    },
    [snapshot, onFocusWorld],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      draggingRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      focusFromClientPoint(e.clientX, e.clientY);
    },
    [focusFromClientPoint],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!draggingRef.current) return;
      e.stopPropagation();
      focusFromClientPoint(e.clientX, e.clientY);
    },
    [focusFromClientPoint],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!draggingRef.current) return;
      e.stopPropagation();
      draggingRef.current = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    },
    [],
  );

  return (
    <div
      className={
        docked
          ? 'pointer-events-auto relative select-none opacity-[0.9] transition-opacity duration-150 hover:opacity-100'
          : 'pointer-events-auto fixed top-3 right-3 z-20 select-none shadow-[0_10px_28px_rgba(0,0,0,0.45)]'
      }
      style={{
        width: `${mapWidth}px`,
        height: `${mapHeight}px`,
        backgroundColor: '#0a0f0c',
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label="Battlefield minimap — click or drag to move camera"
        style={{ width: `${mapWidth}px`, height: `${mapHeight}px` }}
        className="block cursor-crosshair"
      />
      {/* Floating minimaps keep the CSS stone frame; docked minimaps use
          the minimapcover.png artwork behind the canvas (which has its
          own baked-in N), so no overlay is drawn for them. */}
      {!docked && <StoneMinimapFrame />}
      {!docked && (
        <span
          className="pointer-events-none absolute text-[9px] font-semibold tracking-wider text-white/70 uppercase"
          style={{ left: '11%', top: '12.5%' }}
        >
          N
        </span>
      )}
    </div>
  );
};
