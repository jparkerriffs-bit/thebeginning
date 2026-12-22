import * as THREE from 'three';
import {
  BLUE_BASE_POS,
  LANE_WAYPOINTS,
  OBJECTIVE_COORDS,
  RED_BASE_POS,
  RIFT_HALF_WORLD,
  ShamansRiftTerrain,
  TOWER_SITES,
} from './terrain';
import {
  CataclysmRelicType,
  RiftLane,
  RiftMinimapDot,
  RiftSpellHudItem,
  RiftSpellId,
  RiftTeam,
  SHAMAN_STYLES,
  ShamansRiftHudSnapshot,
  ShamanStyleId,
} from './types';

const WAVE_INTERVAL_SEC = 30;
const FIRST_WAVE_DELAY_SEC = 3.5;
const RANGE_BONUS_PER_ELEVATION = 2.4;
const DROWN_DEPTH_THRESHOLD = 1.5;

interface SpellConfig {
  id: RiftSpellId;
  hotkey: string;
  name: string;
  shortDesc: string;
  manaCost: number;
  cooldownSec: number;
  castRange: number;
  radius: number;
  ringColor: number;
}

const SPELL_CONFIGS: Record<RiftSpellId, SpellConfig> = {
  raise: {
    id: 'raise',
    hotkey: '1',
    name: 'Raise Land',
    shortDesc: 'Mound to stack waves & block flanks',
    manaCost: 22,
    cooldownSec: 4.5,
    castRange: 42,
    radius: 9.5,
    ringColor: 0xf59e0b,
  },
  sink: {
    id: 'sink',
    hotkey: '2',
    name: 'Sink / Moat',
    shortDesc: 'Carve deep water trench to reroute or drown',
    manaCost: 28,
    cooldownSec: 6.0,
    castRange: 42,
    radius: 8.6,
    ringColor: 0x06b6d4,
  },
  landbridge: {
    id: 'landbridge',
    hotkey: '3',
    name: 'Landbridge',
    shortDesc: 'Raise earthen strip across ocean water',
    manaCost: 30,
    cooldownSec: 8.0,
    castRange: 38,
    radius: 4.4,
    ringColor: 0x84cc16,
  },
  flatten: {
    id: 'flatten',
    hotkey: '4',
    name: 'Flatten / Erode',
    shortDesc: 'Lower tower mounds to slash attack range',
    manaCost: 22,
    cooldownSec: 5.0,
    castRange: 44,
    radius: 11.5,
    ringColor: 0xc084fc,
  },
  cataclysm: {
    id: 'cataclysm',
    hotkey: '5',
    name: 'Cataclysm Relic',
    shortDesc: 'Global Volcano or Earthquake from Vault',
    manaCost: 0,
    cooldownSec: 1.5,
    castRange: 999,
    radius: 17.0,
    ringColor: 0xf43f5e,
  },
};

interface HpBarHandle {
  group: THREE.Group;
  fillMesh: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  fillMat: THREE.MeshBasicMaterial;
  width: number;
  setRatio: (hpRatio: number, shieldRatio?: number) => void;
}

function createHpBar(width: number, height: number, fillHex: number): HpBarHandle {
  const group = new THREE.Group();
  const bgGeo = new THREE.PlaneGeometry(width + 0.22, height + 0.16);
  const bgMat = new THREE.MeshBasicMaterial({
    color: 0x090d14,
    transparent: true,
    opacity: 0.85,
    depthTest: false,
  });
  const bg = new THREE.Mesh(bgGeo, bgMat);
  bg.renderOrder = 20;
  group.add(bg);

  const fillGeo = new THREE.PlaneGeometry(width, height);
  const fillMat = new THREE.MeshBasicMaterial({
    color: fillHex,
    depthTest: false,
  });
  const fillMesh = new THREE.Mesh(fillGeo, fillMat);
  fillMesh.position.z = 0.01;
  fillMesh.renderOrder = 21;
  group.add(fillMesh);

  const shieldGeo = new THREE.PlaneGeometry(width, height * 0.52);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    depthTest: false,
  });
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.z = 0.02;
  shieldMesh.position.y = height * 0.3;
  shieldMesh.visible = false;
  shieldMesh.renderOrder = 22;
  group.add(shieldMesh);

  return {
    group,
    fillMesh,
    shieldMesh,
    fillMat,
    width,
    setRatio(hpRatio: number, shieldRatio = 0) {
      const clamped = Math.max(0.001, Math.min(1, hpRatio));
      fillMesh.scale.x = clamped;
      fillMesh.position.x = -width * 0.5 * (1 - clamped);
      if (shieldRatio > 0.01) {
        const sc = Math.max(0.01, Math.min(1, shieldRatio));
        shieldMesh.visible = true;
        shieldMesh.scale.x = sc;
        shieldMesh.position.x = -width * 0.5 * (1 - sc);
      } else {
        shieldMesh.visible = false;
      }
    },
  };
}

interface ShamanEntity {
  team: RiftTeam;
  x: number;
  z: number;
  y: number;
  rotY: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  level: number;
  xp: number;
  xpToNext: number;
  alive: boolean;
  respawnSec: number;
  kills: number;
  deaths: number;
  cs: number;
  baseMoveSpeed: number;
  baseAttackRange: number;
  attackDamage: number;
  attackCooldown: number;
  targetPos: { x: number; z: number } | null;
  windBuffSec: number;
  earthBuffSec: number;
  earthStepCooldown: number;
  tidalWavesLeft: number;
  relic: CataclysmRelicType | null;
  cooldowns: Record<RiftSpellId, number>;
  mesh: THREE.Group;
  cloakMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  orbMat: THREE.MeshStandardMaterial;
  windAura: THREE.Mesh;
  earthAura: THREE.Mesh;
  hpBar: HpBarHandle;
  aiThinkTimer: number;
}

interface MinionEntity {
  id: number;
  team: RiftTeam;
  lane: RiftLane;
  kind: 'brave' | 'firewarrior';
  x: number;
  z: number;
  y: number;
  rotY: number;
  hp: number;
  maxHp: number;
  shield: number;
  moveSpeed: number;
  baseRange: number;
  damage: number;
  attackCooldown: number;
  waypointIndex: number;
  mesh: THREE.Group;
  shieldRing: THREE.Mesh;
  hpBar: HpBarHandle;
}

interface TowerEntity {
  id: string;
  team: RiftTeam;
  lane: RiftLane;
  tier: 1 | 2;
  x: number;
  z: number;
  y: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  baseRange: number;
  damage: number;
  attackCooldown: number;
  mesh: THREE.Group;
  crystal: THREE.Mesh;
  rangeRing: THREE.Mesh;
  hpBar: HpBarHandle;
}

interface NexusEntity {
  team: RiftTeam;
  x: number;
  z: number;
  y: number;
  hp: number;
  maxHp: number;
  mesh: THREE.Group;
  coreCrystal: THREE.Mesh;
  hpBar: HpBarHandle;
}

interface WildmanUnit {
  id: number;
  campIndex: number;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  y: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  attackCooldown: number;
  mesh: THREE.Group;
  hpBar: HpBarHandle;
}

interface ManaCrystalDrop {
  id: number;
  x: number;
  z: number;
  y: number;
  life: number;
  mesh: THREE.Mesh;
}

interface ProjectileEntity {
  team: RiftTeam | 'neutral';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  damage: number;
  life: number;
  maxLife: number;
  sourceKind: 'shaman' | 'tower' | 'firewarrior' | 'guardian';
  mesh: THREE.Mesh;
}

interface ShockwaveEntity {
  team: RiftTeam;
  lane: RiftLane;
  waypointIndex: number;
  x: number;
  z: number;
  speed: number;
  pulseAccum: number;
  mesh: THREE.Group;
}

interface ParticleBurst {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  scaleRate: number;
}

export class ShamansRiftEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: ShamansRiftHudSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private terrain: ShamansRiftTerrain;

  private rafId: number | null = null;
  private disposed = false;
  private contextLost = false;
  private lastFrameMs = 0;
  private simTime = 0;
  private hudEmitAccum = 0;

  // Camera rig
  private camTarget = new THREE.Vector3(-42, 0, 42);
  private camTargetGoal = new THREE.Vector3(-42, 0, 42);
  private camYaw = Math.PI * 0.25;
  private camPitch = 0.88;
  private camDistance = 54;
  private keysPressed = new Set<string>();
  private isOrbitDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Raycasting & hover preview
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private hoverWorld = new THREE.Vector3(0, 0, 0);
  private hasHoverPoint = false;
  private spellPreviewRing: THREE.Mesh;
  private bridgePreviewMesh: THREE.Mesh;
  private moveMarkerRing: THREE.Mesh;
  private moveMarkerLife = 0;

  // Game state
  private matchResult: 'playing' | 'victory' | 'defeat' = 'playing';
  private activeSpell: RiftSpellId | null = null;
  private shamanStyle: ShamanStyleId = 'tidecaller';
  private nextWaveTimer = FIRST_WAVE_DELAY_SEC;
  private waveNumber = 0;
  private nextEntityId = 1;
  private bannerCounter = 0;
  private activeBanner: ShamansRiftHudSnapshot['banner'] = null;
  private bannerRemainingSec = 0;
  private lastSinkCastByBlueTime = -999;
  private lastSinkCastByRedTime = -999;
  private nextRelicChoice: CataclysmRelicType = 'volcano';

  // Entities
  private blueShaman!: ShamanEntity;
  private redShaman!: ShamanEntity;
  private towers: TowerEntity[] = [];
  private nexuses: Record<RiftTeam, NexusEntity> = {} as Record<RiftTeam, NexusEntity>;
  private minions: MinionEntity[] = [];
  private wildmen: WildmanUnit[] = [];
  private campRespawnTimers: number[] = [];
  private manaCrystals: ManaCrystalDrop[] = [];
  private projectiles: ProjectileEntity[] = [];
  private shockwaves: ShockwaveEntity[] = [];
  private particles: ParticleBurst[] = [];

  // Neutral Objectives runtime
  private stoneHead = {
    x: OBJECTIVE_COORDS.stoneHead.x,
    z: OBJECTIVE_COORDS.stoneHead.z,
    charge: 0,
    channelingTeam: null as RiftTeam | null,
    cooldownSec: 0,
    mesh: new THREE.Group(),
    ringMesh: null as THREE.Mesh | null,
    runeMat: null as THREE.MeshStandardMaterial | null,
  };

  private vault = {
    x: OBJECTIVE_COORDS.vault.x,
    z: OBJECTIVE_COORDS.vault.z,
    hp: 420,
    maxHp: 420,
    alive: true,
    respawnSec: 0,
    mesh: new THREE.Group(),
    crystal: null as THREE.Mesh | null,
    hpBar: null as HpBarHandle | null,
  };

  private swampAltar = {
    x: OBJECTIVE_COORDS.swampAltar.x,
    z: OBJECTIVE_COORDS.swampAltar.z,
    gx: OBJECTIVE_COORDS.swampAltar.x,
    gz: OBJECTIVE_COORDS.swampAltar.z,
    hp: 920,
    maxHp: 920,
    alive: true,
    respawnSec: 0,
    surgeCount: 0,
    attackCooldown: 0,
    altarMesh: new THREE.Group(),
    guardianMesh: new THREE.Group(),
    hpBar: null as HpBarHandle | null,
  };

  private windTotem = {
    x: OBJECTIVE_COORDS.windTotem.x,
    z: OBJECTIVE_COORDS.windTotem.z,
    owner: null as RiftTeam | null,
    captureProgress: 0,
    capturingTeam: null as RiftTeam | null,
    respawnSec: 0,
    mesh: new THREE.Group(),
    ring: null as THREE.Mesh | null,
  };

  private earthShrine = {
    x: OBJECTIVE_COORDS.earthShrine.x,
    z: OBJECTIVE_COORDS.earthShrine.z,
    owner: null as RiftTeam | null,
    captureProgress: 0,
    capturingTeam: null as RiftTeam | null,
    respawnSec: 0,
    mesh: new THREE.Group(),
    ring: null as THREE.Mesh | null,
  };

  // Bound listeners for clean teardown
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: ShamansRiftHudSnapshot) => void,
    initialStyle: ShamanStyleId = 'tidecaller',
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.shamanStyle = initialStyle;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(
      Math.max(container.clientWidth, 320),
      Math.max(container.clientHeight, 240),
    );
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // Scene & Atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1c2c);
    this.scene.fog = new THREE.FogExp2(0x0d2236, 0.0046);

    this.camera = new THREE.PerspectiveCamera(
      46,
      Math.max(container.clientWidth, 320) / Math.max(container.clientHeight, 240),
      0.5,
      360,
    );

    // Three-point outdoor lighting
    const hemi = new THREE.HemisphereLight(0x9bd7ff, 0x1e3828, 0.72);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 1.55);
    sun.position.set(58, 92, 42);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 15;
    sun.shadow.camera.far = 260;
    const d = 115;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.42);
    rim.position.set(-70, 35, -65);
    this.scene.add(rim);

    // Terrain & Water
    this.terrain = new ShamansRiftTerrain();
    this.scene.add(this.terrain.mesh);
    this.scene.add(this.terrain.waterMesh);

    // Targeting previews
    const ringGeo = new THREE.RingGeometry(0.84, 1.0, 44);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.spellPreviewRing = new THREE.Mesh(ringGeo, ringMat);
    this.spellPreviewRing.visible = false;
    this.spellPreviewRing.renderOrder = 15;
    this.scene.add(this.spellPreviewRing);

    const bridgeGeo = new THREE.PlaneGeometry(1, 1);
    bridgeGeo.rotateX(-Math.PI / 2);
    const bridgeMat = new THREE.MeshBasicMaterial({
      color: 0x84cc16,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.bridgePreviewMesh = new THREE.Mesh(bridgeGeo, bridgeMat);
    this.bridgePreviewMesh.visible = false;
    this.bridgePreviewMesh.renderOrder = 14;
    this.scene.add(this.bridgePreviewMesh);

    const moveGeo = new THREE.RingGeometry(0.7, 1.15, 28);
    moveGeo.rotateX(-Math.PI / 2);
    const moveMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.moveMarkerRing = new THREE.Mesh(moveGeo, moveMat);
    this.moveMarkerRing.visible = false;
    this.scene.add(this.moveMarkerRing);

    // Build static & dynamic world objects
    this.buildBasesAndTowers();
    this.buildObjectives();
    this.buildShamans();
    this.spawnAllWildmenCamps();

    // Wire events
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    dom.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    dom.addEventListener('webglcontextlost', this.handleContextLost, false);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.pushBanner('Welcome to Shamans Rift — Deform the archipelago to claim victory!', 'info');
    this.centerCameraOnPlayer();
    this.updateCamera(1);
    this.emitHud();

    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  // --- Public API for React HUD ---

  selectSpell(spellId: RiftSpellId | null): void {
    if (spellId === 'cataclysm' && !this.blueShaman.relic) {
      this.activeSpell = null;
      this.emitHud();
      return;
    }
    this.activeSpell = this.activeSpell === spellId ? null : spellId;
    this.emitHud();
  }

  setShamanStyle(styleId: ShamanStyleId): void {
    this.shamanStyle = styleId;
    const spec = SHAMAN_STYLES.find((s) => s.id === styleId) ?? SHAMAN_STYLES[0];
    this.blueShaman.cloakMat.color.setHex(spec.cloakHex);
    this.blueShaman.accentMat.color.setHex(spec.accentHex);
    this.blueShaman.orbMat.color.setHex(spec.staffGlowHex);
    this.blueShaman.orbMat.emissive.setHex(spec.staffGlowHex);
    this.emitHud();
  }

  panCameraTo(x: number, z: number): void {
    this.camTargetGoal.set(
      Math.max(-RIFT_HALF_WORLD + 8, Math.min(RIFT_HALF_WORLD - 8, x)),
      0,
      Math.max(-RIFT_HALF_WORLD + 8, Math.min(RIFT_HALF_WORLD - 8, z)),
    );
  }

  centerCameraOnPlayer(): void {
    if (!this.blueShaman) return;
    this.panCameraTo(this.blueShaman.x, this.blueShaman.z);
  }

  resetMatch(): void {
    // Clear dynamic meshes
    for (const m of this.minions) this.scene.remove(m.mesh);
    this.minions = [];
    for (const c of this.manaCrystals) this.scene.remove(c.mesh);
    this.manaCrystals = [];
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const s of this.shockwaves) this.scene.remove(s.mesh);
    this.shockwaves = [];
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    this.particles = [];
    for (const w of this.wildmen) this.scene.remove(w.mesh);
    this.wildmen = [];

    this.terrain.resetToBase();
    this.matchResult = 'playing';
    this.activeSpell = null;
    this.simTime = 0;
    this.waveNumber = 0;
    this.nextWaveTimer = FIRST_WAVE_DELAY_SEC;

    // Reset Nexuses & Towers
    for (const team of ['blue', 'red'] as const) {
      const nx = this.nexuses[team];
      nx.hp = nx.maxHp;
      nx.y = this.terrain.getHeight(nx.x, nx.z);
      nx.mesh.position.set(nx.x, nx.y, nx.z);
      nx.hpBar.setRatio(1);
    }

    for (const t of this.towers) {
      t.alive = true;
      t.hp = t.maxHp;
      t.attackCooldown = 0;
      t.y = this.terrain.getHeight(t.x, t.z);
      t.mesh.visible = true;
      t.mesh.position.set(t.x, t.y, t.z);
      t.hpBar.setRatio(1);
    }

    // Reset Objectives
    this.stoneHead.charge = 0;
    this.stoneHead.channelingTeam = null;
    this.stoneHead.cooldownSec = 0;
    this.vault.alive = true;
    this.vault.hp = this.vault.maxHp;
    this.vault.respawnSec = 0;
    this.vault.mesh.visible = true;
    this.vault.hpBar?.setRatio(1);

    this.swampAltar.alive = true;
    this.swampAltar.hp = this.swampAltar.maxHp;
    this.swampAltar.respawnSec = 0;
    this.swampAltar.surgeCount = 0;
    this.swampAltar.gx = this.swampAltar.x;
    this.swampAltar.gz = this.swampAltar.z;
    this.swampAltar.guardianMesh.visible = true;
    this.swampAltar.hpBar?.setRatio(1);

    this.windTotem.owner = null;
    this.windTotem.captureProgress = 0;
    this.windTotem.capturingTeam = null;
    this.windTotem.respawnSec = 0;

    this.earthShrine.owner = null;
    this.earthShrine.captureProgress = 0;
    this.earthShrine.capturingTeam = null;
    this.earthShrine.respawnSec = 0;

    // Reset Shamans
    this.resetShamanState(this.blueShaman, BLUE_BASE_POS.x + 8, BLUE_BASE_POS.z - 8);
    this.resetShamanState(this.redShaman, RED_BASE_POS.x - 8, RED_BASE_POS.z + 8);
    this.spawnAllWildmenCamps();

    this.centerCameraOnPlayer();
    this.pushBanner('Map Reset — Fresh Archipelago Ready!', 'info');
    this.emitHud();
  }

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.terrain.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (dom.parentElement) dom.parentElement.removeChild(dom);
  }

  // --- Builders ---

  private buildBasesAndTowers(): void {
    // Reincarnation Sites (Nexuses)
    for (const team of ['blue', 'red'] as const) {
      const pos = team === 'blue' ? BLUE_BASE_POS : RED_BASE_POS;
      const colorHex = team === 'blue' ? 0x38bdf8 : 0xf43f5e;
      const group = new THREE.Group();

      const dais = new THREE.Mesh(
        new THREE.CylinderGeometry(5.6, 6.8, 1.3, 12),
        new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.82 }),
      );
      dais.position.y = 0.65;
      dais.castShadow = true;
      dais.receiveShadow = true;
      group.add(dais);

      // 6 ritual monolith pillars around the Reincarnation Site
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 4.6, 1.1),
          new THREE.MeshStandardMaterial({ color: 0x4c566a, roughness: 0.78 }),
        );
        pillar.position.set(Math.cos(ang) * 4.7, 2.5, Math.sin(ang) * 4.7);
        pillar.rotation.y = -ang;
        pillar.castShadow = true;
        group.add(pillar);
      }

      const coreCrystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(2.1, 0),
        new THREE.MeshStandardMaterial({
          color: colorHex,
          emissive: colorHex,
          emissiveIntensity: 0.85,
          roughness: 0.18,
          metalness: 0.3,
        }),
      );
      coreCrystal.position.y = 5.4;
      coreCrystal.castShadow = true;
      group.add(coreCrystal);

      const hpBar = createHpBar(6.8, 0.58, colorHex);
      hpBar.group.position.y = 9.4;
      group.add(hpBar.group);

      const y = this.terrain.getHeight(pos.x, pos.z);
      group.position.set(pos.x, y, pos.z);
      this.scene.add(group);

      this.nexuses[team] = {
        team,
        x: pos.x,
        z: pos.z,
        y,
        hp: 1800,
        maxHp: 1800,
        mesh: group,
        coreCrystal,
        hpBar,
      };
    }

    // 12 Elevated Drum Towers
    for (const spec of TOWER_SITES) {
      const colorHex = spec.team === 'blue' ? 0x3b82f6 : 0xef4444;
      const accentHex = spec.team === 'blue' ? 0x38bdf8 : 0xfb923c;
      const group = new THREE.Group();

      // Timber & stone Drum Tower body
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.85, 2.45, 5.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.86 }),
      );
      base.position.y = 2.6;
      base.castShadow = true;
      base.receiveShadow = true;
      group.add(base);

      // Upper watch platform
      const deck = new THREE.Mesh(
        new THREE.CylinderGeometry(2.45, 2.0, 1.1, 8),
        new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.6 }),
      );
      deck.position.y = 5.4;
      deck.castShadow = true;
      group.add(deck);

      // Glowing war-drum brazier crystal
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.05, 0),
        new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: 0.9,
          roughness: 0.2,
        }),
      );
      crystal.position.y = 7.1;
      group.add(crystal);

      // Live tactical elevation-scaled range ring on the ground
      const rangeGeo = new THREE.RingGeometry(0.965, 1.0, 48);
      rangeGeo.rotateX(-Math.PI / 2);
      const rangeMat = new THREE.MeshBasicMaterial({
        color: spec.team === 'red' ? 0xf43f5e : 0x38bdf8,
        transparent: true,
        opacity: spec.team === 'red' ? 0.24 : 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const rangeRing = new THREE.Mesh(rangeGeo, rangeMat);
      rangeRing.position.y = -2.2;
      group.add(rangeRing);

      const hpBar = createHpBar(4.2, 0.42, colorHex);
      hpBar.group.position.y = 9.0;
      group.add(hpBar.group);

      const y = this.terrain.getHeight(spec.x, spec.z);
      group.position.set(spec.x, y, spec.z);
      this.scene.add(group);

      this.towers.push({
        id: spec.id,
        team: spec.team,
        lane: spec.lane,
        tier: spec.tier,
        x: spec.x,
        z: spec.z,
        y,
        hp: spec.tier === 1 ? 750 : 900,
        maxHp: spec.tier === 1 ? 750 : 900,
        alive: true,
        baseRange: 13.5,
        damage: 34,
        attackCooldown: 0,
        mesh: group,
        crystal,
        rangeRing,
        hpBar,
      });
    }
  }

  private buildObjectives(): void {
    // 1. Worship Stone Head (Mid-Game Siege Objective)
    {
      const g = this.stoneHead.mesh;
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 5.8, 2.8),
        new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.85 }),
      );
      head.position.y = 2.9;
      head.castShadow = true;
      g.add(head);

      const brow = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 0.9, 3.2),
        new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.88 }),
      );
      brow.position.y = 4.6;
      g.add(brow);

      const runeMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.7,
      });
      this.stoneHead.runeMat = runeMat;
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.3), runeMat);
      eyeL.position.set(-0.75, 3.7, 1.4);
      const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.3), runeMat);
      eyeR.position.set(0.75, 3.7, 1.4);
      g.add(eyeL, eyeR);

      const ringGeo = new THREE.RingGeometry(7.3, 7.9, 44);
      ringGeo.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.position.y = 0.25;
      g.add(ring);
      this.stoneHead.ringMesh = ring;

      const y = this.terrain.getHeight(this.stoneHead.x, this.stoneHead.z);
      g.position.set(this.stoneHead.x, y, this.stoneHead.z);
      this.scene.add(g);
    }

    // 2. Vault of Knowledge (Cataclysm Relic)
    {
      const g = this.vault.mesh;
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 3.2, 1.2, 6),
        new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.75 }),
      );
      plinth.position.y = 0.6;
      plinth.castShadow = true;
      g.add(plinth);

      const vaultBody = new THREE.Mesh(
        new THREE.ConeGeometry(2.0, 4.6, 4),
        new THREE.MeshStandardMaterial({
          color: 0x92400e,
          metalness: 0.45,
          roughness: 0.42,
        }),
      );
      vaultBody.position.y = 3.5;
      vaultBody.castShadow = true;
      g.add(vaultBody);

      const crystal = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.15, 0),
        new THREE.MeshStandardMaterial({
          color: 0xf43f5e,
          emissive: 0xfb7185,
          emissiveIntensity: 0.95,
          roughness: 0.15,
        }),
      );
      crystal.position.y = 6.7;
      g.add(crystal);
      this.vault.crystal = crystal;

      const hpBar = createHpBar(4.2, 0.42, 0xf59e0b);
      hpBar.group.position.y = 8.4;
      g.add(hpBar.group);
      this.vault.hpBar = hpBar;

      const y = this.terrain.getHeight(this.vault.x, this.vault.z);
      g.position.set(this.vault.x, y, this.vault.z);
      this.scene.add(g);
    }

    // 3. The Swamp Altar & Swamp Guardian (Late-Game Tidal Surge Boss)
    {
      const altar = this.swampAltar.altarMesh;
      const slab = new THREE.Mesh(
        new THREE.CylinderGeometry(4.6, 5.4, 0.9, 10),
        new THREE.MeshStandardMaterial({ color: 0x263a29, roughness: 0.92 }),
      );
      slab.position.y = 0.45;
      altar.add(slab);

      const poolRing = new THREE.Mesh(
        new THREE.RingGeometry(5.6, 6.2, 36).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0x2dd4bf,
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      poolRing.position.y = 0.22;
      altar.add(poolRing);

      const y = this.terrain.getHeight(this.swampAltar.x, this.swampAltar.z);
      altar.position.set(this.swampAltar.x, y, this.swampAltar.z);
      this.scene.add(altar);

      // Towering Swamp Guardian Boss
      const boss = this.swampAltar.guardianMesh;
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e4d3b, roughness: 0.82 });
      const glowMat = new THREE.MeshStandardMaterial({
        color: 0x2dd4bf,
        emissive: 0x14b8a6,
        emissiveIntensity: 0.9,
      });

      const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 0), bodyMat);
      torso.position.y = 3.2;
      torso.castShadow = true;
      boss.add(torso);

      const head = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.5, 1.8), bodyMat);
      head.position.y = 5.4;
      head.castShadow = true;
      boss.add(head);

      const core = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 12), glowMat);
      core.position.set(0, 3.3, 1.9);
      boss.add(core);

      const armL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.1, 1.1), bodyMat);
      armL.position.set(-2.5, 2.7, 0);
      armL.rotation.z = 0.22;
      const armR = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.1, 1.1), bodyMat);
      armR.position.set(2.5, 2.7, 0);
      armR.rotation.z = -0.22;
      boss.add(armL, armR);

      const hpBar = createHpBar(5.2, 0.48, 0x14b8a6);
      hpBar.group.position.y = 7.5;
      boss.add(hpBar.group);
      this.swampAltar.hpBar = hpBar;

      boss.position.set(this.swampAltar.x, y, this.swampAltar.z);
      this.scene.add(boss);
    }

    // 4. Totem of the Wind (River Speed Buff)
    {
      const g = this.windTotem.mesh;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.95, 5.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.55 }),
      );
      post.position.y = 2.6;
      post.castShadow = true;
      g.add(post);

      const wing = new THREE.Mesh(
        new THREE.TorusGeometry(1.6, 0.22, 8, 24),
        new THREE.MeshStandardMaterial({
          color: 0x67e8f9,
          emissive: 0x22d3ee,
          emissiveIntensity: 0.85,
        }),
      );
      wing.position.y = 4.5;
      wing.rotation.x = Math.PI * 0.35;
      g.add(wing);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(6.1, 6.6, 36).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.position.y = 0.25;
      g.add(ring);
      this.windTotem.ring = ring;

      const y = this.terrain.getHeight(this.windTotem.x, this.windTotem.z);
      g.position.set(this.windTotem.x, y, this.windTotem.z);
      this.scene.add(g);
    }

    // 5. Earth Spirit Shrine (Passive Ground-Raising Buff)
    {
      const g = this.earthShrine.mesh;
      const core = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.5, 0),
        new THREE.MeshStandardMaterial({
          color: 0x4ade80,
          emissive: 0x22c55e,
          emissiveIntensity: 0.72,
          roughness: 0.4,
        }),
      );
      core.position.y = 3.2;
      core.castShadow = true;
      g.add(core);

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.9, 2.4, 1.3, 6),
        new THREE.MeshStandardMaterial({ color: 0x4d5d43, roughness: 0.9 }),
      );
      base.position.y = 0.65;
      g.add(base);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(6.1, 6.6, 36).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0x4ade80,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.position.y = 0.25;
      g.add(ring);
      this.earthShrine.ring = ring;

      const y = this.terrain.getHeight(this.earthShrine.x, this.earthShrine.z);
      g.position.set(this.earthShrine.x, y, this.earthShrine.z);
      this.scene.add(g);
    }
  }

  private createShamanModel(
    team: RiftTeam,
    cloakHex: number,
    accentHex: number,
    staffGlowHex: number,
  ): {
    group: THREE.Group;
    cloakMat: THREE.MeshStandardMaterial;
    accentMat: THREE.MeshStandardMaterial;
    orbMat: THREE.MeshStandardMaterial;
    windAura: THREE.Mesh;
    earthAura: THREE.Mesh;
    hpBar: HpBarHandle;
  } {
    const group = new THREE.Group();
    const cloakMat = new THREE.MeshStandardMaterial({ color: cloakHex, roughness: 0.65 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.25,
      roughness: 0.45,
    });
    const orbMat = new THREE.MeshStandardMaterial({
      color: staffGlowHex,
      emissive: staffGlowHex,
      emissiveIntensity: 1.0,
    });

    const robe = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.7, 10), cloakMat);
    robe.position.y = 1.35;
    robe.castShadow = true;
    group.add(robe);

    const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 0.75, 10), accentMat);
    mantle.position.y = 2.45;
    mantle.castShadow = true;
    group.add(mantle);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xe6b89c, roughness: 0.72 }),
    );
    head.position.y = 3.2;
    group.add(head);

    // Iconic horned Shaman headdress
    const mask = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.15, 6), accentMat);
    mask.position.y = 3.85;
    group.add(mask);

    // Tribal Staff + glowing orb
    const staff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 4.1, 6),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 }),
    );
    staff.position.set(1.1, 2.05, 0.35);
    staff.rotation.z = -0.1;
    group.add(staff);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), orbMat);
    orb.position.set(1.28, 4.15, 0.35);
    group.add(orb);

    // Base selection ring
    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 1.85, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: team === 'blue' ? 0x38bdf8 : 0xf43f5e,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    baseRing.position.y = 0.14;
    group.add(baseRing);

    const windAura = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.45, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    windAura.position.y = 0.22;
    windAura.visible = false;
    group.add(windAura);

    const earthAura = new THREE.Mesh(
      new THREE.RingGeometry(2.55, 2.9, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    earthAura.position.y = 0.26;
    earthAura.visible = false;
    group.add(earthAura);

    const hpBar = createHpBar(3.6, 0.38, team === 'blue' ? 0x38bdf8 : 0xf43f5e);
    hpBar.group.position.y = 5.4;
    group.add(hpBar.group);

    return { group, cloakMat, accentMat, orbMat, windAura, earthAura, hpBar };
  }

  private buildShamans(): void {
    const blueSpec = SHAMAN_STYLES.find((s) => s.id === this.shamanStyle) ?? SHAMAN_STYLES[0];
    const bModel = this.createShamanModel(
      'blue',
      blueSpec.cloakHex,
      blueSpec.accentHex,
      blueSpec.staffGlowHex,
    );
    const bx = BLUE_BASE_POS.x + 8;
    const bz = BLUE_BASE_POS.z - 8;
    const by = this.terrain.getHeight(bx, bz);
    bModel.group.position.set(bx, by, bz);
    this.scene.add(bModel.group);

    this.blueShaman = {
      team: 'blue',
      x: bx,
      z: bz,
      y: by,
      rotY: Math.PI * 0.25,
      hp: 540,
      maxHp: 540,
      mana: 160,
      maxMana: 160,
      level: 1,
      xp: 0,
      xpToNext: 120,
      alive: true,
      respawnSec: 0,
      kills: 0,
      deaths: 0,
      cs: 0,
      baseMoveSpeed: 12.6,
      baseAttackRange: 11.5,
      attackDamage: 38,
      attackCooldown: 0,
      targetPos: null,
      windBuffSec: 0,
      earthBuffSec: 0,
      earthStepCooldown: 0,
      tidalWavesLeft: 0,
      relic: null,
      cooldowns: { raise: 0, sink: 0, landbridge: 0, flatten: 0, cataclysm: 0 },
      mesh: bModel.group,
      cloakMat: bModel.cloakMat,
      accentMat: bModel.accentMat,
      orbMat: bModel.orbMat,
      windAura: bModel.windAura,
      earthAura: bModel.earthAura,
      hpBar: bModel.hpBar,
      aiThinkTimer: 0,
    };

    const rModel = this.createShamanModel('red', 0x991b1b, 0xf97316, 0xfb7185);
    const rx = RED_BASE_POS.x - 8;
    const rz = RED_BASE_POS.z + 8;
    const ry = this.terrain.getHeight(rx, rz);
    rModel.group.position.set(rx, ry, rz);
    this.scene.add(rModel.group);

    this.redShaman = {
      team: 'red',
      x: rx,
      z: rz,
      y: ry,
      rotY: -Math.PI * 0.75,
      hp: 540,
      maxHp: 540,
      mana: 160,
      maxMana: 160,
      level: 1,
      xp: 0,
      xpToNext: 120,
      alive: true,
      respawnSec: 0,
      kills: 0,
      deaths: 0,
      cs: 0,
      baseMoveSpeed: 11.4,
      baseAttackRange: 11.5,
      attackDamage: 34,
      attackCooldown: 0,
      targetPos: null,
      windBuffSec: 0,
      earthBuffSec: 0,
      earthStepCooldown: 0,
      tidalWavesLeft: 0,
      relic: null,
      cooldowns: { raise: 0, sink: 0, landbridge: 0, flatten: 0, cataclysm: 0 },
      mesh: rModel.group,
      cloakMat: rModel.cloakMat,
      accentMat: rModel.accentMat,
      orbMat: rModel.orbMat,
      windAura: rModel.windAura,
      earthAura: rModel.earthAura,
      hpBar: rModel.hpBar,
      aiThinkTimer: 1.5,
    };
  }

  private resetShamanState(s: ShamanEntity, x: number, z: number): void {
    s.x = x;
    s.z = z;
    s.y = this.terrain.getHeight(x, z);
    s.level = 1;
    s.xp = 0;
    s.xpToNext = 120;
    s.maxHp = 540;
    s.hp = 540;
    s.maxMana = 160;
    s.mana = 160;
    s.attackDamage = s.team === 'blue' ? 38 : 34;
    s.alive = true;
    s.respawnSec = 0;
    s.kills = 0;
    s.deaths = 0;
    s.cs = 0;
    s.targetPos = null;
    s.windBuffSec = 0;
    s.earthBuffSec = 0;
    s.tidalWavesLeft = 0;
    s.relic = null;
    s.cooldowns = { raise: 0, sink: 0, landbridge: 0, flatten: 0, cataclysm: 0 };
    s.mesh.visible = true;
    s.mesh.position.set(s.x, s.y, s.z);
    s.windAura.visible = false;
    s.earthAura.visible = false;
    s.hpBar.setRatio(1);
  }

  private spawnAllWildmenCamps(): void {
    this.campRespawnTimers = OBJECTIVE_COORDS.wildmenCamps.map(() => 0);
    OBJECTIVE_COORDS.wildmenCamps.forEach((camp, idx) => {
      this.spawnWildmanCamp(idx, camp.x, camp.z);
    });
  }

  private spawnWildmanCamp(campIndex: number, cx: number, cz: number): void {
    const offsets = [
      { dx: -2.2, dz: -1.4 },
      { dx: 2.2, dz: 1.5 },
    ];
    for (const off of offsets) {
      const x = cx + off.dx;
      const z = cz + off.dz;
      const y = this.terrain.getHeight(x, z);
      const group = new THREE.Group();

      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.5, 0.9, 4, 8),
        new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.85 }),
      );
      body.position.y = 1.05;
      body.castShadow = true;
      group.add(body);

      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.78 }),
      );
      head.position.y = 2.05;
      group.add(head);

      const hpBar = createHpBar(2.0, 0.25, 0xfbbf24);
      hpBar.group.position.y = 3.1;
      group.add(hpBar.group);

      group.position.set(x, y, z);
      this.scene.add(group);

      this.wildmen.push({
        id: this.nextEntityId++,
        campIndex,
        homeX: x,
        homeZ: z,
        x,
        z,
        y,
        hp: 155,
        maxHp: 155,
        alive: true,
        attackCooldown: 0,
        mesh: group,
        hpBar,
      });
    }
  }

  private spawnMinionWave(): void {
    this.waveNumber += 1;
    const lanes: RiftLane[] = ['top', 'mid', 'bot'];

    for (const team of ['blue', 'red'] as const) {
      const shaman = team === 'blue' ? this.blueShaman : this.redShaman;
      const tidalEmpowered = shaman.tidalWavesLeft > 0;
      if (tidalEmpowered) {
        shaman.tidalWavesLeft -= 1;
      }

      const composition: Array<'brave' | 'firewarrior'> = tidalEmpowered
        ? ['firewarrior', 'firewarrior', 'firewarrior', 'firewarrior']
        : ['brave', 'brave', 'brave', 'firewarrior'];

      for (const lane of lanes) {
        const wps = LANE_WAYPOINTS[lane];
        const startWp = team === 'blue' ? wps[0] : wps[wps.length - 1];
        const nextWp = team === 'blue' ? wps[1] : wps[wps.length - 2];
        const dirX = nextWp.x - startWp.x;
        const dirZ = nextWp.z - startWp.z;
        const len = Math.hypot(dirX, dirZ) || 1;
        const nx = dirX / len;
        const nz = dirZ / len;
        const perpX = -nz;
        const perpZ = nx;

        composition.forEach((kind, idx) => {
          const lateral = (idx - 1.5) * 1.9;
          const forward = 9.5 + (kind === 'brave' ? 2.2 : -1.2);
          const x = startWp.x + nx * forward + perpX * lateral;
          const z = startWp.z + nz * forward + perpZ * lateral;
          this.spawnMinion(team, lane, kind, x, z);
        });
      }
    }
  }

  private spawnMinion(
    team: RiftTeam,
    lane: RiftLane,
    kind: 'brave' | 'firewarrior',
    x: number,
    z: number,
  ): void {
    const group = new THREE.Group();
    const teamHex = team === 'blue' ? 0x2563eb : 0xdc2626;
    const trimHex = kind === 'firewarrior' ? 0xf59e0b : team === 'blue' ? 0x93c5fd : 0xfca5a5;

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(
        kind === 'firewarrior' ? 0.42 : 0.5,
        0.58,
        kind === 'firewarrior' ? 1.85 : 1.5,
        8,
      ),
      new THREE.MeshStandardMaterial({ color: teamHex, roughness: 0.72 }),
    );
    body.position.y = kind === 'firewarrior' ? 0.92 : 0.75;
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 8, 8),
      new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.55 }),
    );
    head.position.y = kind === 'firewarrior' ? 2.05 : 1.75;
    group.add(head);

    if (kind === 'firewarrior') {
      const plume = new THREE.Mesh(
        new THREE.ConeGeometry(0.35, 0.75, 5),
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xea580c,
          emissiveIntensity: 0.65,
        }),
      );
      plume.position.y = 2.65;
      group.add(plume);
    }

    const shieldRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.08, 18).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    shieldRing.position.y = 0.16;
    shieldRing.visible = false;
    group.add(shieldRing);

    const hpBar = createHpBar(1.85, 0.22, team === 'blue' ? 0x60a5fa : 0xf87171);
    hpBar.group.position.y = kind === 'firewarrior' ? 3.35 : 2.75;
    group.add(hpBar.group);

    const y = this.terrain.getHeight(x, z);
    group.position.set(x, y, z);
    this.scene.add(group);

    const wps = LANE_WAYPOINTS[lane];
    this.minions.push({
      id: this.nextEntityId++,
      team,
      lane,
      kind,
      x,
      z,
      y,
      rotY: 0,
      hp: kind === 'brave' ? 145 : 105,
      maxHp: kind === 'brave' ? 145 : 105,
      shield: 0,
      moveSpeed: kind === 'brave' ? 6.9 : 6.4,
      baseRange: kind === 'brave' ? 3.1 : 10.2,
      damage: kind === 'brave' ? 14 : 21,
      attackCooldown: Math.random() * 0.4,
      waypointIndex: team === 'blue' ? 1 : wps.length - 2,
      mesh: group,
      shieldRing,
      hpBar,
    });
  }

  // --- Combat, Spells & Elevation ---

  private getEffectiveRange(baseRange: number, attackerY: number, targetY: number): number {
    const elevDiff = Math.max(0, attackerY - targetY);
    return baseRange + elevDiff * RANGE_BONUS_PER_ELEVATION;
  }

  private grantXp(shaman: ShamanEntity, amount: number): void {
    shaman.xp += amount;
    while (shaman.xp >= shaman.xpToNext) {
      shaman.xp -= shaman.xpToNext;
      shaman.level += 1;
      shaman.xpToNext = Math.round(shaman.xpToNext * 1.35);
      shaman.maxHp += 65;
      shaman.hp = Math.min(shaman.maxHp, shaman.hp + 95);
      shaman.maxMana += 22;
      shaman.mana = Math.min(shaman.maxMana, shaman.mana + 45);
      shaman.attackDamage += 6;
      this.spawnBurst(shaman.x, shaman.y + 2, shaman.z, 0xfde047, 14, 7.5);
      if (shaman.team === 'blue') {
        this.pushBanner(`Level Up! Your Shaman reached Level ${shaman.level}`, 'blue');
      }
    }
  }

  private tryCastSpell(
    shaman: ShamanEntity,
    spellId: RiftSpellId,
    tx: number,
    tz: number,
  ): boolean {
    if (!shaman.alive || this.matchResult !== 'playing') return false;
    const cfg = SPELL_CONFIGS[spellId];
    if (shaman.cooldowns[spellId] > 0) return false;
    if (shaman.mana < cfg.manaCost) return false;

    if (spellId === 'cataclysm' && !shaman.relic) return false;

    const dist = Math.hypot(tx - shaman.x, tz - shaman.z);
    let castX = tx;
    let castZ = tz;
    if (dist > cfg.castRange && spellId !== 'cataclysm') {
      const ratio = cfg.castRange / dist;
      castX = shaman.x + (tx - shaman.x) * ratio;
      castZ = shaman.z + (tz - shaman.z) * ratio;
    }

    shaman.mana -= cfg.manaCost;
    shaman.cooldowns[spellId] = cfg.cooldownSec;

    if (spellId === 'raise') {
      this.terrain.castRaiseLand(castX, castZ, this.simTime, cfg.radius, 3.6);
      this.spawnBurst(castX, this.terrain.getHeight(castX, castZ) + 0.5, castZ, 0xd97706, 16, 8);
    } else if (spellId === 'sink') {
      this.terrain.castSinkLand(castX, castZ, this.simTime, cfg.radius);
      if (shaman.team === 'blue') this.lastSinkCastByBlueTime = this.simTime;
      else this.lastSinkCastByRedTime = this.simTime;
      this.spawnBurst(castX, this.terrain.waterLevel + 0.4, castZ, 0x38bdf8, 18, 9);
    } else if (spellId === 'landbridge') {
      const dx = castX - shaman.x;
      const dz = castZ - shaman.z;
      const len = Math.hypot(dx, dz) || 1;
      const bridgeLen = Math.min(34, Math.max(14, len));
      const ex = shaman.x + (dx / len) * bridgeLen;
      const ez = shaman.z + (dz / len) * bridgeLen;
      this.terrain.castLandbridge(shaman.x, shaman.z, ex, ez, this.simTime, 4.2);
      this.spawnBurst((shaman.x + ex) * 0.5, 1.4, (shaman.z + ez) * 0.5, 0x84cc16, 16, 7);
    } else if (spellId === 'flatten') {
      this.terrain.castFlattenErode(castX, castZ, this.simTime, cfg.radius);
      this.spawnBurst(castX, this.terrain.getHeight(castX, castZ) + 0.6, castZ, 0xc084fc, 16, 8);
    } else if (spellId === 'cataclysm' && shaman.relic) {
      const relic = shaman.relic;
      shaman.relic = null;
      if (relic === 'volcano') {
        this.terrain.castVolcano(castX, castZ, this.simTime);
        this.spawnBurst(castX, 4.5, castZ, 0xf97316, 36, 15);
        this.dealCataclysmDamage(shaman, castX, castZ, 17, 210);
        this.pushBanner(
          `${shaman.team === 'blue' ? 'Blue' : 'Red'} Shaman erupted a Global VOLCANO!`,
          'gold',
        );
      } else {
        this.terrain.castEarthquake(castX, castZ, this.simTime);
        this.spawnBurst(castX, 2.0, castZ, 0xa855f7, 34, 14);
        this.dealCataclysmDamage(shaman, castX, castZ, 19, 185);
        this.pushBanner(
          `${shaman.team === 'blue' ? 'Blue' : 'Red'} Shaman unleashed a Global EARTHQUAKE!`,
          'gold',
        );
      }
    }

    return true;
  }

  private dealCataclysmDamage(
    caster: ShamanEntity,
    cx: number,
    cz: number,
    radius: number,
    dmg: number,
  ): void {
    const enemyTeam: RiftTeam = caster.team === 'blue' ? 'red' : 'blue';
    const enemyShaman = enemyTeam === 'blue' ? this.blueShaman : this.redShaman;
    if (enemyShaman.alive && Math.hypot(enemyShaman.x - cx, enemyShaman.z - cz) <= radius) {
      this.damageShaman(enemyShaman, dmg, caster.team);
    }
    for (const m of this.minions) {
      if (m.team === enemyTeam && Math.hypot(m.x - cx, m.z - cz) <= radius) {
        this.damageMinion(m, dmg, caster.team);
      }
    }
    for (const t of this.towers) {
      if (t.alive && t.team === enemyTeam && Math.hypot(t.x - cx, t.z - cz) <= radius + 2) {
        this.damageTower(t, dmg * 0.9, caster.team);
      }
    }
  }

  private spawnProjectile(
    team: RiftTeam | 'neutral',
    sx: number,
    sy: number,
    sz: number,
    tx: number,
    ty: number,
    tz: number,
    speed: number,
    damage: number,
    colorHex: number,
    radius: number,
    sourceKind: ProjectileEntity['sourceKind'],
  ): void {
    const dist = Math.hypot(tx - sx, ty - sy, tz - sz) || 1;
    const travelTime = dist / speed;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 8, 8),
      new THREE.MeshBasicMaterial({ color: colorHex }),
    );
    mesh.position.set(sx, sy, sz);
    this.scene.add(mesh);

    this.projectiles.push({
      team,
      x: sx,
      y: sy,
      z: sz,
      vx: (tx - sx) / travelTime,
      vy: (ty - sy) / travelTime,
      vz: (tz - sz) / travelTime,
      targetX: tx,
      targetY: ty,
      targetZ: tz,
      damage,
      life: 0,
      maxLife: Math.min(1.4, travelTime),
      sourceKind,
      mesh,
    });
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.45, 0.45),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92 }),
      );
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: speed * (0.45 + Math.random() * 0.65),
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.35,
        gravity: 19,
        scaleRate: -0.9,
      });
    }
  }

  private pushBanner(text: string, tone: 'info' | 'blue' | 'red' | 'gold'): void {
    this.bannerCounter += 1;
    this.activeBanner = { text, tone, id: this.bannerCounter };
    this.bannerRemainingSec = 4.8;
  }

  // --- Damage & Drowning Handlers ---

  private damageShaman(target: ShamanEntity, dmg: number, killerTeam?: RiftTeam): void {
    if (!target.alive) return;
    target.hp -= dmg;
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.deaths += 1;
      target.respawnSec = 10 + target.level * 1.5;
      target.targetPos = null;
      target.mesh.visible = false;
      this.spawnBurst(target.x, target.y + 2, target.z, target.team === 'blue' ? 0x38bdf8 : 0xf43f5e, 22, 10);

      if (killerTeam && killerTeam !== target.team) {
        const killer = killerTeam === 'blue' ? this.blueShaman : this.redShaman;
        killer.kills += 1;
        this.grantXp(killer, 95);
      }
      this.pushBanner(
        target.team === 'blue'
          ? 'Your Shaman fell — Reincarnating soon...'
          : 'Enemy Red Shaman slain!',
        target.team === 'blue' ? 'red' : 'blue',
      );
    }
  }

  private drownShaman(target: ShamanEntity): void {
    if (!target.alive) return;
    this.spawnBurst(target.x, this.terrain.waterLevel + 0.5, target.z, 0x38bdf8, 26, 12);
    const killerTeam: RiftTeam | undefined =
      target.team === 'red' && this.simTime - this.lastSinkCastByBlueTime < 6
        ? 'blue'
        : target.team === 'blue' && this.simTime - this.lastSinkCastByRedTime < 6
          ? 'red'
          : undefined;
    this.damageShaman(target, 99999, killerTeam);
    this.pushBanner(
      `${target.team === 'blue' ? 'Blue' : 'Red'} Shaman drowned in deep water!`,
      target.team === 'blue' ? 'red' : 'blue',
    );
  }

  private damageMinion(m: MinionEntity, dmg: number, killerTeam?: RiftTeam): void {
    if (m.hp <= 0) return;
    let remaining = dmg;
    if (m.shield > 0) {
      const absorbed = Math.min(m.shield, remaining);
      m.shield -= absorbed;
      remaining -= absorbed;
    }
    m.hp -= remaining;
    if (m.hp <= 0) {
      m.hp = 0;
      if (killerTeam === 'blue' && m.team === 'red') {
        this.blueShaman.cs += 1;
        this.grantXp(this.blueShaman, 18);
      } else if (killerTeam === 'red' && m.team === 'blue') {
        this.redShaman.cs += 1;
        this.grantXp(this.redShaman, 18);
      }
    }
  }

  private damageTower(t: TowerEntity, dmg: number, killerTeam: RiftTeam): void {
    if (!t.alive) return;
    t.hp -= dmg;
    if (t.hp <= 0) {
      t.hp = 0;
      t.alive = false;
      t.mesh.visible = false;
      this.spawnBurst(t.x, t.y + 3, t.z, 0xf59e0b, 28, 12);
      const killer = killerTeam === 'blue' ? this.blueShaman : this.redShaman;
      this.grantXp(killer, 110);
      this.pushBanner(
        `${t.team === 'blue' ? 'Blue' : 'Red'} ${t.lane.toUpperCase()} Drum Tower destroyed!`,
        killerTeam,
      );
    }
  }

  private damageNexus(nx: NexusEntity, dmg: number): void {
    if (this.matchResult !== 'playing') return;
    nx.hp = Math.max(0, nx.hp - dmg);
    nx.hpBar.setRatio(nx.hp / nx.maxHp);
    if (nx.hp <= 0) {
      this.spawnBurst(nx.x, nx.y + 4, nx.z, nx.team === 'blue' ? 0x38bdf8 : 0xf43f5e, 45, 16);
      this.matchResult = nx.team === 'red' ? 'victory' : 'defeat';
      this.pushBanner(
        this.matchResult === 'victory'
          ? 'VICTORY — Enemy Reincarnation Site shattered!'
          : 'DEFEAT — Your Reincarnation Site fell!',
        this.matchResult === 'victory' ? 'blue' : 'red',
      );
      this.emitHud();
    }
  }

  // --- Main Simulation Tick ---

  private loop = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    if (this.contextLost) return;

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (this.matchResult === 'playing') {
      this.simTime += dt;
      this.stepSimulation(dt);
    }

    this.updateCamera(dt);
    this.updateVisualPreviews(dt);
    this.orientHpBars();

    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  };

  private stepSimulation(dt: number): void {
    // 1. Update deformable terrain & 45s erosion & water ripples
    this.terrain.update(dt, this.simTime);

    if (this.bannerRemainingSec > 0) {
      this.bannerRemainingSec -= dt;
      if (this.bannerRemainingSec <= 0) this.activeBanner = null;
    }

    // 2. Periodic 30-second minion wave spawning
    this.nextWaveTimer -= dt;
    if (this.nextWaveTimer <= 0) {
      this.spawnMinionWave();
      this.nextWaveTimer = WAVE_INTERVAL_SEC;
    }

    // 3. Update Shamans (movement, mana, buffs, AI, drowning, auto-attack)
    this.updateShaman(this.blueShaman, dt, false);
    this.updateShaman(this.redShaman, dt, true);

    // 4. Update Minions (live-terrain obstacle steering, wave stacking, drowning, combat)
    this.updateMinions(dt);

    // 5. Update Drum Towers (track terrain mound height + elevation range bonus!)
    this.updateTowers(dt);

    // 6. Update Nexuses animation
    for (const team of ['blue', 'red'] as const) {
      const nx = this.nexuses[team];
      nx.y = this.terrain.getHeight(nx.x, nx.z);
      nx.mesh.position.y = nx.y;
      nx.coreCrystal.rotation.y += dt * 1.1;
      nx.coreCrystal.position.y = 5.4 + Math.sin(this.simTime * 2.4) * 0.35;
    }

    // 7. Update all 5 Neutral Jungle Objectives
    this.updateObjectives(dt);

    // 8. Update Tectonic Shockwaves, Projectiles, Mana Crystals & Particles
    this.updateShockwaves(dt);
    this.updateProjectiles(dt);
    this.updateManaCrystals(dt);
    this.updateParticles(dt);
  }

  private updateShaman(s: ShamanEntity, dt: number, isAi: boolean): void {
    // Cooldowns
    (Object.keys(s.cooldowns) as RiftSpellId[]).forEach((k) => {
      if (s.cooldowns[k] > 0) s.cooldowns[k] = Math.max(0, s.cooldowns[k] - dt);
    });

    if (!s.alive) {
      s.respawnSec -= dt;
      if (s.respawnSec <= 0) {
        const home = s.team === 'blue' ? BLUE_BASE_POS : RED_BASE_POS;
        s.x = home.x + (s.team === 'blue' ? 8 : -8);
        s.z = home.z + (s.team === 'blue' ? -8 : 8);
        s.y = this.terrain.getHeight(s.x, s.z);
        s.hp = s.maxHp;
        s.mana = s.maxMana;
        s.alive = true;
        s.respawnSec = 0;
        s.mesh.visible = true;
        s.mesh.position.set(s.x, s.y, s.z);
        this.spawnBurst(s.x, s.y + 2, s.z, s.team === 'blue' ? 0x38bdf8 : 0xf43f5e, 18, 8);
      }
      return;
    }

    // Passive regen (boosted near home Reincarnation Site)
    const home = s.team === 'blue' ? BLUE_BASE_POS : RED_BASE_POS;
    const atBase = Math.hypot(s.x - home.x, s.z - home.z) < 16;
    s.mana = Math.min(s.maxMana, s.mana + (atBase ? 26 : 5.8 + s.level * 0.5) * dt);
    s.hp = Math.min(s.maxHp, s.hp + (atBase ? 48 : 3.2) * dt);

    // Buff timers
    if (s.windBuffSec > 0) s.windBuffSec = Math.max(0, s.windBuffSec - dt);
    if (s.earthBuffSec > 0) {
      s.earthBuffSec = Math.max(0, s.earthBuffSec - dt);
      s.earthStepCooldown -= dt;
      if (s.earthStepCooldown <= 0) {
        // Earth Spirit Shrine passive ground-raising beneath Shaman's feet!
        this.terrain.raiseEarthwalkerStep(s.x, s.z, this.simTime);
        s.earthStepCooldown = 0.16;
      }
    }
    s.windAura.visible = s.windBuffSec > 0;
    s.earthAura.visible = s.earthBuffSec > 0;
    if (s.windAura.visible) s.windAura.rotation.z += dt * 3.0;
    if (s.earthAura.visible) s.earthAura.rotation.z -= dt * 2.2;

    if (isAi) {
      this.stepRedShamanAi(s, dt);
    }

    // Movement with deep water safety (won't voluntarily walk into abyss unless Earthwalker active)
    if (s.targetPos) {
      const dx = s.targetPos.x - s.x;
      const dz = s.targetPos.z - s.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.7) {
        s.targetPos = null;
      } else {
        const shallow = this.terrain.isShallowWater(s.x, s.z);
        const windMult = s.windBuffSec > 0 ? 1.45 : 1.0;
        const riverPenalty = shallow && s.windBuffSec <= 0 ? 0.78 : 1.0;
        const speed = s.baseMoveSpeed * windMult * riverPenalty;
        const step = Math.min(dist, speed * dt);
        const nx = s.x + (dx / dist) * step;
        const nz = s.z + (dz / dist) * step;
        const nextH = this.terrain.getHeight(nx, nz);

        // Allow walking over shallow fords or anywhere with Earthwalker, block voluntary cliff/abyss
        const blockedByWater = nextH < this.terrain.waterLevel - 1.35 && s.earthBuffSec <= 0;
        const steepWall = nextH - s.y > 1.85;
        if (!blockedByWater && !steepWall) {
          s.x = Math.max(-RIFT_HALF_WORLD + 3, Math.min(RIFT_HALF_WORLD - 3, nx));
          s.z = Math.max(-RIFT_HALF_WORLD + 3, Math.min(RIFT_HALF_WORLD - 3, nz));
          s.rotY = Math.atan2(dx, dz);
        } else {
          // Try slight sidestep around raised walls or moats
          const alt1X = s.x + (-dz / dist) * step;
          const alt1Z = s.z + (dx / dist) * step;
          if (this.terrain.getHeight(alt1X, alt1Z) >= this.terrain.waterLevel - 1.35) {
            s.x = alt1X;
            s.z = alt1Z;
          } else {
            s.targetPos = null;
          }
        }
      }
    }

    s.y = this.terrain.getHeight(s.x, s.z);
    s.mesh.position.set(s.x, s.y, s.z);
    s.mesh.rotation.y = s.rotY;
    s.hpBar.setRatio(s.hp / s.maxHp);

    // Drowning Hazard check (e.g. if enemy carved a Moat right underneath the Shaman!)
    if (s.y < this.terrain.waterLevel - DROWN_DEPTH_THRESHOLD && s.earthBuffSec <= 0) {
      this.drownShaman(s);
      return;
    }

    // Auto-attack nearest valid hostile target within elevation-scaled range
    s.attackCooldown -= dt;
    if (s.attackCooldown <= 0) {
      this.tryShamanAutoAttack(s);
    }
  }

  private tryShamanAutoAttack(s: ShamanEntity): void {
    const enemyTeam: RiftTeam = s.team === 'blue' ? 'red' : 'blue';
    let bestDist = Infinity;
    let targetAction: (() => void) | null = null;
    let tx = 0;
    let ty = 0;
    let tz = 0;

    // 1. Enemy Shaman
    const enemyShaman = enemyTeam === 'blue' ? this.blueShaman : this.redShaman;
    if (enemyShaman.alive) {
      const d = Math.hypot(enemyShaman.x - s.x, enemyShaman.z - s.z);
      const effRange = this.getEffectiveRange(s.baseAttackRange, s.y, enemyShaman.y);
      if (d <= effRange && d < bestDist) {
        bestDist = d;
        tx = enemyShaman.x;
        ty = enemyShaman.y + 2.2;
        tz = enemyShaman.z;
        targetAction = () => this.damageShaman(enemyShaman, s.attackDamage, s.team);
      }
    }

    // 2. Enemy Minions
    for (const m of this.minions) {
      if (m.team !== enemyTeam || m.hp <= 0) continue;
      const d = Math.hypot(m.x - s.x, m.z - s.z);
      const effRange = this.getEffectiveRange(s.baseAttackRange, s.y, m.y);
      if (d <= effRange && d < bestDist) {
        bestDist = d;
        tx = m.x;
        ty = m.y + 1.4;
        tz = m.z;
        targetAction = () => this.damageMinion(m, s.attackDamage, s.team);
      }
    }

    // 3. Vault of Knowledge (if close)
    if (this.vault.alive) {
      const vy = this.terrain.getHeight(this.vault.x, this.vault.z);
      const d = Math.hypot(this.vault.x - s.x, this.vault.z - s.z);
      const effRange = this.getEffectiveRange(s.baseAttackRange, s.y, vy);
      if (d <= effRange && d < bestDist) {
        bestDist = d;
        tx = this.vault.x;
        ty = vy + 3.2;
        tz = this.vault.z;
        targetAction = () => this.damageVault(s.attackDamage * 1.15, s.team);
      }
    }

    // 4. Swamp Guardian Boss
    if (this.swampAltar.alive) {
      const gy = this.terrain.getHeight(this.swampAltar.gx, this.swampAltar.gz);
      const d = Math.hypot(this.swampAltar.gx - s.x, this.swampAltar.gz - s.z);
      const effRange = this.getEffectiveRange(s.baseAttackRange, s.y, gy);
      if (d <= effRange && d < bestDist) {
        bestDist = d;
        tx = this.swampAltar.gx;
        ty = gy + 3.4;
        tz = this.swampAltar.gz;
        targetAction = () => this.damageSwampGuardian(s.attackDamage * 1.1, s.team);
      }
    }

    // 5. Wildmen Camps
    for (const w of this.wildmen) {
      if (!w.alive) continue;
      const d = Math.hypot(w.x - s.x, w.z - s.z);
      const effRange = this.getEffectiveRange(s.baseAttackRange, s.y, w.y);
      if (d <= effRange && d < bestDist) {
        bestDist = d;
        tx = w.x;
        ty = w.y + 1.3;
        tz = w.z;
        targetAction = () => this.damageWildman(w, s.attackDamage * 1.15, s.team);
      }
    }

    // 6. Enemy Drum Towers
    for (const t of this.towers) {
      if (!t.alive || t.team !== enemyTeam) continue;
      const d = Math.hypot(t.x - s.x, t.z - s.z);
      const effRange = this.getEffectiveRange(s.baseAttackRange + 1.5, s.y, t.y);
      if (d <= effRange && d < bestDist) {
        bestDist = d;
        tx = t.x;
        ty = t.y + 4.5;
        tz = t.z;
        targetAction = () => this.damageTower(t, s.attackDamage * 0.9, s.team);
      }
    }

    // 7. Enemy Reincarnation Site (Nexus)
    const enemyNx = this.nexuses[enemyTeam];
    const dNx = Math.hypot(enemyNx.x - s.x, enemyNx.z - s.z);
    if (dNx <= this.getEffectiveRange(s.baseAttackRange + 3.2, s.y, enemyNx.y) && dNx < bestDist) {
      tx = enemyNx.x;
      ty = enemyNx.y + 4.6;
      tz = enemyNx.z;
      targetAction = () => this.damageNexus(enemyNx, s.attackDamage);
    }

    if (targetAction) {
      s.attackCooldown = 0.88;
      s.rotY = Math.atan2(tx - s.x, tz - s.z);
      const boltColor =
        s.team === 'blue' ? s.orbMat.color.getHex() : 0xfb7185;
      this.spawnProjectile(
        s.team,
        s.x,
        s.y + 3.2,
        s.z,
        tx,
        ty,
        tz,
        34,
        0,
        boltColor,
        0.42,
        'shaman',
      );
      targetAction();
    }
  }

  private stepRedShamanAi(ai: ShamanEntity, dt: number): void {
    ai.aiThinkTimer -= dt;
    if (ai.aiThinkTimer > 0) return;
    ai.aiThinkTimer = 0.65;

    // Retreat to Red Reincarnation Site if low HP
    if (ai.hp < ai.maxHp * 0.34) {
      ai.targetPos = { x: RED_BASE_POS.x - 6, z: RED_BASE_POS.z + 6 };
      return;
    }

    // Cast global Cataclysm Relic if holding one
    if (ai.relic && this.blueShaman.alive) {
      this.tryCastSpell(ai, 'cataclysm', this.blueShaman.x, this.blueShaman.z);
      return;
    }

    // Contest Worship Stone Head if ready & nearby
    if (
      this.stoneHead.cooldownSec <= 0 &&
      Math.hypot(ai.x - this.stoneHead.x, ai.z - this.stoneHead.z) < 38
    ) {
      ai.targetPos = { x: this.stoneHead.x, z: this.stoneHead.z };
    } else if (this.blueShaman.alive && Math.hypot(ai.x - this.blueShaman.x, ai.z - this.blueShaman.z) < 28) {
      // Skirmish & try casting Sink Land moat or Raise Land
      if (ai.cooldowns.sink <= 0 && ai.mana >= 34 && Math.random() < 0.45) {
        this.tryCastSpell(ai, 'sink', this.blueShaman.x, this.blueShaman.z);
      } else if (ai.cooldowns.raise <= 0 && ai.mana >= 30 && Math.random() < 0.35) {
        this.tryCastSpell(ai, 'raise', (ai.x + this.blueShaman.x) * 0.5, (ai.z + this.blueShaman.z) * 0.5);
      }
      // Kite at edge of attack range
      const dx = ai.x - this.blueShaman.x;
      const dz = ai.z - this.blueShaman.z;
      const dist = Math.hypot(dx, dz) || 1;
      ai.targetPos = {
        x: this.blueShaman.x + (dx / dist) * 10,
        z: this.blueShaman.z + (dz / dist) * 10,
      };
    } else {
      // Push Mid lane alongside minions & erode Blue mid tower mounds
      const blueMidOuter = this.towers.find((t) => t.id === 'blue_mid_1' && t.alive);
      if (blueMidOuter) {
        const dTower = Math.hypot(blueMidOuter.x - ai.x, blueMidOuter.z - ai.z);
        if (dTower < 32 && ai.cooldowns.flatten <= 0 && this.terrain.getHeight(blueMidOuter.x, blueMidOuter.z) > 2.2) {
          this.tryCastSpell(ai, 'flatten', blueMidOuter.x, blueMidOuter.z);
        }
        ai.targetPos = { x: blueMidOuter.x + 14, z: blueMidOuter.z - 14 };
      } else {
        ai.targetPos = { x: -12, z: 12 };
      }
    }
  }

  private updateMinions(dt: number): void {
    const aliveList: MinionEntity[] = [];

    for (const m of this.minions) {
      if (m.hp <= 0) {
        this.scene.remove(m.mesh);
        continue;
      }

      // Check drowning hazard from Sink Land moats or Tidal Surge!
      m.y = this.terrain.getHeight(m.x, m.z);
      if (m.y < this.terrain.waterLevel - DROWN_DEPTH_THRESHOLD) {
        this.spawnBurst(m.x, this.terrain.waterLevel + 0.35, m.z, 0x38bdf8, 8, 6.5);
        if (m.team === 'red' && this.simTime - this.lastSinkCastByBlueTime < 6) {
          this.blueShaman.cs += 1;
          this.grantXp(this.blueShaman, 22);
        } else if (m.team === 'blue' && this.simTime - this.lastSinkCastByRedTime < 6) {
          this.redShaman.cs += 1;
          this.grantXp(this.redShaman, 22);
        }
        this.scene.remove(m.mesh);
        continue;
      }

      aliveList.push(m);
      m.attackCooldown -= dt;
      m.shieldRing.visible = m.shield > 0;
      m.hpBar.setRatio(m.hp / m.maxHp, m.shield / m.maxHp);

      const enemyTeam: RiftTeam = m.team === 'blue' ? 'red' : 'blue';

      // Look for nearby combat target (enemy minion > tower > shaman > nexus)
      let engageX = 0;
      let engageZ = 0;
      let engageY = 0;
      let engageDist = Infinity;
      let attackFn: (() => void) | null = null;
      let extraRange = 0;

      for (const other of this.minions) {
        if (other.team !== enemyTeam || other.hp <= 0) continue;
        const d = Math.hypot(other.x - m.x, other.z - m.z);
        if (d < 15 && d < engageDist) {
          engageDist = d;
          engageX = other.x;
          engageZ = other.z;
          engageY = other.y;
          extraRange = 0;
          attackFn = () => this.damageMinion(other, m.damage);
        }
      }

      if (!attackFn) {
        for (const t of this.towers) {
          if (!t.alive || t.team !== enemyTeam) continue;
          const d = Math.hypot(t.x - m.x, t.z - m.z);
          if (d < 17 && d < engageDist) {
            engageDist = d;
            engageX = t.x;
            engageZ = t.z;
            engageY = t.y;
            extraRange = 2.6;
            attackFn = () => this.damageTower(t, m.damage, m.team);
          }
        }
      }

      if (!attackFn) {
        const es = enemyTeam === 'blue' ? this.blueShaman : this.redShaman;
        if (es.alive) {
          const d = Math.hypot(es.x - m.x, es.z - m.z);
          if (d < 13 && d < engageDist) {
            engageDist = d;
            engageX = es.x;
            engageZ = es.z;
            engageY = es.y;
            extraRange = 0.5;
            attackFn = () => this.damageShaman(es, m.damage * 0.65);
          }
        }
      }

      if (!attackFn) {
        const enemyNx = this.nexuses[enemyTeam];
        const d = Math.hypot(enemyNx.x - m.x, enemyNx.z - m.z);
        if (d < 19) {
          engageDist = d;
          engageX = enemyNx.x;
          engageZ = enemyNx.z;
          engageY = enemyNx.y;
          extraRange = 5.4;
          attackFn = () => this.damageNexus(enemyNx, m.damage);
        }
      }

      const effRange = this.getEffectiveRange(m.baseRange + extraRange, m.y, engageY);
      if (attackFn && engageDist <= effRange) {
        m.rotY = Math.atan2(engageX - m.x, engageZ - m.z);
        if (m.attackCooldown <= 0) {
          m.attackCooldown = m.kind === 'firewarrior' ? 1.25 : 1.05;
          if (m.kind === 'firewarrior') {
            this.spawnProjectile(
              m.team,
              m.x,
              m.y + 1.8,
              m.z,
              engageX,
              engageY + 1.6,
              engageZ,
              26,
              0,
              0xf97316,
              0.28,
              'firewarrior',
            );
          }
          attackFn();
        }
      } else {
        // Dynamic live-terrain navigation toward engage target or next lane waypoint!
        const wps = LANE_WAYPOINTS[m.lane];
        let goalX = engageX;
        let goalZ = engageZ;
        if (!attackFn) {
          const wp = wps[m.waypointIndex];
          goalX = wp.x;
          goalZ = wp.z;
          if (Math.hypot(goalX - m.x, goalZ - m.z) < 7.5) {
            if (m.team === 'blue' && m.waypointIndex < wps.length - 1) m.waypointIndex += 1;
            else if (m.team === 'red' && m.waypointIndex > 0) m.waypointIndex -= 1;
          }
        }

        const baseAng = Math.atan2(goalZ - m.z, goalX - m.x);
        // 7-ray fan steering around steep Raise Land walls & deep Sink Land moats
        const probeAngles = [0, 0.42, -0.42, 0.9, -0.9, 1.38, -1.38];
        let chosenX = m.x;
        let chosenZ = m.z;
        let moved = false;

        for (const offset of probeAngles) {
          const ang = baseAng + offset;
          const probeDist = 2.6;
          const px = m.x + Math.cos(ang) * probeDist;
          const pz = m.z + Math.sin(ang) * probeDist;
          const ph = this.terrain.getHeight(px, pz);

          // Avoid deep water moats & steep raised dirt walls (enables wave stacking behind Raise Land!)
          const deepMoat = ph < this.terrain.waterLevel - 1.2;
          const steepCliff = ph - m.y > 1.32;
          if (!deepMoat && !steepCliff) {
            const step = m.moveSpeed * dt * (offset === 0 ? 1.0 : 0.85);
            chosenX = m.x + Math.cos(ang) * step;
            chosenZ = m.z + Math.sin(ang) * step;
            m.rotY = Math.atan2(Math.cos(ang), Math.sin(ang));
            moved = true;
            break;
          }
        }

        if (moved) {
          // Mild local separation so stacked waves fan out cleanly instead of overlapping into one dot
          let sepX = 0;
          let sepZ = 0;
          for (const other of this.minions) {
            if (other.id === m.id || other.hp <= 0) continue;
            const dx = chosenX - other.x;
            const dz = chosenZ - other.z;
            const dSq = dx * dx + dz * dz;
            if (dSq > 0.001 && dSq < 2.6) {
              const d = Math.sqrt(dSq);
              sepX += (dx / d) * (1.6 - d) * 0.35;
              sepZ += (dz / d) * (1.6 - d) * 0.35;
            }
          }
          const nx = chosenX + sepX * dt * 5;
          const nz = chosenZ + sepZ * dt * 5;
          if (this.terrain.getHeight(nx, nz) >= this.terrain.waterLevel - 1.2) {
            m.x = nx;
            m.z = nz;
          } else {
            m.x = chosenX;
            m.z = chosenZ;
          }
        }
      }

      m.y = this.terrain.getHeight(m.x, m.z);
      m.mesh.position.set(m.x, m.y, m.z);
      m.mesh.rotation.y = m.rotY;
    }

    this.minions = aliveList;
  }

  private updateTowers(dt: number): void {
    for (const t of this.towers) {
      if (!t.alive) continue;

      // Live terrain tracking: lowering a tower's mound with Flatten/Erode drops its height & range!
      t.y = this.terrain.getHeight(t.x, t.z);
      t.mesh.position.set(t.x, t.y, t.z);
      t.crystal.rotation.y += dt * 1.4;
      t.hpBar.setRatio(t.hp / t.maxHp);

      // Update tactical ground range ring scale in real time to visualize High Ground Advantage
      const baselineLaneY = 1.05;
      const previewRange = this.getEffectiveRange(t.baseRange, t.y, baselineLaneY);
      t.rangeRing.scale.set(previewRange, previewRange, 1);
      t.rangeRing.position.y = Math.max(-3.6, baselineLaneY - t.y + 0.18);

      t.attackCooldown -= dt;
      if (t.attackCooldown > 0) continue;

      const enemyTeam: RiftTeam = t.team === 'blue' ? 'red' : 'blue';

      // Target nearest enemy minion first, then enemy Shaman
      let targetX = 0;
      let targetY = 0;
      let targetZ = 0;
      let bestDist = Infinity;
      let fireFn: (() => void) | null = null;

      for (const m of this.minions) {
        if (m.team !== enemyTeam || m.hp <= 0) continue;
        const d = Math.hypot(m.x - t.x, m.z - t.z);
        const effRange = this.getEffectiveRange(t.baseRange, t.y, m.y);
        if (d <= effRange && d < bestDist) {
          bestDist = d;
          targetX = m.x;
          targetY = m.y + 1.5;
          targetZ = m.z;
          fireFn = () => this.damageMinion(m, t.damage);
        }
      }

      if (!fireFn) {
        const es = enemyTeam === 'blue' ? this.blueShaman : this.redShaman;
        if (es.alive) {
          const d = Math.hypot(es.x - t.x, es.z - t.z);
          const effRange = this.getEffectiveRange(t.baseRange, t.y, es.y);
          if (d <= effRange) {
            targetX = es.x;
            targetY = es.y + 2.4;
            targetZ = es.z;
            fireFn = () => this.damageShaman(es, t.damage * 1.05);
          }
        }
      }

      if (fireFn) {
        t.attackCooldown = 1.15;
        this.spawnProjectile(
          t.team,
          t.x,
          t.y + 7.1,
          t.z,
          targetX,
          targetY,
          targetZ,
          36,
          0,
          t.team === 'blue' ? 0x38bdf8 : 0xf97316,
          0.52,
          'tower',
        );
        fireFn();
      }
    }
  }

  private updateObjectives(dt: number): void {
    // 1. Worship Stone Head (channel to 100% -> Tectonic Shockwave down Mid lane)
    {
      const sh = this.stoneHead;
      sh.mesh.position.y = this.terrain.getHeight(sh.x, sh.z);
      if (sh.cooldownSec > 0) {
        sh.cooldownSec = Math.max(0, sh.cooldownSec - dt);
        sh.channelingTeam = null;
        if (sh.runeMat) sh.runeMat.emissiveIntensity = 0.15;
      } else {
        const blueNear =
          this.blueShaman.alive &&
          Math.hypot(this.blueShaman.x - sh.x, this.blueShaman.z - sh.z) <= 8.2;
        const redNear =
          this.redShaman.alive &&
          Math.hypot(this.redShaman.x - sh.x, this.redShaman.z - sh.z) <= 8.2;

        if (blueNear && !redNear) {
          if (sh.channelingTeam === 'red') sh.charge = Math.max(0, sh.charge - dt * 22);
          else {
            sh.channelingTeam = 'blue';
            sh.charge = Math.min(100, sh.charge + dt * 15);
          }
        } else if (redNear && !blueNear) {
          if (sh.channelingTeam === 'blue') sh.charge = Math.max(0, sh.charge - dt * 22);
          else {
            sh.channelingTeam = 'red';
            sh.charge = Math.min(100, sh.charge + dt * 15);
          }
        } else if (!blueNear && !redNear && sh.charge > 0) {
          sh.charge = Math.max(0, sh.charge - dt * 6);
          if (sh.charge <= 0) sh.channelingTeam = null;
        }

        if (sh.runeMat) {
          sh.runeMat.emissiveIntensity = 0.5 + (sh.charge / 100) * 1.4;
          sh.runeMat.color.setHex(
            sh.channelingTeam === 'blue'
              ? 0x38bdf8
              : sh.channelingTeam === 'red'
                ? 0xf43f5e
                : 0xfbbf24,
          );
        }

        if (sh.charge >= 100 && sh.channelingTeam) {
          this.launchTectonicShockwave(sh.channelingTeam);
          sh.charge = 0;
          sh.channelingTeam = null;
          sh.cooldownSec = 50;
        }
      }
    }

    // 2. Vault of Knowledge (Cataclysm Relic respawn & float)
    {
      const v = this.vault;
      v.mesh.position.y = this.terrain.getHeight(v.x, v.z);
      if (v.alive && v.crystal) {
        v.crystal.rotation.y += dt * 1.8;
        v.crystal.position.y = 6.7 + Math.sin(this.simTime * 3.0) * 0.35;
      } else if (!v.alive) {
        v.respawnSec -= dt;
        if (v.respawnSec <= 0) {
          v.alive = true;
          v.hp = v.maxHp;
          v.mesh.visible = true;
          v.hpBar?.setRatio(1);
          this.pushBanner('Vault of Knowledge has reformed in the river!', 'gold');
        }
      }
    }

    // 3. The Swamp Altar & Swamp Guardian Boss
    {
      const sa = this.swampAltar;
      const ay = this.terrain.getHeight(sa.x, sa.z);
      sa.altarMesh.position.y = ay;
      if (sa.alive) {
        const gy = this.terrain.getHeight(sa.gx, sa.gz);
        sa.guardianMesh.position.set(sa.gx, gy + Math.sin(this.simTime * 2.2) * 0.15, sa.gz);
        sa.attackCooldown -= dt;

        // Boss fights nearby Shamans
        const candidates = [this.blueShaman, this.redShaman].filter(
          (s) => s.alive && Math.hypot(s.x - sa.gx, s.z - sa.gz) <= 13.5,
        );
        if (candidates.length > 0) {
          const target = candidates[0];
          sa.guardianMesh.rotation.y = Math.atan2(target.x - sa.gx, target.z - sa.gz);
          if (sa.attackCooldown <= 0) {
            sa.attackCooldown = 1.6;
            this.spawnProjectile(
              'neutral',
              sa.gx,
              gy + 3.5,
              sa.gz,
              target.x,
              target.y + 2.0,
              target.z,
              22,
              0,
              0x2dd4bf,
              0.62,
              'guardian',
            );
            this.damageShaman(target, 32);
          }
        } else {
          // Slowly regen when unengaged
          sa.hp = Math.min(sa.maxHp, sa.hp + dt * 14);
          sa.hpBar?.setRatio(sa.hp / sa.maxHp);
        }
      } else {
        sa.respawnSec -= dt;
        if (sa.respawnSec <= 0) {
          sa.alive = true;
          sa.hp = sa.maxHp;
          sa.guardianMesh.visible = true;
          sa.hpBar?.setRatio(1);
          this.pushBanner('The Swamp Guardian has awakened at the Swamp Altar!', 'gold');
        }
      }
    }

    // 4. Totem of the Wind (River Movement Speed Buff)
    this.updateCaptureShrine(this.windTotem, dt, 'wind');

    // 5. Earth Spirit Shrine (Passive Ground-Raising Buff)
    this.updateCaptureShrine(this.earthShrine, dt, 'earth');

    // 6. Wildmen Camps (respawning minor mobs)
    for (let i = 0; i < OBJECTIVE_COORDS.wildmenCamps.length; i++) {
      const aliveInCamp = this.wildmen.some((w) => w.campIndex === i && w.alive);
      if (!aliveInCamp) {
        if (this.campRespawnTimers[i] <= 0) {
          this.campRespawnTimers[i] = 40;
        } else {
          this.campRespawnTimers[i] -= dt;
          if (this.campRespawnTimers[i] <= 0) {
            const c = OBJECTIVE_COORDS.wildmenCamps[i];
            this.spawnWildmanCamp(i, c.x, c.z);
          }
        }
      }
    }

    for (const w of this.wildmen) {
      if (!w.alive) continue;
      w.y = this.terrain.getHeight(w.x, w.z);
      if (w.y < this.terrain.waterLevel - DROWN_DEPTH_THRESHOLD) {
        this.damageWildman(w, 9999, 'blue');
        continue;
      }
      w.mesh.position.set(w.x, w.y, w.z);
      w.attackCooldown -= dt;
      const nearby = [this.blueShaman, this.redShaman].find(
        (s) => s.alive && Math.hypot(s.x - w.x, s.z - w.z) < 7.5,
      );
      if (nearby && w.attackCooldown <= 0) {
        w.attackCooldown = 1.4;
        this.damageShaman(nearby, 14);
      }
    }
  }

  private updateCaptureShrine(
    shrine: {
      x: number;
      z: number;
      owner: RiftTeam | null;
      captureProgress: number;
      capturingTeam: RiftTeam | null;
      respawnSec: number;
      mesh: THREE.Group;
    },
    dt: number,
    kind: 'wind' | 'earth',
  ): void {
    shrine.mesh.position.y = this.terrain.getHeight(shrine.x, shrine.z);
    if (shrine.respawnSec > 0) {
      shrine.respawnSec = Math.max(0, shrine.respawnSec - dt);
      if (shrine.respawnSec <= 0) {
        shrine.owner = null;
        shrine.captureProgress = 0;
        shrine.capturingTeam = null;
      }
      return;
    }

    const blueNear =
      this.blueShaman.alive && Math.hypot(this.blueShaman.x - shrine.x, this.blueShaman.z - shrine.z) <= 6.8;
    const redNear =
      this.redShaman.alive && Math.hypot(this.redShaman.x - shrine.x, this.redShaman.z - shrine.z) <= 6.8;

    if (blueNear && !redNear) {
      shrine.capturingTeam = 'blue';
      shrine.captureProgress = Math.min(100, shrine.captureProgress + dt * 28);
    } else if (redNear && !blueNear) {
      shrine.capturingTeam = 'red';
      shrine.captureProgress = Math.min(100, shrine.captureProgress + dt * 28);
    } else if (!blueNear && !redNear) {
      shrine.captureProgress = Math.max(0, shrine.captureProgress - dt * 10);
      if (shrine.captureProgress <= 0) shrine.capturingTeam = null;
    }

    if (shrine.captureProgress >= 100 && shrine.capturingTeam) {
      const winner = shrine.capturingTeam === 'blue' ? this.blueShaman : this.redShaman;
      shrine.owner = shrine.capturingTeam;
      shrine.captureProgress = 0;
      shrine.respawnSec = 42;
      if (kind === 'wind') {
        winner.windBuffSec = 30;
        this.spawnBurst(shrine.x, shrine.mesh.position.y + 3, shrine.z, 0x22d3ee, 20, 9);
        this.pushBanner(
          `${winner.team === 'blue' ? 'Blue' : 'Red'} captured Totem of the Wind (+45% River Speed)!`,
          winner.team,
        );
      } else {
        winner.earthBuffSec = 25;
        this.spawnBurst(shrine.x, shrine.mesh.position.y + 3, shrine.z, 0x4ade80, 20, 9);
        this.pushBanner(
          `${winner.team === 'blue' ? 'Blue' : 'Red'} claimed Earth Spirit Shrine (Ground raises underfoot)!`,
          winner.team,
        );
      }
    }
  }

  private damageVault(dmg: number, team: RiftTeam): void {
    if (!this.vault.alive) return;
    this.vault.hp -= dmg;
    this.vault.hpBar?.setRatio(Math.max(0, this.vault.hp) / this.vault.maxHp);
    if (this.vault.hp <= 0) {
      this.vault.alive = false;
      this.vault.respawnSec = 75;
      this.vault.mesh.visible = false;
      const relic = this.nextRelicChoice;
      this.nextRelicChoice = relic === 'volcano' ? 'earthquake' : 'volcano';
      const winner = team === 'blue' ? this.blueShaman : this.redShaman;
      winner.relic = relic;
      this.grantXp(winner, 85);
      this.spawnBurst(this.vault.x, 4, this.vault.z, 0xf43f5e, 30, 12);
      this.pushBanner(
        `Vault shattered! ${team === 'blue' ? 'Press [5]' : 'Red Shaman'} holds Global ${relic.toUpperCase()} Relic!`,
        'gold',
      );
    }
  }

  private damageSwampGuardian(dmg: number, team: RiftTeam): void {
    if (!this.swampAltar.alive) return;
    this.swampAltar.hp -= dmg;
    this.swampAltar.hpBar?.setRatio(Math.max(0, this.swampAltar.hp) / this.swampAltar.maxHp);
    if (this.swampAltar.hp <= 0) {
      this.swampAltar.alive = false;
      this.swampAltar.respawnSec = 90;
      this.swampAltar.surgeCount += 1;
      this.swampAltar.guardianMesh.visible = false;

      // TIDAL SURGE: Global sea level rises +0.5m & next 3 allied waves become Firewarriors!
      this.terrain.raiseSeaLevel(0.5);
      const winner = team === 'blue' ? this.blueShaman : this.redShaman;
      winner.tidalWavesLeft += 3;
      this.grantXp(winner, 150);
      this.spawnBurst(this.swampAltar.x, 3.5, this.swampAltar.z, 0x2dd4bf, 36, 14);
      this.pushBanner(
        `TIDAL SURGE! Sea level +0.5m — Next 3 ${team === 'blue' ? 'Blue' : 'Red'} waves upgraded to Firewarriors!`,
        'gold',
      );
    }
  }

  private damageWildman(w: WildmanUnit, dmg: number, killerTeam: RiftTeam): void {
    if (!w.alive) return;
    w.hp -= dmg;
    w.hpBar.setRatio(Math.max(0, w.hp) / w.maxHp);
    if (w.hp <= 0) {
      w.alive = false;
      this.scene.remove(w.mesh);
      const killer = killerTeam === 'blue' ? this.blueShaman : this.redShaman;
      this.grantXp(killer, 42);

      // Drop glowing collectible Mana Crystal
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.82, 0),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.95,
          roughness: 0.15,
        }),
      );
      crystal.position.set(w.x, w.y + 1.2, w.z);
      this.scene.add(crystal);
      this.manaCrystals.push({
        id: this.nextEntityId++,
        x: w.x,
        z: w.z,
        y: w.y + 1.2,
        life: 35,
        mesh: crystal,
      });
    }
  }

  private launchTectonicShockwave(team: RiftTeam): void {
    const lane: RiftLane = 'mid';
    const wps = LANE_WAYPOINTS[lane];
    // Start near mid-river and roll toward the enemy Nexus
    const startIdx = team === 'blue' ? 3 : 3;
    const startPos = wps[startIdx];
    const group = new THREE.Group();
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(8.5, 0.75, 10, 28, Math.PI),
      new THREE.MeshStandardMaterial({
        color: team === 'blue' ? 0x38bdf8 : 0xf43f5e,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.9,
      }),
    );
    arc.rotation.x = Math.PI * 0.5;
    group.add(arc);
    group.position.set(startPos.x, 1.5, startPos.z);
    this.scene.add(group);

    this.shockwaves.push({
      team,
      lane,
      waypointIndex: team === 'blue' ? 4 : 2,
      x: startPos.x,
      z: startPos.z,
      speed: 22,
      pulseAccum: 0,
      mesh: group,
    });

    this.pushBanner(
      `Worship Stone Head charged! ${team === 'blue' ? 'Blue' : 'Red'} Tectonic Shockwave rolling down Mid Lane!`,
      'gold',
    );
  }

  private updateShockwaves(dt: number): void {
    const remaining: ShockwaveEntity[] = [];
    for (const sw of this.shockwaves) {
      const wps = LANE_WAYPOINTS[sw.lane];
      const goal = wps[sw.waypointIndex];
      const dx = goal.x - sw.x;
      const dz = goal.z - sw.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 4.5) {
        if (sw.team === 'blue' && sw.waypointIndex < wps.length - 1) {
          sw.waypointIndex += 1;
        } else if (sw.team === 'red' && sw.waypointIndex > 0) {
          sw.waypointIndex -= 1;
        } else {
          this.scene.remove(sw.mesh);
          continue;
        }
      }

      const nx = dx / (dist || 1);
      const nz = dz / (dist || 1);
      sw.x += nx * sw.speed * dt;
      sw.z += nz * sw.speed * dt;
      const y = this.terrain.getHeight(sw.x, sw.z);
      sw.mesh.position.set(sw.x, Math.max(1.2, y + 0.8), sw.z);
      sw.mesh.rotation.y = Math.atan2(nx, nz);

      sw.pulseAccum += dt;
      if (sw.pulseAccum >= 0.14) {
        sw.pulseAccum = 0;
        // Flattens enemy hills & fills water moats along the lane!
        this.terrain.applyShockwavePulse(sw.x, sw.z, this.simTime, 12.0);

        // Shield allied minions & damage enemies hit by the shockwave
        for (const m of this.minions) {
          if (Math.hypot(m.x - sw.x, m.z - sw.z) <= 13) {
            if (m.team === sw.team) {
              m.shield = Math.max(m.shield, 75);
            } else {
              this.damageMinion(m, 34, sw.team);
            }
          }
        }
      }

      remaining.push(sw);
    }
    this.shockwaves = remaining;
  }

  private updateProjectiles(dt: number): void {
    const keep: ProjectileEntity[] = [];
    for (const p of this.projectiles) {
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      keep.push(p);
    }
    this.projectiles = keep;
  }

  private updateManaCrystals(dt: number): void {
    const keep: ManaCrystalDrop[] = [];
    for (const c of this.manaCrystals) {
      c.life -= dt;
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        continue;
      }
      c.mesh.rotation.y += dt * 2.4;
      c.mesh.position.y = this.terrain.getHeight(c.x, c.z) + 1.15 + Math.sin(this.simTime * 4 + c.id) * 0.22;

      let picked = false;
      for (const s of [this.blueShaman, this.redShaman]) {
        if (s.alive && Math.hypot(s.x - c.x, s.z - c.z) <= 4.5) {
          s.mana = Math.min(s.maxMana, s.mana + 42);
          this.grantXp(s, 35);
          this.spawnBurst(c.x, c.mesh.position.y, c.z, 0x38bdf8, 10, 6);
          this.scene.remove(c.mesh);
          picked = true;
          break;
        }
      }
      if (!picked) keep.push(c);
    }
    this.manaCrystals = keep;
  }

  private updateParticles(dt: number): void {
    const keep: ParticleBurst[] = [];
    for (const pt of this.particles) {
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.scene.remove(pt.mesh);
        continue;
      }
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      const frac = 1 - pt.life / pt.maxLife;
      pt.mesh.scale.setScalar(Math.max(0.05, frac));
      (pt.mesh.material as THREE.MeshBasicMaterial).opacity = frac;
      keep.push(pt);
    }
    this.particles = keep;
  }

  // --- Camera, Input & Previews ---

  private updateCamera(dt: number): void {
    // WASD / Arrow camera pan relative to camera yaw
    const panSpeed = (34 + this.camDistance * 0.45) * dt;
    const forwardX = -Math.sin(this.camYaw);
    const forwardZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) {
      this.camTargetGoal.x += forwardX * panSpeed;
      this.camTargetGoal.z += forwardZ * panSpeed;
    }
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) {
      this.camTargetGoal.x -= forwardX * panSpeed;
      this.camTargetGoal.z -= forwardZ * panSpeed;
    }
    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) {
      this.camTargetGoal.x -= rightX * panSpeed;
      this.camTargetGoal.z -= rightZ * panSpeed;
    }
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) {
      this.camTargetGoal.x += rightX * panSpeed;
      this.camTargetGoal.z += rightZ * panSpeed;
    }
    if (this.keysPressed.has('KeyQ')) this.camYaw -= dt * 1.45;
    if (this.keysPressed.has('KeyE')) this.camYaw += dt * 1.45;

    this.camTargetGoal.x = Math.max(-RIFT_HALF_WORLD + 6, Math.min(RIFT_HALF_WORLD - 6, this.camTargetGoal.x));
    this.camTargetGoal.z = Math.max(-RIFT_HALF_WORLD + 6, Math.min(RIFT_HALF_WORLD - 6, this.camTargetGoal.z));

    this.camTarget.lerp(this.camTargetGoal, Math.min(1, dt * 10));

    const horiz = Math.cos(this.camPitch) * this.camDistance;
    const vert = Math.sin(this.camPitch) * this.camDistance;
    this.camera.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * horiz,
      this.camTarget.y + vert,
      this.camTarget.z + Math.cos(this.camYaw) * horiz,
    );
    this.camera.lookAt(this.camTarget);
  }

  private updateVisualPreviews(dt: number): void {
    if (this.moveMarkerLife > 0) {
      this.moveMarkerLife -= dt;
      this.moveMarkerRing.visible = this.moveMarkerLife > 0;
      const s = 1 + (0.45 - this.moveMarkerLife) * 2.2;
      this.moveMarkerRing.scale.set(s, s, 1);
      (this.moveMarkerRing.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0,
        this.moveMarkerLife * 2,
      );
    }

    if (this.activeSpell && this.hasHoverPoint && this.blueShaman.alive) {
      const cfg = SPELL_CONFIGS[this.activeSpell];
      if (this.activeSpell === 'landbridge') {
        this.spellPreviewRing.visible = false;
        this.bridgePreviewMesh.visible = true;
        const dx = this.hoverWorld.x - this.blueShaman.x;
        const dz = this.hoverWorld.z - this.blueShaman.z;
        const len = Math.min(34, Math.max(14, Math.hypot(dx, dz) || 1));
        const ang = Math.atan2(dx, dz);
        const mx = this.blueShaman.x + Math.sin(ang) * (len * 0.5);
        const mz = this.blueShaman.z + Math.cos(ang) * (len * 0.5);
        this.bridgePreviewMesh.position.set(mx, Math.max(1.3, this.terrain.waterLevel + 1.15), mz);
        this.bridgePreviewMesh.scale.set(8.4, 1, len);
        this.bridgePreviewMesh.rotation.y = ang;
      } else {
        this.bridgePreviewMesh.visible = false;
        this.spellPreviewRing.visible = true;
        const y = Math.max(this.terrain.waterLevel + 0.2, this.terrain.getHeight(this.hoverWorld.x, this.hoverWorld.z) + 0.3);
        this.spellPreviewRing.position.set(this.hoverWorld.x, y, this.hoverWorld.z);
        this.spellPreviewRing.scale.set(cfg.radius, cfg.radius, 1);
        (this.spellPreviewRing.material as THREE.MeshBasicMaterial).color.setHex(cfg.ringColor);
      }
    } else {
      this.spellPreviewRing.visible = false;
      this.bridgePreviewMesh.visible = false;
    }
  }

  private orientHpBars(): void {
    const q = this.camera.quaternion;
    this.blueShaman.hpBar.group.quaternion.copy(q);
    this.redShaman.hpBar.group.quaternion.copy(q);
    this.nexuses.blue.hpBar.group.quaternion.copy(q);
    this.nexuses.red.hpBar.group.quaternion.copy(q);
    for (const t of this.towers) if (t.alive) t.hpBar.group.quaternion.copy(q);
    for (const m of this.minions) m.hpBar.group.quaternion.copy(q);
    for (const w of this.wildmen) if (w.alive) w.hpBar.group.quaternion.copy(q);
    if (this.vault.hpBar) this.vault.hpBar.group.quaternion.copy(q);
    if (this.swampAltar.hpBar) this.swampAltar.hpBar.group.quaternion.copy(q);
  }

  private raycastGround(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects([this.terrain.mesh, this.terrain.waterMesh], false);
    if (hits.length > 0) return hits[0].point;
    return null;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (e.button === 2 || e.button === 1) {
      this.isOrbitDragging = true;
      return;
    }

    if (e.button === 0) {
      const pt = this.raycastGround(e.clientX, e.clientY);
      if (!pt) return;
      if (this.activeSpell) {
        const cast = this.tryCastSpell(this.blueShaman, this.activeSpell, pt.x, pt.z);
        if (cast && !e.shiftKey) {
          this.activeSpell = null;
        }
        this.emitHud();
      } else {
        this.issueMoveCommand(pt.x, pt.z);
      }
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.isOrbitDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.camYaw -= dx * 0.0065;
      this.camPitch = Math.max(0.45, Math.min(1.28, this.camPitch + dy * 0.0055));
      return;
    }

    const pt = this.raycastGround(e.clientX, e.clientY);
    if (pt) {
      this.hoverWorld.copy(pt);
      this.hasHoverPoint = true;
    } else {
      this.hasHoverPoint = false;
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.isOrbitDragging) {
      this.isOrbitDragging = false;
      const moved = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);
      // Short right-click acts as RTS/MOBA move & cancels armed spell
      if (e.button === 2 && moved < 6) {
        this.activeSpell = null;
        const pt = this.raycastGround(e.clientX, e.clientY);
        if (pt) this.issueMoveCommand(pt.x, pt.z);
        this.emitHud();
      }
    }
  };

  private issueMoveCommand(x: number, z: number): void {
    if (!this.blueShaman.alive || this.matchResult !== 'playing') return;
    this.blueShaman.targetPos = { x, z };
    const y = Math.max(this.terrain.waterLevel + 0.15, this.terrain.getHeight(x, z) + 0.22);
    this.moveMarkerRing.position.set(x, y, z);
    this.moveMarkerLife = 0.45;
    this.moveMarkerRing.visible = true;
  }

  private handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.camDistance = Math.max(22, Math.min(96, this.camDistance + e.deltaY * 0.04));
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keysPressed.add(e.code);

    if (e.key === '1') this.selectSpell('raise');
    else if (e.key === '2') this.selectSpell('sink');
    else if (e.key === '3') this.selectSpell('landbridge');
    else if (e.key === '4') this.selectSpell('flatten');
    else if (e.key === '5') this.selectSpell('cataclysm');
    else if (e.key === 'Escape') {
      this.activeSpell = null;
      this.emitHud();
    } else if (e.code === 'Space') {
      e.preventDefault();
      this.centerCameraOnPlayer();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.code);
  };

  private handleResize(): void {
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
  };

  // --- HUD Snapshot ---

  private emitHud(): void {
    const p = this.blueShaman;
    const spells: RiftSpellHudItem[] = (
      ['raise', 'sink', 'landbridge', 'flatten', 'cataclysm'] as RiftSpellId[]
    ).map((id) => {
      const cfg = SPELL_CONFIGS[id];
      const cd = p.cooldowns[id];
      const isRelic = id === 'cataclysm';
      const available = isRelic
        ? Boolean(p.relic) && cd <= 0 && p.alive
        : cd <= 0 && p.mana >= cfg.manaCost && p.alive;
      return {
        id,
        hotkey: cfg.hotkey,
        name: isRelic && p.relic ? (p.relic === 'volcano' ? 'Volcano' : 'Earthquake') : cfg.name,
        shortDesc: cfg.shortDesc,
        manaCost: cfg.manaCost,
        cooldownSec: cd,
        maxCooldownSec: cfg.cooldownSec,
        available,
        relicType: isRelic ? p.relic : null,
      };
    });

    const dots: RiftMinimapDot[] = [
      { x: this.nexuses.blue.x, z: this.nexuses.blue.z, kind: 'blue_nexus' },
      { x: this.nexuses.red.x, z: this.nexuses.red.z, kind: 'red_nexus' },
      { x: this.stoneHead.x, z: this.stoneHead.z, kind: 'objective', label: 'S' },
      { x: this.vault.x, z: this.vault.z, kind: 'objective', label: 'V' },
      { x: this.swampAltar.x, z: this.swampAltar.z, kind: 'objective', label: 'A' },
      { x: this.windTotem.x, z: this.windTotem.z, kind: 'objective', label: 'W' },
      { x: this.earthShrine.x, z: this.earthShrine.z, kind: 'objective', label: 'E' },
    ];

    for (const t of this.towers) {
      if (t.alive) {
        dots.push({
          x: t.x,
          z: t.z,
          kind: t.team === 'blue' ? 'blue_tower' : 'red_tower',
        });
      }
    }
    for (const m of this.minions) {
      dots.push({
        x: m.x,
        z: m.z,
        kind: m.team === 'blue' ? 'blue_minion' : 'red_minion',
      });
    }
    if (this.blueShaman.alive) {
      dots.push({ x: this.blueShaman.x, z: this.blueShaman.z, kind: 'blue_shaman' });
    }
    if (this.redShaman.alive) {
      dots.push({ x: this.redShaman.x, z: this.redShaman.z, kind: 'red_shaman' });
    }

    const wildmenAliveCamps = OBJECTIVE_COORDS.wildmenCamps.filter((_, idx) =>
      this.wildmen.some((w) => w.campIndex === idx && w.alive),
    ).length;

    const effRange = this.getEffectiveRange(p.baseAttackRange, p.y, 1.0);

    this.onHudUpdate({
      elapsedSec: this.simTime,
      matchResult: this.matchResult,
      seaLevel: this.terrain.waterLevel,
      activeSpell: this.activeSpell,
      shamanStyle: this.shamanStyle,
      nextWaveSec: Math.max(0, this.nextWaveTimer),
      waveNumber: this.waveNumber,
      blueTowersLeft: this.towers.filter((t) => t.team === 'blue' && t.alive).length,
      redTowersLeft: this.towers.filter((t) => t.team === 'red' && t.alive).length,
      blueNexusHp: Math.ceil(this.nexuses.blue.hp),
      blueNexusMaxHp: this.nexuses.blue.maxHp,
      redNexusHp: Math.ceil(this.nexuses.red.hp),
      redNexusMaxHp: this.nexuses.red.maxHp,
      player: {
        hp: Math.ceil(p.hp),
        maxHp: p.maxHp,
        mana: Math.floor(p.mana),
        maxMana: p.maxMana,
        level: p.level,
        xp: Math.floor(p.xp),
        xpToNext: p.xpToNext,
        alive: p.alive,
        respawnSec: Math.ceil(p.respawnSec),
        kills: p.kills,
        deaths: p.deaths,
        cs: p.cs,
        elevation: Number(p.y.toFixed(1)),
        attackRange: Number(effRange.toFixed(1)),
        baseAttackRange: p.baseAttackRange,
        windBuffSec: Math.ceil(p.windBuffSec),
        earthBuffSec: Math.ceil(p.earthBuffSec),
        tidalWavesLeft: p.tidalWavesLeft,
        relic: p.relic,
      },
      enemyShaman: {
        hp: Math.ceil(this.redShaman.hp),
        maxHp: this.redShaman.maxHp,
        level: this.redShaman.level,
        alive: this.redShaman.alive,
        respawnSec: Math.ceil(this.redShaman.respawnSec),
        kills: this.redShaman.kills,
      },
      spells,
      objectives: {
        stoneHead: {
          charge: Math.round(this.stoneHead.charge),
          channelingTeam: this.stoneHead.channelingTeam,
          cooldownSec: Math.ceil(this.stoneHead.cooldownSec),
          x: this.stoneHead.x,
          z: this.stoneHead.z,
        },
        vault: {
          hp: Math.ceil(this.vault.hp),
          maxHp: this.vault.maxHp,
          alive: this.vault.alive,
          respawnSec: Math.ceil(this.vault.respawnSec),
          x: this.vault.x,
          z: this.vault.z,
        },
        swampAltar: {
          hp: Math.ceil(this.swampAltar.hp),
          maxHp: this.swampAltar.maxHp,
          alive: this.swampAltar.alive,
          respawnSec: Math.ceil(this.swampAltar.respawnSec),
          surgeCount: this.swampAltar.surgeCount,
          x: this.swampAltar.x,
          z: this.swampAltar.z,
        },
        windTotem: {
          owner: this.windTotem.owner,
          captureProgress: Math.round(this.windTotem.captureProgress),
          capturingTeam: this.windTotem.capturingTeam,
          respawnSec: Math.ceil(this.windTotem.respawnSec),
          x: this.windTotem.x,
          z: this.windTotem.z,
        },
        earthShrine: {
          owner: this.earthShrine.owner,
          captureProgress: Math.round(this.earthShrine.captureProgress),
          capturingTeam: this.earthShrine.capturingTeam,
          respawnSec: Math.ceil(this.earthShrine.respawnSec),
          x: this.earthShrine.x,
          z: this.earthShrine.z,
        },
        wildmenAliveCamps,
        wildmenTotalCamps: OBJECTIVE_COORDS.wildmenCamps.length,
      },
      banner: this.activeBanner,
      minimapDots: dots,
    });
  }
}
