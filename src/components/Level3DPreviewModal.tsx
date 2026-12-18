import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Footprints,
  Grid3x3,
  Orbit,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  BuildingTeam,
  createGeneralSpawnPointMesh,
  createLobbyHutVisualFactory,
  HutAnimatedParts,
} from '../game/huts';
import {
  FIRST_LEVEL_CHANGED_EVENT,
  getFirstLevelFilename,
  getFirstLevelHeightmap,
  getFirstLevelRevision,
  LEVEL1_CENTER_X,
  LEVEL1_CENTER_Z,
  LEVEL1_TEAM_SPAWNS,
  LevelHeightmap,
  WORLD_HALF,
  WORLD_MIN_Z,
  WORLD_SPAN_X,
  WORLD_SPAN_Z,
} from '../game/levelData';
import { RoundWorldEngine } from '../sphere/engine/RoundWorldEngine';
import type {
  BastionLevelData,
  BastionLevelEntities,
  BrushConfig,
  CameraMode,
  HoverTelemetry,
  ImportedHeightmapSource,
  ImportTuning,
  PlanetGenConfig,
  PlanetStats,
} from '../sphere/engine/types';
import { TribeColorId } from '../services/lobbyService';

interface Level3DPreviewModalProps {
  mapName: string;
  slotColors: TribeColorId[];
  slotEnabled: boolean[];
  slotOccupied: boolean[];
  customLevel?: LevelHeightmap | null;
  onClose: () => void;
}

type CameraPresetId =
  | 'overview'
  | 'citadel'
  | 'nw'
  | 'ne'
  | 'se'
  | 'sw'
  | 't5'
  | 't6'
  | 't7'
  | 't8';

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  worldX?: number;
  worldZ?: number;
  distScale?: number;
  tilt?: number;
  seatIndex?: number;
}

const CAP_ANGLE = Math.PI * 0.36;
const PROJECTION_ASPECT_Z = WORLD_SPAN_Z / WORLD_SPAN_X;
const UP = new THREE.Vector3(0, 1, 0);

const GEN_CONFIG: PlanetGenConfig = {
  size: 'medium',
  preset: 'archipelago',
  seed: 4217,
  landCoverage: 0.52,
  terracing: 0.65,
  rockDensity: 0.38,
  treeDensity: 0.34,
};

const BRUSH_CONFIG: BrushConfig = {
  tool: 'orbit',
  size: 14,
  power: 0.65,
  planeElevation: 240,
};

const IMPORT_TUNING: ImportTuning = {
  reliefHeight: 1.0,
  seaLevelOffset: 0,
  smoothPasses: 0,
  autoProps: true,
};

const EMPTY_BASTION_ENTITIES: BastionLevelEntities = {
  spawns: [],
  generals: [],
  trees: [],
  wildmen: [],
  huts: [],
  knights: [],
};

const COLOR_HEX_CSS: Record<TribeColorId, string> = {
  blue: '#3b82f6',
  red: '#ef4444',
  yellow: '#facc15',
  green: '#22c55e',
  solar: '#ff9d2e',
  jade: '#1de6b8',
  dread: '#e84a90',
  glacier: '#5ce1ff',
};

const COLOR_HEX_NUM: Record<TribeColorId, number> = {
  blue: 0x3b82f6,
  red: 0xef4444,
  yellow: 0xfacc15,
  green: 0x22c55e,
  solar: 0xff9d2e,
  jade: 0x1de6b8,
  dread: 0xe84a90,
  glacier: 0x5ce1ff,
};

const COLOR_TO_BUILDING_TEAM: Record<TribeColorId, BuildingTeam> = {
  blue: 1,
  red: 2,
  yellow: 3,
  green: 4,
  solar: 5,
  jade: 6,
  dread: 7,
  glacier: 8,
};

const COLOR_TO_SPAWN_TEAM: Record<
  TribeColorId,
  'team1' | 'team2' | 'team3' | 'team4' | 'team5' | 'team6' | 'team7' | 'team8'
> = {
  blue: 'team1',
  red: 'team2',
  yellow: 'team3',
  green: 'team4',
  solar: 'team5',
  jade: 'team6',
  dread: 'team7',
  glacier: 'team8',
};

interface ResolvedBaseCoord {
  key: 'team1' | 'team2' | 'team3' | 'team4' | 'team5' | 'team6' | 'team7' | 'team8';
  presetId: CameraPresetId;
  label: string;
  x: number;
  z: number;
  inwardX: number;
  inwardZ: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function flatWorldToSphereDir(
  x: number,
  z: number,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  const u01 = clamp01((x + WORLD_HALF) / WORLD_SPAN_X);
  const v01 = clamp01((z - WORLD_MIN_Z) / WORLD_SPAN_Z);
  const mx = (u01 - 0.5) * 2;
  const mz = (v01 - 0.5) * 2 * PROJECTION_ASPECT_Z;
  const tanScale = Math.tan(CAP_ANGLE);
  return out.set(mx * tanScale, 1, mz * tanScale).normalize();
}

function orientObjectOnSphere(
  obj: THREE.Object3D,
  dir: THREE.Vector3,
  lookDir?: THREE.Vector3,
): void {
  const qUp = new THREE.Quaternion().setFromUnitVectors(UP, dir);
  if (lookDir) {
    const tangent = lookDir
      .clone()
      .addScaledVector(dir, -lookDir.dot(dir));
    if (tangent.lengthSq() > 1e-6) {
      tangent.normalize();
      const localFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(qUp);
      const localRight = new THREE.Vector3(1, 0, 0).applyQuaternion(qUp);
      const yaw = Math.atan2(tangent.dot(localRight), tangent.dot(localFwd));
      const qYaw = new THREE.Quaternion().setFromAxisAngle(UP, yaw);
      qUp.multiply(qYaw);
    }
  }
  obj.quaternion.copy(qUp);
}

function buildSpherePreviewSource(
  level: LevelHeightmap,
  fallbackName: string,
): ImportedHeightmapSource {
  const filename = level.filename || fallbackName || 'Custom Level';
  const lower = filename.toLowerCase();
  const mapStyle = lower.includes('pressured')
    ? ('pressured-point' as const)
    : lower.includes('twin')
      ? ('twin-spines' as const)
      : lower.includes('crossroad')
        ? ('crossroads' as const)
        : lower.includes('atoll')
          ? ('atoll-rings' as const)
          : lower.includes('tactical') || lower.includes('minimap')
            ? ('tactical-minimap' as const)
            : ('generic' as const);

  const customTrees =
    level.entities?.trees && level.entities.trees.length > 0
      ? level.entities.trees.map((t) => ({
          x: t.x,
          z: t.z,
          sizeTier: t.sizeTier,
          rotY: t.rotY,
        }))
      : [];

  const bastionLevel: BastionLevelData = {
    filename,
    mapStyle,
    width: 256,
    height: 256,
    seaLevelWord: level.seaLevelWord,
    heightScale: level.heightScale,
    rawWords: level.words,
    entities: {
      ...EMPTY_BASTION_ENTITIES,
      trees: customTrees,
    },
    entityWorldScale: WORLD_SPAN_X,
    entityZOffset: -(WORLD_MIN_Z + WORLD_SPAN_Z * 0.5),
  };

  return {
    kind: 'bastion-level',
    fileName: filename,
    width: 256,
    height: 256,
    bastionLevel,
  };
}

function getCompassLabel(x: number, z: number): string {
  const ns = z <= LEVEL1_CENTER_Z ? 'N' : 'S';
  const ew = x <= LEVEL1_CENTER_X ? 'W' : 'E';
  return `${ns}${ew} Base`;
}

function resolveBaseCoords(level: LevelHeightmap): ResolvedBaseCoord[] {
  const e = level.entities;
  const specs: Array<{
    key: ResolvedBaseCoord['key'];
    presetId: CameraPresetId;
    pt: { x: number; z: number };
    fallbackInwardX: number;
    fallbackInwardZ: number;
    customLabel?: string;
  }> = [
    {
      key: 'team1',
      presetId: 'nw',
      pt: e?.team1Spawn ?? LEVEL1_TEAM_SPAWNS.team1,
      fallbackInwardX: 1,
      fallbackInwardZ: 1,
    },
    {
      key: 'team2',
      presetId: 'sw',
      pt: e?.team2Spawn ?? LEVEL1_TEAM_SPAWNS.team2,
      fallbackInwardX: 1,
      fallbackInwardZ: -1,
    },
    {
      key: 'team3',
      presetId: 'ne',
      pt: e?.team3Spawn ?? LEVEL1_TEAM_SPAWNS.team3,
      fallbackInwardX: -1,
      fallbackInwardZ: 1,
    },
    {
      key: 'team4',
      presetId: 'se',
      pt: e?.team4Spawn ?? LEVEL1_TEAM_SPAWNS.team4,
      fallbackInwardX: -1,
      fallbackInwardZ: -1,
    },
  ];

  if (e?.team5Spawn) {
    specs.push({
      key: 'team5',
      presetId: 't5',
      pt: e.team5Spawn,
      fallbackInwardX: 0,
      fallbackInwardZ: 1,
      customLabel: 'T5 Solar',
    });
  }
  if (e?.team6Spawn) {
    specs.push({
      key: 'team6',
      presetId: 't6',
      pt: e.team6Spawn,
      fallbackInwardX: -1,
      fallbackInwardZ: 0,
      customLabel: 'T6 Jade',
    });
  }
  if (e?.team7Spawn) {
    specs.push({
      key: 'team7',
      presetId: 't7',
      pt: e.team7Spawn,
      fallbackInwardX: 0,
      fallbackInwardZ: -1,
      customLabel: 'T7 Iron',
    });
  }
  if (e?.team8Spawn) {
    specs.push({
      key: 'team8',
      presetId: 't8',
      pt: e.team8Spawn,
      fallbackInwardX: 1,
      fallbackInwardZ: 0,
      customLabel: 'T8 Jotunn',
    });
  }

  return specs.map((s) => {
    const dx = LEVEL1_CENTER_X - s.pt.x;
    const dz = LEVEL1_CENTER_Z - s.pt.z;
    const len = Math.hypot(dx, dz);
    return {
      key: s.key,
      presetId: s.presetId,
      label: s.customLabel ?? getCompassLabel(s.pt.x, s.pt.z),
      x: s.pt.x,
      z: s.pt.z,
      inwardX: len > 4 ? dx / len : s.fallbackInwardX,
      inwardZ: len > 4 ? dz / len : s.fallbackInwardZ,
    };
  });
}

function buildCameraPresets(
  bases: ReadonlyArray<ResolvedBaseCoord>,
): CameraPreset[] {
  const basePresets: CameraPreset[] = bases.map((b, idx) => ({
    id: b.presetId,
    label: b.label,
    seatIndex: idx,
    worldX: b.x,
    worldZ: b.z,
    distScale: 0.54,
    tilt: 0.62,
  }));

  return [
    {
      id: 'overview',
      label: 'Globe View',
    },
    {
      id: 'citadel',
      label: 'Citadel',
      worldX: LEVEL1_CENTER_X,
      worldZ: LEVEL1_CENTER_Z,
      distScale: 0.64,
      tilt: 0.56,
    },
    ...basePresets,
  ];
}

export function Level3DPreviewModal({
  mapName,
  slotColors,
  slotEnabled,
  slotOccupied,
  customLevel = null,
  onClose,
}: Level3DPreviewModalProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RoundWorldEngine | null>(null);

  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('orbit');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [planetStats, setPlanetStats] = useState<PlanetStats | null>(null);
  const [hoverInfo, setHoverInfo] = useState<HoverTelemetry | null>(null);
  const [baseCount, setBaseCount] = useState(4);
  const [firstLevelRev, setFirstLevelRev] = useState(() =>
    getFirstLevelRevision(),
  );
  const [customLevelName, setCustomLevelName] = useState<string | null>(() =>
    getFirstLevelFilename(),
  );

  useEffect(() => {
    const syncFirstLevel = () => {
      setFirstLevelRev(getFirstLevelRevision());
      setCustomLevelName(getFirstLevelFilename());
    };
    window.addEventListener(FIRST_LEVEL_CHANGED_EVENT, syncFirstLevel);
    return () =>
      window.removeEventListener(FIRST_LEVEL_CHANGED_EVENT, syncFirstLevel);
  }, []);

  const cameraPresets = useMemo(() => {
    const level = customLevel ?? getFirstLevelHeightmap();
    return buildCameraPresets(resolveBaseCoords(level));
  }, [firstLevelRev, customLevel]);

  const autoOrbitRef = useRef(true);
  const showGridRef = useRef(false);

  const slotColorsKey = slotColors.join(',');
  const slotEnabledKey = slotEnabled.map((v) => (v ? '1' : '0')).join('');

  const handleSelectPreset = useCallback((preset: CameraPreset) => {
    const engine = engineRef.current;
    setActivePreset(preset.id);
    if (!engine) return;

    if (preset.id === 'overview') {
      setAutoOrbit(true);
      autoOrbitRef.current = true;
      engine.resetCameraView();
      return;
    }

    setAutoOrbit(false);
    autoOrbitRef.current = false;
    if (typeof preset.worldX === 'number' && typeof preset.worldZ === 'number') {
      const dir = flatWorldToSphereDir(preset.worldX, preset.worldZ);
      engine.focusCameraOnDir(dir, preset.distScale ?? 0.56, preset.tilt ?? 0.6);
    }
  }, []);

  const handleResetView = useCallback(() => {
    setActivePreset('overview');
    setAutoOrbit(true);
    autoOrbitRef.current = true;
    engineRef.current?.resetCameraView();
  }, []);

  const handleToggleAutoOrbit = useCallback(() => {
    setAutoOrbit((prev) => {
      const next = !prev;
      autoOrbitRef.current = next;
      return next;
    });
  }, []);

  const handleToggleGrid = useCallback(() => {
    setShowGrid((prev) => {
      const next = !prev;
      showGridRef.current = next;
      engineRef.current?.setGridOverlayVisible(next);
      return next;
    });
  }, []);

  const handleToggleFirstPerson = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const nextMode: CameraMode =
      engine.getCameraMode() === 'first-person' ? 'orbit' : 'first-person';
    if (nextMode === 'first-person') {
      setAutoOrbit(false);
      autoOrbitRef.current = false;
    }
    engine.setCameraMode(nextMode);
  }, []);

  // Keyboard shortcuts: Escape closes modal, H toggles bottom control dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (engineRef.current?.getCameraMode() === 'first-person') {
          e.preventDefault();
          engineRef.current.setCameraMode('orbit');
          return;
        }
        e.preventDefault();
        onClose();
      } else if (
        (e.key === 'h' || e.key === 'H') &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const levelMap = customLevel ?? getFirstLevelHeightmap();
    const engine = new RoundWorldEngine(container, GEN_CONFIG, BRUSH_CONFIG, {
      onStatsChange: (stats) => setPlanetStats(stats),
      onHoverChange: (hover) => setHoverInfo(hover),
      onContextLost: (lost) => setContextLost(lost),
      onCameraModeChange: (mode) => setCameraMode(mode),
    });
    engineRef.current = engine;

    if (engine.getIsSoftwareGl()) {
      autoOrbitRef.current = false;
      setAutoOrbit(false);
    }

    engine.setBastionProjectionAspectZ(PROJECTION_ASPECT_Z);
    const source = buildSpherePreviewSource(levelMap, mapName);
    engine.applyImportedHeightmap(source, IMPORT_TUNING, true);
    engine.setGridOverlayVisible(showGridRef.current);

    // Pause auto-orbit when user grabs the globe
    const canvasEl = engine.getDomElement();
    const onPointerDown = () => {
      if (autoOrbitRef.current) {
        autoOrbitRef.current = false;
        setAutoOrbit(false);
      }
    };
    canvasEl.addEventListener('pointerdown', onPointerDown);

    // Build Tribal Bases (Stone Reincarnation Circles, Glowing Tribe Rings & Huts) on the curved TerraSphere globe
    const planetRoot = engine.getPlanetRoot();
    const basesGroup = new THREE.Group();
    basesGroup.name = 'TerraSpherePreviewTribalBases';
    const spawnSitesGroup = new THREE.Group();
    const hutsGroup = new THREE.Group();
    basesGroup.add(spawnSitesGroup);
    basesGroup.add(hutsGroup);
    planetRoot.add(basesGroup);

    const hutFactory = createLobbyHutVisualFactory(4);
    const animatedHuts: Array<{ animParts: HutAnimatedParts; phaseOffset: number }> =
      [];
    const extraDisposables: Array<{ dispose: () => void }> = [];

    const ringGeo = new THREE.RingGeometry(4.4, 5.2, 36);
    ringGeo.rotateX(-Math.PI / 2);
    extraDisposables.push(ringGeo);

    const parsedColors = slotColorsKey.split(',') as TribeColorId[];
    const parsedEnabled = slotEnabledKey.split('').map((c) => c === '1');
    const resolvedBases = resolveBaseCoords(levelMap);
    setBaseCount(resolvedBases.length);
    const customHuts = levelMap.entities?.huts ?? [];

    const hutOffsets: ReadonlyArray<{
      inwardDist: number;
      perpDist: number;
      stage: 1 | 2 | 3;
    }> = [
      { inwardDist: 10.2, perpDist: -5.8, stage: 3 },
      { inwardDist: 5.6, perpDist: 10.6, stage: 2 },
      { inwardDist: -10.8, perpDist: 4.8, stage: 1 },
    ];

    const centerDir = flatWorldToSphereDir(LEVEL1_CENTER_X, LEVEL1_CENTER_Z);

    resolvedBases.forEach((base, idx) => {
      const colorId: TribeColorId = parsedColors[idx] ?? 'blue';
      const buildingTeam = COLOR_TO_BUILDING_TEAM[colorId];
      const spawnTeam = COLOR_TO_SPAWN_TEAM[colorId];
      const enabled = parsedEnabled[idx] ?? true;

      const spawnDir = flatWorldToSphereDir(base.x, base.z);
      const spawnPos = engine.getSurfacePointAtDir(spawnDir, new THREE.Vector3(), 0.08);

      // 1. Stone Reincarnation Circle oriented flush with the curved sphere
      const { group: spawnSite } = createGeneralSpawnPointMesh(spawnTeam);
      spawnSite.position.copy(spawnPos);
      orientObjectOnSphere(spawnSite, spawnDir, centerDir);
      spawnSitesGroup.add(spawnSite);

      // 2. Glowing Tribe Territory Ring
      const ringMat = new THREE.MeshBasicMaterial({
        color: COLOR_HEX_NUM[colorId],
        transparent: true,
        opacity: enabled ? 0.62 : 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      extraDisposables.push(ringMat);
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.copy(
        engine.getSurfacePointAtDir(spawnDir, new THREE.Vector3(), 0.22),
      );
      orientObjectOnSphere(ringMesh, spawnDir);
      ringMesh.renderOrder = 3;
      basesGroup.add(ringMesh);

      if (customHuts.length === 0) {
        const invLen = Math.max(1e-4, Math.hypot(base.inwardX, base.inwardZ));
        const ix = base.inwardX / invLen;
        const iz = base.inwardZ / invLen;
        const px = -iz;
        const pz = ix;

        hutOffsets.forEach((off, hIdx) => {
          const hx = base.x + ix * off.inwardDist + px * off.perpDist;
          const hz = base.z + iz * off.inwardDist + pz * off.perpDist;
          const hutDir = flatWorldToSphereDir(hx, hz);
          const elev = engine.sampleElevationAtDir(hutDir);
          if (elev < 14) return;

          const { group: hutGroup, animParts } = hutFactory.createHutVisual(
            off.stage,
            buildingTeam,
          );
          hutGroup.position.copy(
            engine.getSurfacePointAtDir(hutDir, new THREE.Vector3(), 0.02),
          );
          orientObjectOnSphere(hutGroup, hutDir, spawnDir);
          hutsGroup.add(hutGroup);

          animatedHuts.push({
            animParts,
            phaseOffset: idx * 1.9 + hIdx * 1.15,
          });
        });
      }
    });

    // Explicit custom huts from loaded level file when present
    if (customHuts.length > 0) {
      customHuts.forEach((hut, hIdx) => {
        const hutDir = flatWorldToSphereDir(hut.x, hut.z);
        const elev = engine.sampleElevationAtDir(hutDir);
        if (elev < 6) return;

        let nearestIdx = 0;
        let bestDistSq = Infinity;
        for (let bIdx = 0; bIdx < resolvedBases.length; bIdx++) {
          const b = resolvedBases[bIdx];
          const dSq = (hut.x - b.x) ** 2 + (hut.z - b.z) ** 2;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            nearestIdx = bIdx;
          }
        }
        const nearestBase = resolvedBases[nearestIdx];
        const colorId: TribeColorId = parsedColors[nearestIdx] ?? 'blue';
        const buildingTeam = COLOR_TO_BUILDING_TEAM[colorId];
        const baseDir = flatWorldToSphereDir(nearestBase.x, nearestBase.z);

        const { group: hutGroup, animParts } = hutFactory.createHutVisual(
          hut.stage,
          buildingTeam,
        );
        hutGroup.position.copy(
          engine.getSurfacePointAtDir(hutDir, new THREE.Vector3(), 0.02),
        );
        orientObjectOnSphere(hutGroup, hutDir, baseDir);
        hutsGroup.add(hutGroup);

        animatedHuts.push({
          animParts,
          phaseOffset: hIdx * 1.15,
        });
      });
    }

    // Gentle TerraSphere orbital rotation + ambient hut smoke/flag animations
    const unregisterTick = engine.registerTickCallback((dt, elapsed) => {
      if (autoOrbitRef.current && engine.getCameraMode() === 'orbit') {
        engine.nudgeCameraTiltYaw(dt * 0.14, 0);
      }

      for (const h of animatedHuts) {
        const t = elapsed + h.phaseOffset;
        if (h.animParts.flagMesh) {
          h.animParts.flagMesh.rotation.y = Math.sin(t * 4.2) * 0.22;
        }
        if (h.animParts.fireFlameOuter) {
          const pulse = 0.88 + Math.sin(t * 9.5) * 0.14;
          h.animParts.fireFlameOuter.scale.set(1, pulse, 1);
        }
        if (h.animParts.fireFlameInner) {
          const pulse = 0.85 + Math.cos(t * 11.2) * 0.16;
          h.animParts.fireFlameInner.scale.set(1, pulse, 1);
        }
        if (h.animParts.smokePuffs.length > 0) {
          h.animParts.smokePuffs.forEach((puff, pIdx) => {
            const cycle = (t * 0.38 + pIdx / h.animParts.smokePuffs.length) % 1;
            const baseY = (puff.userData.baseY as number) ?? 3.6;
            puff.position.y = baseY + cycle * 2.4;
            puff.position.x = Math.sin(cycle * 4.2 + pIdx) * 0.32 * cycle;
            puff.position.z = Math.cos(cycle * 3.6 + pIdx) * 0.26 * cycle;
            const s = 0.55 + cycle * 0.95;
            puff.scale.setScalar(s);
          });
        }
      }
    });

    return () => {
      unregisterTick();
      canvasEl.removeEventListener('pointerdown', onPointerDown);

      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      const disposedTexs = new Set<THREE.Texture>();

      spawnSitesGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry && !disposedGeos.has(obj.geometry)) {
            disposedGeos.add(obj.geometry);
            obj.geometry.dispose();
          }
          const mats = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];
          for (const m of mats) {
            if (!m || disposedMats.has(m)) continue;
            disposedMats.add(m);
            if (
              'map' in m &&
              m.map instanceof THREE.Texture &&
              !disposedTexs.has(m.map)
            ) {
              disposedTexs.add(m.map);
              m.map.dispose();
            }
            m.dispose();
          }
        }
      });
      hutsGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry && !disposedGeos.has(obj.geometry)) {
            disposedGeos.add(obj.geometry);
            obj.geometry.dispose();
          }
        }
      });
      planetRoot.remove(basesGroup);
      for (const item of extraDisposables) item.dispose();
      hutFactory.dispose();
      engine.dispose();
      engineRef.current = null;
    };
  }, [mapName, slotColorsKey, slotEnabledKey, firstLevelRev, customLevel]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${mapName} TerraSphere 3D Level Preview`}
      className="fixed inset-0 z-[1000] flex h-[100dvh] w-screen flex-col bg-[#040814] text-slate-100"
    >
      {/* Dedicated isolated TerraSphere WebGL viewport */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full overflow-hidden"
      />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/92 px-6 text-center">
          <div className="max-w-sm rounded-xl border border-white/15 bg-slate-900/90 p-5 shadow-2xl">
            <h2 className="font-display text-base font-bold text-amber-300">
              3D Planet Viewport Paused
            </h2>
            <p className="mt-1.5 text-xs text-slate-300">
              WebGL context was interrupted. Close and click 3D again to reload{' '}
              {mapName}.
            </p>
          </div>
        </div>
      )}

      {/* Top-Left TerraSphere Studio Telemetry Header */}
      <div className="pointer-events-none absolute left-4 top-4 z-10 flex flex-col gap-1">
        <div className="pointer-events-auto inline-flex flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-xl border border-white/15 bg-slate-950/80 px-3.5 py-2 shadow-xl">
          <Compass
            className="h-4 w-4 shrink-0 text-sky-400"
            aria-hidden="true"
          />
          <span className="font-display text-sm font-bold tracking-wide text-slate-100 whitespace-nowrap">
            TerraSphere Preview
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="font-display text-sm font-bold text-amber-300 whitespace-nowrap">
            {customLevelName ? `${mapName} (${customLevelName})` : mapName}
          </span>
          <span className="font-mono-data tabular-nums text-[11px] text-slate-300 whitespace-nowrap">
            R {planetStats?.radius ?? 175}
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="font-mono-data tabular-nums text-[11px] text-slate-300 whitespace-nowrap">
            {planetStats?.trees ?? 0} pines
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="font-mono-data tabular-nums text-[11px] text-slate-300 whitespace-nowrap">
            {baseCount} bases
          </span>
        </div>

        <div className="inline-flex w-fit items-center gap-2 rounded-lg border border-white/10 bg-slate-950/70 px-3 py-1 font-mono-data tabular-nums text-[11px] text-slate-300">
          {hoverInfo?.active ? (
            <>
              <span className="text-sky-300">{hoverInfo.biome}</span>
              <span className="text-slate-600">·</span>
              <span>Elev {hoverInfo.elevation}</span>
              <span className="text-slate-600">·</span>
              <span>
                {hoverInfo.latDeg}° / {hoverInfo.lonDeg}°
              </span>
            </>
          ) : (
            <span className="text-slate-400">
              Drag to orbit planet · Right-drag to tilt · Scroll to zoom
            </span>
          )}
        </div>
      </div>

      {/* Top-Right Close Button */}
      <div className="absolute right-4 top-4 z-10">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close 3D level previewer"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-sky-400/35 bg-slate-950/85 px-3.5 text-xs font-semibold text-slate-100 shadow-lg transition-colors hover:border-amber-400/70 hover:bg-slate-900 hover:text-amber-200 cursor-pointer whitespace-nowrap"
        >
          <X className="h-4 w-4 text-amber-300" aria-hidden="true" />
          <span>Close</span>
          <span className="ml-0.5 font-mono-data text-[10px] text-slate-400">
            Esc
          </span>
        </button>
      </div>

      {/* Collapsible TerraSphere-Style Bottom Floating Dock */}
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-4 z-10 flex flex-col items-center px-3 transition-transform duration-200 ${
          dockCollapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
        }`}
      >
        <button
          type="button"
          onClick={() => setDockCollapsed((prev) => !prev)}
          aria-label={dockCollapsed ? 'Show camera controls' : 'Hide camera controls'}
          className="pointer-events-auto mb-1 inline-flex h-6 items-center gap-1 rounded-t-lg border border-b-0 border-white/15 bg-slate-950/88 px-3 text-[11px] font-medium text-slate-300 transition-colors hover:text-sky-300 cursor-pointer whitespace-nowrap"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hide</span>
            </>
          )}
        </button>

        <div className="pointer-events-auto flex max-w-[min(1020px,96vw)] flex-wrap items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/88 px-3 py-2 shadow-2xl">
          {/* Camera Presets */}
          <div className="flex flex-wrap items-center gap-1">
            {cameraPresets.map((preset) => {
              const isSelected = activePreset === preset.id;
              const seatIdx = preset.seatIndex;
              const swatchHex =
                seatIdx !== undefined
                  ? COLOR_HEX_CSS[slotColors[seatIdx] ?? 'blue']
                  : null;
              const occupied =
                seatIdx !== undefined ? Boolean(slotOccupied[seatIdx]) : false;

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'border-sky-400/75 bg-sky-500/20 text-sky-200'
                      : 'border-white/10 bg-slate-900/80 text-slate-300 hover:border-sky-400/45 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {swatchHex && (
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/50"
                      style={{ backgroundColor: swatchHex }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{preset.label}</span>
                  {occupied && (
                    <span className="font-mono-data tabular-nums text-[10px] text-amber-300">
                      P{(seatIdx ?? 0) + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div
            className="mx-1 hidden h-5 w-px bg-white/15 sm:block"
            aria-hidden="true"
          />

          {/* TerraSphere View Controls: Auto-Orbit, First Person, Grid, Reset View */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleAutoOrbit}
              aria-pressed={autoOrbit}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoOrbit
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-300'
                  : 'border-white/10 bg-slate-900/80 text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <Orbit className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Auto-Orbit</span>
            </button>

            <button
              type="button"
              onClick={handleToggleFirstPerson}
              aria-pressed={cameraMode === 'first-person'}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                cameraMode === 'first-person'
                  ? 'border-sky-400/75 bg-sky-500/20 text-sky-200'
                  : 'border-white/10 bg-slate-900/80 text-slate-300 hover:border-sky-400/45 hover:text-sky-200'
              }`}
            >
              <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
              <span>First Person</span>
            </button>

            <button
              type="button"
              onClick={handleToggleGrid}
              aria-pressed={showGrid}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showGrid
                  ? 'border-sky-400/75 bg-sky-500/20 text-sky-200'
                  : 'border-white/10 bg-slate-900/80 text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <Grid3x3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Grid</span>
            </button>

            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-slate-900/80 px-2.5 text-xs font-semibold text-slate-300 transition-colors hover:border-sky-400/45 hover:bg-slate-800 hover:text-sky-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset View</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
