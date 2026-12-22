import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Compass,
  Flame,
  Mountain,
  RotateCcw,
  Shield,
  Sparkles,
  Waves,
  Wind,
} from 'lucide-react';
import type { GeneralSpriteVariant } from '../game/generalSprites';
import { ShamansRiftEngine } from '../game/shamansRift/engine';
import {
  BLUE_BASE_POS,
  JUNGLE_RIDGES,
  LANE_WAYPOINTS,
  OBJECTIVE_COORDS,
  RED_BASE_POS,
  RIFT_MAP_BOUNDS,
} from '../game/shamansRift/terrain';
import {
  RIFT_SHAMAN_OPTIONS,
  RiftSpellId,
  ShamansRiftHudSnapshot,
} from '../game/shamansRift/types';

interface ShamansRiftViewProps {
  onExit: () => void;
}

function formatClock(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ShamansRiftView: React.FC<ShamansRiftViewProps> = ({ onExit }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ShamansRiftEngine | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [hud, setHud] = useState<ShamansRiftHudSnapshot | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    try {
      const engine = new ShamansRiftEngine(mount, (snap) => {
        setHud(snap);
      });
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'WebGL could not be initialized on this device.',
      );
      return undefined;
    }
  }, []);

  // Draw crisp 2D Tactical Minimap using canonical RIFT_MAP_BOUNDS
  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    if (!canvas || !hud) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const spanX = RIFT_MAP_BOUNDS.maxX - RIFT_MAP_BOUNDS.minX;
    const spanZ = RIFT_MAP_BOUNDS.maxZ - RIFT_MAP_BOUNDS.minZ;
    const toX = (wx: number) => ((wx - RIFT_MAP_BOUNDS.minX) / spanX) * w;
    const toY = (wz: number) => ((wz - RIFT_MAP_BOUNDS.minZ) / spanZ) * h;

    // Deep sky/ocean backdrop outside the floating Rift continent
    ctx.fillStyle = '#0c2438';
    ctx.fillRect(0, 0, w, h);

    // Lush Summoner's Rift rounded-square continent landmass
    const landX = toX(-91);
    const landY = toY(RIFT_MAP_BOUNDS.minZ + 11);
    const landW = toX(91) - landX;
    const landH = toY(RIFT_MAP_BOUNDS.maxZ - 11) - landY;
    ctx.fillStyle = '#1f422b';
    ctx.beginPath();
    ctx.roundRect(landX, landY, landW, landH, 12);
    ctx.fill();
    ctx.strokeStyle = '#12281a';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Sculpted dark-green jungle ridges
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#142c1d';
    ctx.lineWidth = 5;
    for (const r of JUNGLE_RIDGES) {
      ctx.beginPath();
      ctx.moveTo(toX(r.ax), toY(r.az));
      ctx.lineTo(toX(r.bx), toY(r.bz));
      ctx.stroke();
    }

    // Iconic diagonal river (NW -> SE) & C-shaped Baron/Dragon Pits
    ctx.strokeStyle = hud.seaLevelDelta >= 0.45 ? '#0e6996' : '#1b72a1';
    ctx.lineWidth = 10.5;
    ctx.beginPath();
    ctx.moveTo(toX(-60), toY(OBJECTIVE_COORDS.swampAltar.z - 31));
    ctx.lineTo(toX(60), toY(OBJECTIVE_COORDS.vault.z + 31));
    ctx.stroke();

    ctx.fillStyle = '#165f87';
    ctx.beginPath();
    ctx.arc(toX(OBJECTIVE_COORDS.swampAltar.x), toY(OBJECTIVE_COORDS.swampAltar.z), 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(toX(OBJECTIVE_COORDS.vault.x), toY(OBJECTIVE_COORDS.vault.z), 7.5, 0, Math.PI * 2);
    ctx.fill();

    // Three Summoner's Rift dirt/stone lanes
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#5f5b3f';
    ctx.lineWidth = 6.2;
    (['top', 'mid', 'bot'] as const).forEach((lane) => {
      const pts = LANE_WAYPOINTS[lane];
      ctx.beginPath();
      pts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(toX(p.x), toY(p.z));
        else ctx.lineTo(toX(p.x), toY(p.z));
      });
      ctx.stroke();
    });

    // Stone Blue (SW) & Red (NE) Base Terraces
    ctx.fillStyle = '#334d5c';
    ctx.beginPath();
    ctx.arc(toX(BLUE_BASE_POS.x), toY(BLUE_BASE_POS.z), 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5c333c';
    ctx.beginPath();
    ctx.arc(toX(RED_BASE_POS.x), toY(RED_BASE_POS.z), 17, 0, Math.PI * 2);
    ctx.fill();

    for (const dot of hud.minimapDots) {
      const px = toX(dot.x);
      const py = toY(dot.z);
      if (dot.kind === 'blue_minion' || dot.kind === 'red_minion') {
        ctx.fillStyle = dot.kind === 'blue_minion' ? '#93c5fd' : '#fca5a5';
        ctx.fillRect(px - 1.3, py - 1.3, 2.6, 2.6);
      } else if (dot.kind === 'blue_tower' || dot.kind === 'red_tower') {
        ctx.fillStyle = dot.kind === 'blue_tower' ? '#38bdf8' : '#f43f5e';
        ctx.fillRect(px - 2.6, py - 2.6, 5.2, 5.2);
      } else if (dot.kind === 'blue_nexus' || dot.kind === 'red_nexus') {
        ctx.fillStyle = dot.kind === 'blue_nexus' ? '#0ea5e9' : '#e11d48';
        ctx.beginPath();
        ctx.arc(px, py, 4.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (dot.kind === 'objective') {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (dot.kind === 'blue_shaman' || dot.kind === 'red_shaman') {
        ctx.fillStyle = dot.kind === 'blue_shaman' ? '#ffffff' : '#fb7185';
        ctx.strokeStyle = dot.kind === 'blue_shaman' ? '#0284c7' : '#881337';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, 4.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }, [hud]);

  const handleMinimapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const u = (e.clientX - rect.left) / rect.width;
    const v = (e.clientY - rect.top) / rect.height;
    const wx = RIFT_MAP_BOUNDS.minX + u * (RIFT_MAP_BOUNDS.maxX - RIFT_MAP_BOUNDS.minX);
    const wz = RIFT_MAP_BOUNDS.minZ + v * (RIFT_MAP_BOUNDS.maxZ - RIFT_MAP_BOUNDS.minZ);
    engineRef.current?.panCameraTo(wx, wz);
  };

  const handleSpellClick = (id: RiftSpellId, event: React.MouseEvent<HTMLButtonElement>) => {
    // Blur so the button keeps no keyboard focus: no hotkeys, and Space/E/Q
    // can never re-trigger (re-select) the spell.
    event.currentTarget.blur();
    engineRef.current?.selectSpell(id);
  };

  const handleShamanSelect = (variant: GeneralSpriteVariant) => {
    engineRef.current?.setShamanVariant(variant);
  };

  return (
    <div className="fixed inset-0 z-50 h-screen w-screen overflow-hidden bg-[#3a6fa8] text-slate-100 select-none">
      {/* Full-Viewport Three.js Canvas */}
      <div
        ref={mountRef}
        className={`absolute inset-0 h-full w-full ${
          hud?.activeSpell ? 'cursor-crosshair' : 'cursor-default'
        }`}
      />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 p-6">
          <div className="max-w-md rounded-xl border border-red-400/30 bg-slate-900 p-6 text-center">
            <h2 className="font-display text-lg font-bold text-red-300">
              Unable to Launch Shamans Rift
            </h2>
            <p className="mt-2 text-sm text-slate-300">{webglError}</p>
            <button
              type="button"
              onClick={onExit}
              className="mt-4 rounded-lg border border-white/15 bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 cursor-pointer"
            >
              Return to Village Lobby
            </button>
          </div>
        </div>
      )}

      {hud && (
        <>
          {/* TOP BAR */}
          <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3">
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-slate-950/75 px-3 py-2 backdrop-blur-md shadow-lg">
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-slate-900/90 px-2.5 py-1 text-xs font-semibold text-slate-200 transition-colors hover:border-sky-400/60 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Lobby</span>
              </button>

              <div className="h-4 w-px bg-white/10" />

              <div>
                <div className="font-display text-xs font-bold tracking-wider text-sky-300 uppercase">
                  Hut 8 · Shamans Rift
                </div>
                <div className="text-[10.5px] text-slate-400">
                  3-Lane God-Power MOBA
                </div>
              </div>

              <div className="h-4 w-px bg-white/10" />

              {/* Authentic Shaman Sprite Picker */}
              <div className="flex items-center gap-1.5" title="Switch Shaman Sprite">
                <span className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                  Shaman
                </span>
                {RIFT_SHAMAN_OPTIONS.map((opt) => {
                  const active = hud.shamanVariant === opt.variant;
                  return (
                    <button
                      key={opt.variant}
                      type="button"
                      onClick={() => handleShamanSelect(opt.variant)}
                      title={opt.name}
                      className={`h-4 w-4 rounded-sm border transition-transform cursor-pointer ${
                        active
                          ? 'scale-110 border-white shadow-[0_0_8px_rgba(255,255,255,0.65)]'
                          : 'border-white/25 opacity-75 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: opt.swatchCss }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Center Score & Sea Level */}
            <div className="pointer-events-auto flex items-center gap-4 rounded-lg border border-white/10 bg-slate-950/75 px-4 py-2 backdrop-blur-md shadow-lg">
              <div className="text-right">
                <div className="text-[10px] font-semibold tracking-wider text-sky-400 uppercase">
                  Blue Tribe
                </div>
                <div className="font-mono-data tabular-nums text-xs font-bold text-slate-100">
                  {hud.blueTowersLeft} Towers · {hud.player.kills} K
                </div>
              </div>

              <div className="flex flex-col items-center border-x border-white/10 px-4">
                <span className="font-mono-data tabular-nums text-sm font-bold tracking-wider text-white">
                  {formatClock(hud.elapsedSec)}
                </span>
                <span
                  className={`flex items-center gap-1 font-mono-data tabular-nums text-[10px] font-semibold ${
                    hud.seaLevelDelta > 0.05 ? 'text-teal-300' : 'text-slate-400'
                  }`}
                >
                  <Waves className="h-3 w-3" />
                  Sea +{hud.seaLevelDelta.toFixed(1)}m
                </span>
              </div>

              <div className="text-left">
                <div className="text-[10px] font-semibold tracking-wider text-rose-400 uppercase">
                  Red Tribe
                </div>
                <div className="font-mono-data tabular-nums text-xs font-bold text-slate-100">
                  {hud.redTowersLeft} Towers · {hud.enemyShaman.kills} K
                </div>
              </div>
            </div>

            {/* Top-Right Controls */}
            <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-white/10 bg-slate-950/75 p-1.5 backdrop-blur-md shadow-lg">
              <button
                type="button"
                onClick={() => engineRef.current?.centerCameraOnPlayer()}
                title="Center Camera on Shaman (Space)"
                className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-slate-900/85 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-sky-400/60 hover:text-sky-200 cursor-pointer"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>Center</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.resetMatch()}
                title="Reset Terrain & Restart Match"
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/35 bg-amber-950/55 px-2.5 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-300 hover:bg-amber-900/70 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Map</span>
              </button>
            </div>
          </header>

          {/* TRANSIENT EVENT BANNER */}
          {hud.banner && (
            <div className="pointer-events-none absolute inset-x-0 top-[68px] flex justify-center px-4">
              <div
                className={`rounded-lg border px-4 py-1.5 text-xs font-bold tracking-wide shadow-lg backdrop-blur-md ${
                  hud.banner.tone === 'gold'
                    ? 'border-amber-400/50 bg-amber-950/85 text-amber-100'
                    : hud.banner.tone === 'blue'
                      ? 'border-sky-400/50 bg-sky-950/85 text-sky-100'
                      : hud.banner.tone === 'red'
                        ? 'border-rose-400/50 bg-rose-950/85 text-rose-100'
                        : 'border-white/15 bg-slate-950/80 text-slate-100'
                }`}
              >
                {hud.banner.text}
              </div>
            </div>
          )}

          {/* RIGHT SIDE: OBJECTIVE TIMERS */}
          <aside className="pointer-events-auto absolute right-3 top-20 w-[236px] rounded-lg border border-white/10 bg-slate-950/75 p-2.5 backdrop-blur-md shadow-xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
              <span className="font-display text-[11px] font-bold tracking-wider text-slate-200 uppercase">
                Objectives & Waves
              </span>
              <span className="font-mono-data tabular-nums text-[10.5px] font-semibold text-sky-300">
                Wave {hud.waveNumber + 1} in {Math.ceil(hud.nextWaveSec)}s
              </span>
            </div>

            <div className="mt-2 space-y-1.5 text-[11px]">
              <button
                type="button"
                onClick={() =>
                  engineRef.current?.panCameraTo(
                    hud.objectives.stoneHead.x,
                    hud.objectives.stoneHead.z,
                  )
                }
                className="flex w-full items-center justify-between rounded-md border border-white/5 bg-white/[0.03] px-2 py-1.5 text-left transition-colors hover:border-amber-400/40 hover:bg-white/[0.07] cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-amber-200">Worship Stone Head</div>
                  <div className="text-[10px] text-slate-400">Tectonic Shockwave</div>
                </div>
                <span className="font-mono-data tabular-nums text-xs font-bold text-amber-300">
                  {hud.objectives.stoneHead.cooldownSec > 0
                    ? `${hud.objectives.stoneHead.cooldownSec}s`
                    : `${hud.objectives.stoneHead.charge}%`}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  engineRef.current?.panCameraTo(
                    hud.objectives.vault.x,
                    hud.objectives.vault.z,
                  )
                }
                className="flex w-full items-center justify-between rounded-md border border-white/5 bg-white/[0.03] px-2 py-1.5 text-left transition-colors hover:border-rose-400/40 hover:bg-white/[0.07] cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-rose-200">Vault of Knowledge</div>
                  <div className="text-[10px] text-slate-400">Volcano / Quake Relic</div>
                </div>
                <span className="font-mono-data tabular-nums text-xs font-bold text-rose-300">
                  {hud.objectives.vault.alive
                    ? `${hud.objectives.vault.hp} HP`
                    : `${Math.ceil(hud.objectives.vault.respawnSec)}s`}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  engineRef.current?.panCameraTo(
                    hud.objectives.swampAltar.x,
                    hud.objectives.swampAltar.z,
                  )
                }
                className="flex w-full items-center justify-between rounded-md border border-white/5 bg-white/[0.03] px-2 py-1.5 text-left transition-colors hover:border-teal-400/40 hover:bg-white/[0.07] cursor-pointer"
              >
                <div>
                  <div className="font-semibold text-teal-200">The Swamp Altar</div>
                  <div className="text-[10px] text-slate-400">Elder Dragon · Tidal Surge + Fire Waves</div>
                </div>
                <span className="font-mono-data tabular-nums text-xs font-bold text-teal-300">
                  {hud.objectives.swampAltar.alive
                    ? `${hud.objectives.swampAltar.hp} HP`
                    : `${Math.ceil(hud.objectives.swampAltar.respawnSec)}s`}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    engineRef.current?.panCameraTo(
                      hud.objectives.windTotem.x,
                      hud.objectives.windTotem.z,
                    )
                  }
                  className="rounded-md border border-white/5 bg-white/[0.03] px-2 py-1 text-left transition-colors hover:border-cyan-400/40 cursor-pointer"
                >
                  <div className="flex items-center gap-1 font-semibold text-cyan-300">
                    <Wind className="h-3 w-3" />
                    <span>Wind</span>
                  </div>
                  <div className="font-mono-data tabular-nums text-[10px] text-slate-400">
                    {hud.objectives.windTotem.respawnSec > 0
                      ? `${hud.objectives.windTotem.respawnSec}s`
                      : hud.objectives.windTotem.captureProgress > 0
                        ? `${hud.objectives.windTotem.captureProgress}%`
                        : 'Ready'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    engineRef.current?.panCameraTo(
                      hud.objectives.earthShrine.x,
                      hud.objectives.earthShrine.z,
                    )
                  }
                  className="rounded-md border border-white/5 bg-white/[0.03] px-2 py-1 text-left transition-colors hover:border-emerald-400/40 cursor-pointer"
                >
                  <div className="flex items-center gap-1 font-semibold text-emerald-300">
                    <Mountain className="h-3 w-3" />
                    <span>Earth</span>
                  </div>
                  <div className="font-mono-data tabular-nums text-[10px] text-slate-400">
                    {hud.objectives.earthShrine.respawnSec > 0
                      ? `${hud.objectives.earthShrine.respawnSec}s`
                      : hud.objectives.earthShrine.captureProgress > 0
                        ? `${hud.objectives.earthShrine.captureProgress}%`
                        : 'Ready'}
                  </div>
                </button>
              </div>

              <div className="flex items-center justify-between border-t border-white/10 pt-1.5 text-[10.5px] text-slate-400">
                <span>Wildmen Camps</span>
                <span className="font-mono-data tabular-nums font-semibold text-slate-200">
                  {hud.objectives.wildmenAliveCamps}/{hud.objectives.wildmenTotalCamps} Active
                </span>
              </div>

              <div className="space-y-1 border-t border-white/10 pt-1.5 text-[10px]">
                <div className="flex justify-between">
                  <span className="text-sky-300">Blue General Spawn</span>
                  <span className="font-mono-data tabular-nums text-slate-200">
                    {hud.blueNexusHp}/{hud.blueNexusMaxHp}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-rose-300">Red General Spawn</span>
                  <span className="font-mono-data tabular-nums text-slate-200">
                    {hud.redNexusHp}/{hud.redNexusMaxHp}
                  </span>
                </div>
              </div>
            </div>
          </aside>

          {/* BOTTOM-LEFT: TACTICAL MINIMAP */}
          <div className="pointer-events-auto absolute bottom-3 left-3 rounded-lg border border-white/10 bg-slate-950/80 p-1.5 backdrop-blur-md shadow-xl">
            <canvas
              ref={minimapCanvasRef}
              width={156}
              height={156}
              onClick={handleMinimapClick}
              title="Click minimap to pan camera"
              className="block rounded border border-white/10 cursor-pointer"
            />
            <div className="mt-1 flex items-center justify-between px-0.5 text-[9.5px] text-slate-400">
              <span>Top · Mid · Bot</span>
              <span className="font-mono-data tabular-nums text-slate-300">
                CS {hud.player.cs} · Lv {hud.player.level}
              </span>
            </div>
          </div>

          {/* BOTTOM-CENTER: SHAMAN VITALS & SPELL BAR */}
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center gap-2 px-4">
            {(hud.player.windBuffSec > 0 ||
              hud.player.earthBuffSec > 0 ||
              hud.player.tidalWavesLeft > 0 ||
              !hud.player.alive) && (
              <div className="pointer-events-auto flex items-center gap-2 rounded-md border border-white/10 bg-slate-950/80 px-3 py-1 text-[11px] font-semibold backdrop-blur-md">
                {!hud.player.alive && (
                  <span className="text-rose-300">
                    Reincarnating in {hud.player.respawnSec}s...
                  </span>
                )}
                {hud.player.windBuffSec > 0 && (
                  <span className="flex items-center gap-1 text-cyan-300">
                    <Wind className="h-3.5 w-3.5" />
                    Wind Speed {hud.player.windBuffSec}s
                  </span>
                )}
                {hud.player.earthBuffSec > 0 && (
                  <span className="flex items-center gap-1 text-emerald-300">
                    <Mountain className="h-3.5 w-3.5" />
                    Earthwalker {hud.player.earthBuffSec}s
                  </span>
                )}
                {hud.player.tidalWavesLeft > 0 && (
                  <span className="flex items-center gap-1 text-amber-300">
                    <Flame className="h-3.5 w-3.5" />
                    Firewarrior Waves ×{hud.player.tidalWavesLeft}
                  </span>
                )}
              </div>
            )}

            <div className="pointer-events-auto w-full max-w-[600px] rounded-lg border border-white/12 bg-slate-950/82 p-2.5 backdrop-blur-md shadow-2xl">
              <div className="mb-2 grid grid-cols-12 items-center gap-2">
                <div className="col-span-5">
                  <div className="mb-0.5 flex justify-between text-[10.5px] font-semibold">
                    <span className="text-emerald-300">Health</span>
                    <span className="font-mono-data tabular-nums text-slate-200">
                      {hud.player.hp} / {hud.player.maxHp}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-sm bg-slate-800">
                    <div
                      className="h-full bg-emerald-500 transition-[width] duration-150"
                      style={{
                        width: `${Math.max(0, Math.min(100, (hud.player.hp / hud.player.maxHp) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="col-span-5">
                  <div className="mb-0.5 flex justify-between text-[10.5px] font-semibold">
                    <span className="text-sky-300">Mana</span>
                    <span className="font-mono-data tabular-nums text-slate-200">
                      {hud.player.mana} / {hud.player.maxMana}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-sm bg-slate-800">
                    <div
                      className="h-full bg-sky-500 transition-[width] duration-150"
                      style={{
                        width: `${Math.max(0, Math.min(100, (hud.player.mana / hud.player.maxMana) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                <div
                  className="col-span-2 text-right"
                  title="High Ground Advantage: higher elevation increases attack range"
                >
                  <div className="font-mono-data tabular-nums text-[10px] font-bold text-amber-300">
                    Elev {hud.player.elevation >= 0 ? `+${hud.player.elevation}` : hud.player.elevation}
                  </div>
                  <div className="font-mono-data tabular-nums text-[10px] text-slate-400">
                    Rng {hud.player.attackRange}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {hud.spells.map((sp) => {
                  const isSelected = hud.activeSpell === sp.id;
                  const onCd = sp.cooldownSec > 0.05;
                  const isRelicLocked = sp.id === 'cataclysm' && !sp.relicType;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      disabled={isRelicLocked}
                      onClick={(e) => handleSpellClick(sp.id, e)}
                      title={`${sp.name} — ${sp.shortDesc}`}
                      className={`relative flex flex-col justify-between overflow-hidden rounded-md border px-2 py-1.5 text-left transition-all cursor-pointer disabled:cursor-not-allowed ${
                        isSelected
                          ? 'border-sky-300 bg-sky-950/90 shadow-[0_0_14px_rgba(56,189,248,0.45)]'
                          : isRelicLocked
                            ? 'border-white/5 bg-slate-900/50 opacity-45'
                            : sp.available
                              ? 'border-white/15 bg-slate-900/90 hover:border-amber-300/70 hover:bg-slate-800/90'
                              : 'border-white/10 bg-slate-900/70 opacity-70'
                      }`}
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span className="font-mono-data tabular-nums text-[10px] font-semibold text-sky-300">
                          {sp.id === 'cataclysm'
                            ? sp.relicType
                              ? '1x'
                              : 'Vault'
                            : `${sp.manaCost} MP`}
                        </span>
                      </div>

                      <div className="mt-1 truncate text-[11px] font-bold text-slate-100">
                        {sp.name}
                      </div>

                      {onCd && (
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 font-mono-data tabular-nums text-sm font-bold text-amber-300">
                          {sp.cooldownSec.toFixed(1)}s
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* BOTTOM-RIGHT: COMPACT CONTROLS HINT */}
          <div className="pointer-events-none absolute bottom-3 right-3 hidden xl:block rounded-lg border border-white/10 bg-slate-950/72 px-3 py-2 text-[10.5px] leading-relaxed text-slate-300 backdrop-blur-md">
            <div>
              <span className="font-semibold text-white">LMB / RMB</span> Move · Cast Spell
            </div>
            <div>
              <span className="font-semibold text-white">MMB Drag / Q-E</span> Orbit ·{' '}
              <span className="font-semibold text-white">Scroll</span> Zoom
            </div>
            <div>
              <span className="font-semibold text-white">WASD / Edge</span> Pan ·{' '}
              <span className="font-semibold text-white">Space</span> Center ·{' '}
              <span className="font-semibold text-white">Click</span> Spells
            </div>
          </div>

          {/* VICTORY / DEFEAT OVERLAY */}
          {hud.matchResult !== 'playing' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
              <div className="w-full max-w-md rounded-xl border border-white/15 bg-slate-900/95 p-6 text-center shadow-2xl">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-lg border border-white/15 bg-slate-800">
                  {hud.matchResult === 'victory' ? (
                    <Sparkles className="h-6 w-6 text-sky-300" />
                  ) : (
                    <Shield className="h-6 w-6 text-rose-400" />
                  )}
                </div>
                <h2
                  className={`font-display text-2xl font-bold tracking-wider uppercase ${
                    hud.matchResult === 'victory' ? 'text-sky-300' : 'text-rose-400'
                  }`}
                >
                  {hud.matchResult === 'victory' ? 'Victory on the Rift' : 'Defeat'}
                </h2>
                <p className="mt-1.5 text-xs text-slate-300">
                  {hud.matchResult === 'victory'
                    ? 'You shattered the Red General Spawn Reincarnation Site!'
                    : 'Your General Spawn Reincarnation Site fell to the Red Tribe.'}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-white/10 bg-slate-950/60 p-3 font-mono-data tabular-nums text-xs">
                  <div>
                    <div className="text-[10px] text-slate-400">Time</div>
                    <div className="font-bold text-white">{formatClock(hud.elapsedSec)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">K / D / CS</div>
                    <div className="font-bold text-white">
                      {hud.player.kills}/{hud.player.deaths}/{hud.player.cs}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Tidal Surges</div>
                    <div className="font-bold text-teal-300">
                      {hud.objectives.swampAltar.surgeCount}
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.resetMatch()}
                    className="rounded-lg border border-sky-400/50 bg-sky-600/80 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-sky-500 cursor-pointer"
                  >
                    Play Again
                  </button>
                  <button
                    type="button"
                    onClick={onExit}
                    className="rounded-lg border border-white/15 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
                  >
                    Return to Lobby
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
